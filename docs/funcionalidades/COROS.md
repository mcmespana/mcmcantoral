# COROS.md — Coros, playlists compartidas y coro en vivo

> Rediseño de agosto de 2026. Sustituye al modelo anterior, en el que todo
> giraba alrededor de un **código de 4 dígitos** que había que memorizar,
> dictar y volver a inventarse cada vez.

## La idea en una frase

**Las playlists cuelgan de un coro.** Eliges tu coro una vez («Coro
Consolación Castellón») y a partir de ahí importar la lista del domingo es un
toque, subir la tuya es otro, y el coro en vivo se entra por el nombre del
coro, no por un número.

Los códigos y los QR **siguen existiendo** como opción secundaria: para el
que no está en ningún coro, para un ensayo puntual, o para compartir por
WhatsApp una lista suelta.

---

## Dónde está

Desde la 1.2, los coros y las playlists viven en la base de datos del editor web
y la app habla con él (`utils/webChoirs.ts`). La web los tiene siempre igual en
Firebase, en los dos sentidos, con la forma de aquí abajo: las versiones
anteriores siguen leyendo y guardando allí sin notar nada. Si la web no
contesta, la app hace lo mismo contra Firebase y la web lo recoge después. Cómo
se ponen de acuerdo: `docs/BASE_DE_DATOS.md` de `mcmapp-cantoral`.

En el editor hay una sección **Coros** para gestionarlo todo. El **directo**
(`/choirSessions` y `/choirs/<id>/live`) y los repertorios del evento
(`/choirs/<id>/repertorios`) van solo por Firebase: avisa al instante.

En septiembre de 2027 se valora apagar la copia de Firebase. La web contestará
`copia: false` y la app dejará de usarla de respaldo sin publicar otra versión.

## Modelo de datos (la forma en Firebase)

```
/choirs/{choirId}                       ← el coro (el índice, ligero)
  v: 1
  name: "Coro Consolación Castellón"
  nameKey: "coro-consolacion-castellon" ← para detectar duplicados al crear
  createdAt, updatedAt
  createdBy: { deviceId, name? }        ← quién lo creó (para el panel)
  playlists:
    "1234":                             ← clave = código de la playlist
      name: "Eucaristía domingo 7 ago"
      createdAt, updatedAt              ← `updatedAt` ORDENA la lista
      songCount: 12
      by: "David"                       ← quien la subió (si tiene nombre)
      ownerDeviceId: "..."              ← para no pedirle contraseña al dueño

/playlistShares/{code}                  ← el CONTENIDO (sin duplicar)
  v: 2, songs: [...], name, createdAt, updatedAt, expiresAt (+6 meses; las de un coro, en el año 2100)
  choirId?, choirName?, by?, ownerDeviceId?

/choirSessions/{choirId | code}         ← coro EN VIVO (tiempo real)
  master: { deviceId, name?, lastSeen }
  choirId?, choirName?
  playlist: [...], current: {...} | null
  createdAt, startedAt, updatedAt, lastActivity
  expiresAt = startedAt + 12 h          ← +12 h si el líder publica en las 2 h antes de caducar
```

**El contenido no se duplica**: `/choirs` es solo un índice para poder pintar
el histórico de un coro con una lectura ligera. Las canciones siguen viviendo
en `/playlistShares/{code}`, igual que antes, así que **todos los códigos y QR
antiguos siguen funcionando**.

### `choirId`: por qué tiene esa forma

Es el nombre en slug más un sufijo aleatorio: `consolacion-castellon-4f2a`
(ver `utils/choirIds.ts`). Se lee en una URL, es una clave válida de RTDB y —lo
importante— **siempre lleva un guion**, así que nunca se puede confundir con un
código de 4 dígitos. Gracias a eso `/choirSessions/<clave>` puede guardar
indistintamente sesiones de coro (clave = id del coro) y sesiones sueltas
(clave = 4 dígitos) sin ambigüedad.

---

## Flujos en la app

> Rehechos el 23/12/2026. El porqué y las historias, en
> [`15`](../planes/fork-cantoral/15-flujos-playlists-y-directo.md).

El coro se elige **una vez** (al subir, al traer o en la bienvenida,
`components/song-onboarding/ChoirStep.tsx`) con `ChoirPicker`, que también crea
uno nuevo y avisa si ya existe otro igual (ignorando acentos).

### Subir: Compartir → «Subir a \<mi coro\>»

- Se sube a mano **la primera vez**; desde entonces los cambios **suben solos**
  (`listSync`, `services/repertorios/sync.ts`): la lista recuerda su código, su
  coro y la huella de lo último subido (`link`).
- Si en el coro ya hay otra con ese nombre, pregunta: ponerla en su sitio o
  subirla como nueva.
- Si la ha cambiado otra persona, no se pisa: la línea de estado lo dice y se
  elige «Traer la suya» o «Dejar la mía».
- Una lista vacía no sube nunca encima de la del coro.
- Cambiar el código y quitarla de la nube, en la misma hoja.

### Traer: Playlists → «Traer», el ＋ de Inicio o el icono del coro

`ImportSheet`: las del coro a la vista, un código, un QR o un archivo `.mcm`.
**Entra como playlist nueva**, la tuya no se toca; si ya está en el aparato, se
abre esa misma y se pone al día. Los enlaces hacen lo mismo
(`screens/PlaylistLinkScreen.tsx`).

### Contraseña (`coco`)

Una sola contraseña para todo lo que sea machacar algo de otra persona:

