# 12 — Playlists y eventos (D-24)

> **Estado (11/12/2026):** hecho en la app (esta rama). Lo que falta fuera
> de la app —que el admin del cantoral publique los eventos con estructura y
> que MCM Panel elija evento y año— está escrito como prompts en
> [`docs/prompts/`](../../prompts/) (§7).

## 0. Por qué

El usuario, que conoce la app, se mareó (11/12/2026): no se entendía la
diferencia entre playlist y repertorio, en modo Navidad salían los
repertorios del año pasado (2025) y crear una playlist rápida para la misa
de mañana se enredaba con los repertorios de Villancicos. Además «dirigir un
ensayo de Villancicos» y «dirigir una playlist» se mezclaban.

Lo que pasaba por dentro:

| Problema                                                                                          | Causa                                                                                                                                                                   |
| ------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| La misma lista se llamaba Playlist, Repertorio, Tu selección o Bloque según la pantalla y el modo | `utils/vocab.ts` cambiaba de palabra con el modo Navidad; los avisos decían «Tu selección»                                                                              |
| El «+» de una canción acababa en un bloque de Villancicos                                         | El «+» añadía a la lista ACTIVA, y Empezar/Dirigir/Editar un bloque deja activa su copia de trabajo                                                                     |
| «Tus repertorios» se llenaba de copias de bloques                                                 | Cada bloque tocado deja una copia de trabajo (`b…`) y se listaba como una lista más; las copias guardadas («Duplicar») se quedaban con `source: pack`                   |
| En Navidad salían los repertorios de 2025                                                         | Si el evento de `cantoralConfig` no nombraba packs, Inicio enseñaba **todos** los publicados                                                                            |
| «Nuevo repertorio» del menú «+» solo abría la lista                                               | Faltaba una creación rápida con nombre                                                                                                                                  |
| Tres puertas a «Dirigir» que hacían cosas distintas                                               | La tarjeta del evento ofrecía «Otra de tus playlists»; el Repertorio usaba la clave del evento para cualquier bloque nombrado; el coro en vivo de siempre por otro lado |

## 1. El modo Navidad son atajos

El modo Navidad **no cambia qué es cada cosa ni cómo se llama**: solo pone
delante lo del evento (la tarjeta del evento y sus repertorios de este año
en Inicio). Todo lo demás —playlists, cantoral, directo de una playlist—
funciona igual en los dos modos.

## 2. Vocabulario (D-24)

| Palabra        | Qué es                                                                                                      | Dónde se ve                                                  |
| -------------- | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| **Playlist**   | Una lista tuya: la creas, la editas, la compartes. Siempre se llama así, con Navidad o sin ella             | «Tus playlists», el «+» de las canciones, «Nueva playlist»   |
| **Repertorio** | La lista de un **evento** (un pack publicado desde el admin del cantoral). Solo lectura                     | Pantalla del evento, Inicio en Navidad, «Dirigir» del evento |
| **Evento**     | Algo que se repite (Villancicos Solidarios), de un **coro** (Coro Consolación Castellón), con **ediciones** | «Eventos» en la lista de playlists                           |
| **Edición**    | Un año del evento (2025, 2026), con su sitio y fecha                                                        | Secciones de la pantalla del evento                          |

«Bloque» y «Tu selección» desaparecen de la interfaz. En el código siguen
`Repertorio` (el modelo) y `playlist` (los datos que lee MCM App):
`utils/vocab.ts` (`listVocab()` → playlist; `EVENT_VOCAB` → repertorio).

## 3. Jerarquía: Evento → Edición (año) → Repertorios

`services/repertorios/eventos.ts` (puro, con tests en
`__tests__/eventos.test.ts`) agrupa los packs publicados:

- Con los **campos nuevos** del pack (§7: `eventId`, `eventTitle`, `year`,
  `place`, `choir`, `order`) se usan tal cual.
