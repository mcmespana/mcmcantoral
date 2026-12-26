# Funciones de MCM Cantoral

Admin por código (`docs/planes/fork-cantoral/06-administracion.md`) y la
revisión con IA del mapeo de direcciones (`14-mapeo-de-direcciones.md` §4).
Van en su propio **codebase `cantoral`**: desplegarlas no toca las de MCM App.

- **`claimCantoralAdmin({ code })`**: «Soy administrador», la contraseña de
  edición y el código para dirigir el evento. Si coincide, pone
  `users/<uid>/isAdmin = true` (la sesión anónima de la app) y apunta en
  `/_config/cantoral/admins/<uid>` con qué código entró y hasta cuándo.
  5 intentos por hora y `uid`.
- **`expireCantoralAdmins`** (cada hora): quita la marca a quien entró con un
  código caducado o borrado, o con el del evento pasado el día siguiente al
  evento.
- **`revisarMapeo({ id, titulo, texto, canales, by })`**: revisa un mapeo con
  Claude (Opus 5.5, salida con esquema fijo y respaldo en el servidor si el
  modelo declina) y escribe la respuesta en `tecnica/mapeos/datos/<id>/ia`
  (`listo` con los hallazgos, o `error`). La app ya ha puesto `pidiendo`.
  20 revisiones por hora y `uid` (`/_config/cantoral/mapeoIaAttempts/<uid>`).
  Lógica y validación en `mapeoIa.js` (`__tests__/revisarMapeoIa.test.ts`).

## Los datos (los escribe el editor del cantoral, Ajustes → App MCM Cantoral)

| Nodo                                     | Qué                                                                                                   | Quién lo lee                       |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------- | ---------------------------------- |
| `/_config/cantoral/adminCodeHashes/<id>` | Solo la huella: SHA-256 en hex del código en minúsculas y sin espacios a los lados                    | Nadie (solo esta función)          |
| `/_config/cantoral/adminCodes/<id>`      | `{ label, expiresAt?, createdAt, createdBy }`; `expiresAt` en ms. Sin fecha, no caduca                | El editor                          |
| `/_config/cantoral/admins/<uid>`         | `{ at, code: <id> \| 'evento', expiresAt? }`                                                          | Nadie (solo esta función)          |
| `/_config/cantoral/adminAttempts/<uid>`  | `{ count, since }`                                                                                    | Nadie (solo esta función)          |
| `songs/cantoralConfig/data/event`        | `liveKey`, `leadPinHash`, `date`: el código del evento vale hasta el final del día siguiente a `date` | Todos (configuración del Cantoral) |

El mismo `<id>` une la huella y su ficha. Las reglas son de `mcmapp`
(`docs/SEGURIDAD.md` §3.1.ter allí): el editor escribe la huella sin poder
leerla. Hoy hay una: `coco`, sin fecha de caducidad.

Huella a mano, si hiciera falta: `node functions/hash-code.js "el código"`.

## Prompt con el que se hizo (en MCM Panel; desde el 27/12/2026, en el editor)

```text
En MCM Panel, añade «Contraseña de edición del Cantoral». Es solo para la app
MCM Cantoral, que no tiene login: quien escribe esta contraseña en Ajustes →
«Soy administrador» puede editar canciones.

Realtime Database (mismo proyecto; se escribe como el resto del panel):
- /_config/cantoral/adminCodes/<id>: { label, expiresAt?, createdAt,
  createdBy }. expiresAt en ms; sin él no caduca. Se lee y se escribe.
- /_config/cantoral/adminCodeHashes/<id>: string, SHA-256 en hex (64
  caracteres en minúsculas) de code.trim().toLowerCase(). Solo se ESCRIBE:
  las reglas no dejan leerlo, no lo leas ni lo muestres.
- <id>: slug corto [a-z0-9-], el mismo en los dos nodos. Hoy existe «coco»,
  sin caducidad.

Pantalla:
1. Lista de adminCodes: nombre, «caduca el …» o «sin caducidad», vigente o
   caducado.
2. Crear: nombre, contraseña (mínimo 4 caracteres) y fecha de caducidad
   opcional (se guarda el final de ese día, hora de Madrid). La huella se
   calcula en el navegador con crypto.subtle.digest('SHA-256', …) → hex, y
   se escriben los dos nodos en un solo update() multipath. La contraseña no
   se guarda en claro en ningún sitio.
3. Editar: la fecha (solo adminCodes/<id>/expiresAt) o la contraseña (huella
   nueva en el mismo <id>; quien ya entró sigue dentro: para echarle, borrar).
4. Borrar: los dos nodos a null en un update(), con confirmación.
Aviso en la pantalla: al caducar o borrar una contraseña, quienes entraron con
ella dejan de ser administradores en menos de una hora. El código para dirigir
el evento también hace administrador hasta el día siguiente al evento; ese no
se gestiona aquí.
```

## Ponerlo en marcha (una vez)

1. Consola de Firebase → Authentication → **activar «Anónimo»**.
2. La clave de Claude (solo para `revisarMapeo`):
   `npx firebase-tools functions:secrets:set ANTHROPIC_API_KEY --project mcmappconsolacion`
   (pide pegarla; no va en ningún fichero).
3. Desplegar: `cd functions && npm install && cd .. &&
   npx firebase-tools deploy --only functions:cantoral --project mcmappconsolacion`.
   `expireCantoralAdmins` necesita Cloud Scheduler (la consola lo propone
   la primera vez).
4. Desplegar las reglas desde `mcmapp` cuando toque (allí están
   `adminCodes`, `adminCodeHashes` y `users/$uid/isAdmin`).

## Quitar a un administrador

Borrar el código (o ponerle una fecha pasada) en el panel: en menos de una
hora pierden la marca todos los que entraron con él. Para uno solo, borrar
`users/<uid>/isAdmin` y `/_config/cantoral/admins/<uid>`.