| Situación                                                                                                                       | ¿Pide contraseña? |
| ------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| Actualizar una playlist que subiste **desde este dispositivo**                                                                  | No                |
| Actualizar la playlist de otra persona (o la tuya desde otro móvil)                                                             | **Sí**            |
| Subir sobre un código ocupado                                                                                                   | **Sí**            |
| Tomar el mando del coro en vivo siendo **el mismo usuario** (mismo `deviceId`, o mismo nombre de perfil desde otro dispositivo) | No                |
| Tomar el mando a **otra persona**                                                                                               | **Sí**            |

La regla es la que pidió el usuario: _cualquiera_ puede machacar o modificar
si sabe la contraseña. Lo que antes no se podía hacer de ninguna manera (subir
desde el ordenador e ir a actualizarlo desde el móvil) ahora se puede.

### Coro en vivo

- Se dirige desde la playlist (**Dirigir**) y se sigue desde Inicio, el QR o
  «Unirme a un directo» (`09-directo-sencillo.md`).
- La sesión **se cierra sola 12 h después de empezar**. Si el líder publica
  algo (canción o playlist) en las **2 h antes de caducar**, se alarga **12 h
  más** desde ese momento: una celebración larga no se corta a media canción,
  y una sesión olvidada caduca igual a las 12 h (`shouldRenewChoirSession` /
  `extendChoirSession` en `services/choirSessionService.ts`).
- Tomar el mando reinicia el contador (empiezan otras 12 h) y la playlist del
  nuevo líder pasa a ser la de la sesión.
- Seguir un directo no toca tus playlists.

---

## Enlaces y QR

| URL                                            | Qué hace                                                                                                      |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `https://mcm.expo.app/playlist?p=1234`         | Importa esa playlist concreta                                                                                 |
| `https://mcm.expo.app/playlist?coro=<choirId>` | Importa **la última** playlist del coro. No caduca: el mismo QR pegado en la carpeta sirve todos los domingos |
| `https://mcm.expo.app/coro?coro=<choirId>`     | Se une a la sesión en vivo de ese coro                                                                        |
| `https://mcm.expo.app/coro?c=1234`             | Sesión suelta por código (formato antiguo, sigue valiendo)                                                    |
| `mcmapp://playlist?d=<payload>`                | Playlist offline embebida en el propio QR                                                                     |

El escáner (`utils/qrScan.ts`) reconoce los cinco y avisa cuando enseñas el QR
del flujo equivocado.

---

## Ayudas para montar la playlist (noviembre de 2026)

En el «⋯» de la playlist. Hasta el 18/11/2026 eran chips en la cabecera
de la lista, pero se comían una fila (dos con letra grande) encima de las
canciones para algo que usa poca gente:

- **Lecturas del domingo** (junto a «Canciones para esta semana») — hoja con las lecturas del próximo domingo y los
  canciones que pegan con ellas, dos por cada parte de la misa, con su motivo
  en una o dos palabras (`SundayReadingsSheet`; las mismas reglas que
  «Canciones para esta semana», `CANTOS_DOMINGO.md`). No hay IA.
- **Ver lo cantado por el coro** (solo con coro elegido) —
  interruptor. Encendido, la cabecera enseña la leyenda de los puntos y cada canción (en la playlist y en
  las listas del cantoral) lleva ocho puntos —las últimas ocho semanas, la de
  ahora a la derecha— y «×N», las veces de este curso (desde el 1 de
  septiembre). Sale de `/choirs/{id}/log`:

```
/choirs/{choirId}/log/{AAAAMMDD}-{code} = { at, code, songs: ["01.fichero.cho", …] }
```

Se apunta en cada guardado en el coro (subir o actualizar): un apunte por
día y playlist, así que actualizar la misma playlist cada domingo también
deja rastro. Lo anterior al registro se reconstruye del índice de playlists
leyendo su contenido una vez por playlist (`hooks/useChoirHistory.ts`). Una
canción cuenta una vez por día. El panel puede borrar apuntes viejos de
`log` sin romper nada.

## Reglas de seguridad

En `database.rules.json` de **mcmapp** (las reglas son suyas):

- `/choirs` es de **lectura pública y enumerable** (hay que poder listarlos) y
  de escritura por coro (`$choirId`), nunca en la raíz.
- `/playlistShares` y `/choirSessions` no cambian: raíz no enumerable, acceso
  por clave.

Es el mismo nivel de confianza que ya tenían las playlists compartidas: sin
login, grupo pequeño y conocido. Ver `docs/SEGURIDAD.md`.

## Archivos principales

| Archivo                               | Qué es                                                                     |
| ------------------------------------- | -------------------------------------------------------------------------- |
| `utils/choirIds.ts`                   | Id/slug/nombre de un coro (lógica pura)                                    |
| `utils/playlistSync.ts`               | Firma de la playlist, orden del histórico, fechas relativas                |
| `utils/webChoirs.ts`                  | La web del editor, y cuándo se va a Firebase (zona espejo)                 |
| `services/choirDirectoryService.ts`   | CRUD de `/choirs` y su índice de playlists                                 |
| `services/cloudPlaylistService.ts`    | Contenido en `/playlistShares` + `allocateFreeCode`                        |
| `services/eventPacks.ts`              | Repertorios de evento en `/choirs/<id>/repertorios` (`12` §8)              |
| `services/choirSessionService.ts`     | Sesión en vivo, caducidad (12 h + 12 h con actividad), identidad del líder |
| `services/repertorios/sync.ts`        | Subir, traer, cambiar el código y quitar de la nube                        |
| `hooks/useMyChoir.ts`                 | Tu coro                                                                    |
| `components/playlist/ShareSheet.tsx`  | «Compartir»                                                                |
| `components/playlist/ImportSheet.tsx` | «Traer»                                                                    |
| `app/playlist.tsx` / `app/coro.tsx`   | Pantallas puente de los deep links                                         |