- Sin ellos (los packs de hoy), se deducen del texto `event`:
  «Villancicos Solidarios 2025 · Edificio Hucha» → título, año y sitio; un
  título suelto («Ensayo 1 - Villancicos Solidarios 2026 - Parte 1») cuelga
  del evento cuyo título contiene. Lo que no encaja va a «Otros repertorios
  del cantoral», al final.
- **La edición en curso** la marca `cantoralConfig.event`: sus `packs`, si
  los nombra, en ese orden; si no, los de su `eventId` + `year` (o lo que se
  deduce de su título y fecha). **Nunca los de otro año**: si 2026 aún no
  tiene repertorios, Inicio lo dice en vez de enseñar los de 2025.
- El **coro** del evento sale de `choir` (pack o config). Hoy ningún pack lo
  lleva: el prompt del admin lo añade.

## 4. Lo activo y el destino del «+»

Dos cosas distintas en `RepertoriosStore`:

- **Activo** (`activeId`): lo que se toca o se edita (puede ser la copia de
  trabajo de un repertorio de evento: se guardan tono, cejilla y partes de
  los ensayos).
- **Playlist destino** (`playlistId`): adonde van las canciones del «+» y
  del «Añadir a tu playlist». **Siempre una playlist**: tocar un repertorio
  del evento no la cambia; si no queda ninguna, se crea «Mi playlist» sin
  tocar lo activo (`ensurePlaylist`).

Además:

- Las copias de trabajo (`id` `b…`, `source: pack`) **no se listan**; se
  llega a ellas por su repertorio.
- «Guardar copia como playlist» (antes «Duplicar») da una playlist suelta,
  sin `source: pack`. Las copias guardadas antes de este cambio se sueltan
  al cargar (migración en `store.load`).
- «Editar playlist» edita siempre una playlist: si lo activo era una copia
  de trabajo, pasa a la playlist destino.
- Siempre queda al menos una playlist.

Lo blindan `__tests__/repertorios.test.ts` («playlists y repertorios de
evento») y `__tests__/selectedSongsContext.test.tsx` («el + va siempre a una
PLAYLIST»).

## 5. Pantallas

- **Inicio**: tira «Tus playlists» con «Nueva playlist» la primera (hoja
  rápida con nombre y sugerencias «Misa · dom 13 dic», «Ensayo · vie 11 dic»). En
  Navidad, encima, la tarjeta del evento (con su coro) y «Repertorios
  2026» de la edición en curso, con «Ver evento».
- **Menú «+»**: «Nueva playlist» abre la misma hoja rápida.
- **Playlists** (`Repertorios`): «Tus playlists» (la destino, «EN USO»,
  primero) y una sección **Eventos** que lleva a cada evento.
- **Evento** (nueva, `/cancionero/evento?id=`): ediciones por año, la en
  curso abierta («AHORA») y las anteriores plegadas; cada repertorio abre
  su pantalla.
- **Repertorio**: si es de evento, dice de qué edición es («Ver todo
  Villancicos Solidarios ›»), no se renombra ni se borra, y ofrece «Guardar
  copia como playlist». Si es una playlist vacía, «Buscar canciones» y
  «Cantos del domingo»; con canciones, «Añadir canciones» al final.

## 6. Dirigir

| Desde                                     | Qué abre                                                                                                                             |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Tarjeta del evento (Inicio)               | `EventLeadSheet`: el directo **del evento** (su clave), eligiendo con qué repertorio de la edición en curso empezar                  |
| Un repertorio de la edición en curso      | `EventLeadSheet` con ese repertorio ya elegido (si el evento tiene clave y maestro); si no, `LiveStartSheet` con la clave del evento |
| Una playlist, o un repertorio de otro año | `LiveStartSheet`: un directo propio, con su código                                                                                   |

La tarjeta del evento ya **no** ofrece «Otra de tus playlists»: solo si el
evento aún no tiene repertorios se puede empezar con una playlist propia.

## 7. Contrato de datos (para el admin del cantoral y MCM Panel)

Campos **opcionales**; la app funciona sin ellos (§3) y los lee en cuanto
llegan.

`songs/packs/data/<id>` (lo publica `scripts/packs.py publish` del repo del
cantoral):

```jsonc
{
  "title": "Mañana 1",
  "event": "Villancicos Solidarios 2026 · Edificio Hucha", // se mantiene (MCM App y apps viejas)
  "eventId": "villancicos-solidarios", // estable entre años
  "eventTitle": "Villancicos Solidarios", // sin año
  "year": 2026,
  "place": "Edificio Hucha",
  "choir": {
    "id": "<id en /choirs, si lo hay>",
    "name": "Coro Consolación Castellón",
  },
  "order": 1, // orden dentro de la edición
  "date": "2026-12-19",
  "start": "11:00",
  "items": [],
}
```

`songs/cantoralConfig/data/event` (lo edita MCM Panel):

```jsonc
{
  "title": "Villancicos Solidarios 2026",
  "eventId": "villancicos-solidarios",
  "year": 2026,
  "choir": { "name": "Coro Consolación Castellón" },
  "packs": [], // opcional: vacío = todos los de (eventId, year)
  "liveKey": "…",
  "liveTransport": "both",
  "leadPinHash": "…",
}
```

Prompts listos para pegar:

- [`docs/prompts/PROMPT_CANTORAL_EVENTOS.md`](../../prompts/PROMPT_CANTORAL_EVENTOS.md)
  — repo `mcmespana/mcmapp-cantoral` (admin 🎼 Packs y `packs.py`).
- [`docs/prompts/PROMPT_MCM_PANEL_EVENTOS.md`](../../prompts/PROMPT_MCM_PANEL_EVENTOS.md)
  — repo de MCM App / MCM Panel (editor de `cantoralConfig`).

Hasta que se ejecuten, la app ya separa 2025 de 2026 por el texto de
`event`; lo único que falta es el coro y un orden explícito.

## 8. De playlist a repertorio, desde la app (22/12/2026)

El camino entero, sin salir de la pantalla de la playlist:

1. **Crear** la playlist («Nueva playlist», «+» en las canciones).
2. **Subir al coro**: la fila de debajo del título. Si el coro ya tiene una
   con ese nombre, ofrece actualizarla; si no es tuya, pide la contraseña.
3. **Convertir en repertorio** (administradores, modo Navidad, evento con
   `choir.id`): la publica en la edición en curso. No hace falta el paso 2.

`songs/packs` lo escribe solo el CI del cantoral (reglas de `mcmapp`), así que
lo convertido va a `choirs/<choir.id del evento>/repertorios/pl-<id de la
playlist>`, con el formato del §7 más `fromApp: true` y `order: 0` (delante de
los del admin). `useCatalogPacks` suma los dos sitios, con copia en el
dispositivo para cuando no hay red.

- El id sale de la playlist: volver a publicarla la **actualiza**.
- El tono va escrito (`key`), como en los packs.
- El permiso de administrador es de la **interfaz**: `/choirs/<id>` admite
  escrituras de cualquiera (misma confianza que las playlists del coro).
- MCM App y el admin web no los ven. Para que uno quede en el cantoral, en el
  admin: 🎼 Packs → desde una playlist, con el código de 4 cifras.

## 9. Eventos anotados (22/12/2026)

Un concierto suelto que no es el de `songs/cantoralConfig` se anota en
`constants/eventosAnotados.ts` (id, título, fecha, sitio; sale por OTA). Sale
en Playlists → Eventos aunque esté vacío, «Convertir en repertorio» pregunta
en qué evento va (el ya publicado se cambia en «⋯» → «Cambiar de evento») y,
el día de su fecha, sus repertorios van los primeros en Inicio. Se dirige con
un directo propio: la clave del evento grande no se usa.
