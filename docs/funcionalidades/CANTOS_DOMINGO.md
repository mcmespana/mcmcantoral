# CANTOS_DOMINGO.md — «Canciones para esta semana»

> La misa del domingo como una lista de casillas: se marcan las canciones que
> se van a cantar y se dejan vacías las demás. Las sugerencias parten del
> Evangelio y las demás lecturas de ese domingo, con el tiempo litúrgico bien
> puesto. Con un toque pasa a una playlist y de ahí al coro. **Solo JS (OTA)**.
> Nació en noviembre de 2026 como «Cantos para el domingo», con una canción ya
> puesta en cada momento; rehecha el 2/1/2027. **MCM App sigue con la de
> antes** (`docs/DIVERGENCIAS.md` §3). Plan original: `PLAN_CANTOS_DOMINGO.md`
> en `mcmespana/mcmapp`.

## Qué ve la persona

- **Desde una playlist** (en el modo normal): vacía, el botón «Canciones para
  esta semana» debajo de «Añadir canciones»; con canciones, en el «⋯».
- **Pantalla** `/cancionero/domingo?fecha=YYYY-MM-DD` (`SundaySongsScreen`):
  la fecha con ‹ › para otros domingos y «Volver a esta semana», el día
  litúrgico con su color y el ciclo.
  - **El Evangelio, arriba** (`GospelCard`): cita y primeras líneas. «Leer las
    lecturas» abre la hoja con las cuatro (`ReadingBody`): un selector y una
    lectura cada vez, letra con serifa a 18/30, párrafos con aire, la
    respuesta del salmo aparte y las notas de la web fuera del texto
    (`utils/readingText.ts`). En el iPad apaisado las lecturas se quedan en la
    columna izquierda mientras se elige. La hoja de lecturas de las playlists
    usa el mismo `ReadingBody`.
  - **Once casillas: las categorías del cantoral** que son de una Eucaristía,
    en orden de misa y con su nombre y su emoji (Entrada, Gloria - Piedad,
    Salmos, Aleluya - Palabra, Ofertorio, Santo, Padrenuestro, Paz, Comunión,
    Gracias, Salida). No se inventa ni se parte ninguna (lo pidió el usuario el
    2/1/2027; lo vigila `pickSong.test.tsx` contra la semilla). Todas empiezan
    **vacías**, con su sugerencia en gris y el porqué en pequeño. La
    **casilla** la marca o la vacía; **tocar la canción la abre**; **«Cambiar»**
    abre el cantoral por esa categoría.
  - **Elegir** (`PickSongScreen`, `/cancionero/elegir?fecha=…&momento=…`): el
    cantoral entero. Se abre por la categoría de la casilla, con las que pegan
    con ese domingo delante y después **todas**, en su orden y con su número.
    Una tira con **todas las categorías** (columna en el iPad) para pasar a
    cualquiera, y un buscador en todo el cantoral, también por la letra. La
    lista y la búsqueda son las de siempre (`screens/song-list/`). **Tocar una
    canción la abre**; el botón **«Elegir»** la pone en la casilla y vuelve.
  - **Dentro de la canción** abierta desde aquí, «Elegir» en la cabecera, en
    el sitio del «+» (`PickSongButton`): también la pone y vuelve. Qué casilla
    es viaja en la ruta (`utils/massSlot.ts`).
  - **Rellenar**: pone las de casi siempre (entrada, aleluya, ofertorio,
    santo, comunión, salida) sin tocar lo elegido. Gloria - Piedad, Salmos,
    Padrenuestro, Paz y Gracias las marca la persona. Cuando ya no hay nada que
    rellenar se queda en su sitio, apagado: si se quitaba, «Crear la playlist»
    caía debajo del dedo (lo vigila `sundaySongsScreen.test.tsx`).
  - **Aspecto** (repaso con las skills de diseño, 2/1/2027): a la izquierda
    solo casillas; «Cambiar» y «Elegir» en tinta, porque hay uno por fila y el
    ámbar es de la acción de la pantalla; el motivo y lo cantado, en una línea
    (`SongNotes`); el título pesa lo mismo marcado o no, para que no se parta
    por otro sitio al tocarlo.
  - **Pasar a la playlist** (viniendo de una, `?lista=<id>`): le pone las
    marcadas en orden de misa, la suelta del coro y del evento —que se quedan
    con la de antes—, deja 10 s de **Deshacer** y vuelve a ella. Sin venir de
    ninguna, **Crear la playlist**: una nueva, «Misa · dom 27 dic».
  - **⋯**: **Subir a \<mi coro\>** (solo con coro elegido; abre «Compartir»)
    y **Vaciar las casillas**, con Deshacer.
- **Cuánto se canta** (`useChoirHistory({ always: true })`): se enseña, pero
  **no cuenta para sugerir**. Hace falta haber elegido coro.
- Lo elegido se recuerda **por fecha en el dispositivo**.

- **Inicio, de viernes a domingo** (⚠️ solo en MCM App: este fork no tiene pestaña Inicio, `components/home/SundaySongsCard.tsx` y `(inicio)/index.tsx` no existen aquí; la regla pura `shouldShowSundayCard` sí sigue y tiene test): una tarjeta «Cantos para el domingo · <fiesta
  o tiempo>» (`components/home/SundaySongsCard.tsx`, montada en
  `(inicio)/index.tsx`) que abre la pantalla con `fromOutside` (el cantoral
  queda debajo, para volver). Sale solo si el perfil tiene el tab
  `cancionero` **y** el id `cantos-domingo` en `homeButtons`: así se apaga por
  perfil desde `/profileConfig`. La regla de cuándo sale es pura
  (`shouldShowSundayCard`). **Hay que añadir `cantos-domingo` a los
  `homeButtons` de los perfiles en Firebase** (y al espejo del catálogo del
  panel); el seed y el fallback de la app ya lo traen.

## Cómo decide (puro y determinista)

```
assets/calendario-liturgico.json ─► utils/liturgicalDay.ts ─┐
songs/data + etiquetas ───────────► utils/sundaySongs.ts ◄──┤ constants/massMoments.ts
                                          ▲                  │
                         hooks/useSundaySongs.ts (cantoral cacheado + lo elegido por fecha)
```

### El día — `utils/liturgicalDay.ts`

`liturgicalDayOf(fecha)` → tiempo, fiesta, **número de domingo**, **ciclo** y
color. Lo que el JSON no trae se calcula:

- **Domingo N**: Adviento y Cuaresma por índice; Pascua desde la fecha de
  Pascua (II-VII; Pentecostés y Ramos salen como fiesta); T. Ordinario del
  tramo 1 desde el Bautismo (el domingo siguiente es el II) y del tramo 2
  **hacia atrás desde Cristo Rey = XXXIV**.
- **Ciclo A/B/C por año litúrgico**: el año que abre el 1.er domingo de
  Adviento de Y es el de `(Y + 1) % 3` (1→A, 2→B, 0→C). El campo
  `ciclo_dominical` del JSON va por año CIVIL y está mal desde Adviento (el
  2026-11-29 ya es **B**, el JSON de 2026 dice `A`): **no se lee**.
- **Solemnidades de fecha fija** que pueden caer en domingo (San José,
  San Pedro y San Pablo, Santiago, Transfiguración, Asunción, Exaltación de la
  Cruz, Todos los Santos, Dedicación de Letrán, Inmaculada): añadidas al
  generador (`scraper-lecturas/generador-calendario-liturgico/`) y regenerados
  `calendario-liturgico-completo.json` y la ventana
  (`npm run liturgical:window`). Ejemplo: 2026-11-01 es Todos los Santos.
- `getLiturgicalInfo` (nombre + color del badge de Contigo) vive aquí y
  `LiturgicalBadge.tsx` lo reexporta: Contigo y el cantoral no dicen dos cosas
  distintas del mismo día.

### La misa — `utils/sundaySongs.ts` + `constants/massMoments.ts`

`suggestMass(día, canciones, opts)` → un `MomentSuggestion` por momento. Por
cada uno:

1. **Candidatas**: las canciones de sus categorías (`salmos`, `entrada`…;
   Comunión también `adoracion`) + las de otra categoría con su etiqueta
   (`aclamacion`, `ofertorio`, `comunion`, `envio`, `mariana`).
2. **Filtros duros** (reglas litúrgicas, no puntos; cada una con su test):
   - **Cuaresma y Semana Santa: sin Aleluya.** La casilla solo
     admite canciones etiquetadas `aclamacion` o del tiempo; si no hay, sale
     vacía («En Cuaresma no se canta el Aleluya»). Además, ninguna canción con «aleluya» en el título en
     ningún momento.
   - **Adviento, Cuaresma y Semana Santa: sin Gloria**, salvo sus fiestas
     (`GLORIA_FEASTS`). Se sugieren las de piedad de la misma categoría.
   - **Un tiempo fuerte distinto no entra**: una canción marcada con un
     tiempo solo se propone en él (o en su fiesta); una marcada SOLO con una
     fiesta, solo ese día. Las **neutras** (sin tiempo) valen siempre.
   - **Sin repetir**: lo elegido en un momento no se ofrece en otro, ni una
     misma sugerencia sale dos veces.
   - Las de **etiquetas ocultas** se excluyen con
     `settings.hideHiddenTagSongs`, como en las categorías.
3. **Puntos**: etiqueta de la fiesta del día +5 (la fiesta manda sobre el
   tiempo: Pentecostés > Pascua), del tiempo +3, neutra 0. El **Tiempo
   Ordinario no suma**: hay cuatro canciones con esa etiqueta y salían todos los
   domingos por delante de la que pegaba con el Evangelio. En el Bautismo del
   Señor tampoco suma Navidad: los villancicos valen, pero no mandan.
4. **Lecturas del domingo**: dentro de cada tramo de puntos van primero las
   canciones que **van de lo mismo** que las lecturas de esa fecha
   (`utils/readingThemes.ts`, sin IA):
   - **Temas** (`constants/readingThemes.ts`): unos treinta, cada uno con sus
     palabras («Luz», «Agua», «Buen Pastor», «Seguir a Jesús», «Perdón»…). De
     las lecturas salen los temas fuertes de ese domingo, cinco como mucho; el
     Evangelio cuenta doble y la segunda lectura, la mitad. Un tema que está en
     medio cantoral («Amor») pesa menos que uno raro («Buen Pastor»).
   - **La canción tiene que ir de eso**: el tema sale varias veces en su letra
     o en el título y no es una mención de pasada. Hasta enero de 2027 bastaba
     con compartir dos palabras cualesquiera, y salían motivos como «dije,
     nadie».
   - **El mismo pasaje manda**: si el título lleva la cita de una lectura de
     ese día («No Temas - Is 43», «Salmo 33»), va la primera. Los salmos 23 y
     42 del cantoral llevan el número de la Biblia y se buscan como 22 y 41.
   - El **salmo** se compara primero con el salmo del día a solas.
   - Entre dos que pegan casi igual decide la semana, para que no salga
     siempre la misma.

   Las lecturas **no saltan** las reglas duras ni los tramos: una canción del
   tiempo sigue yendo antes que una neutra que encaja con el Evangelio. En las
   oraciones de texto fijo (Gloria - Piedad, Santo, Padrenuestro: `fixedText`)
   no cuentan. Sin lecturas (sin red y sin caché), todo como en el punto 5.

   **El motivo** (`candidateWhy`) es UNA cosa y corta (lo pidió el usuario el
   2/1/2027: «no des la turra»): la fiesta o el tiempo («Adviento»); si no, el
   tema («Luz», «Salmo del día»); si no hay nada que decir, no se pone. Al
   elegir, solo lo llevan las de «Pegan con este domingo», no la lista entera.

5. **Variedad sin historial y sin red**: el resto del tramo, orden por hash
   estable (canción + momento) **rotado por el número de semana**. Misma fecha
   → misma propuesta **en todos los móviles**; el domingo siguiente, otra del
   mismo tramo; vuelve cuando el tramo da la vuelta.

**Tiempo litúrgico de una canción**: mandan las **etiquetas**
(`SEASON_TAGS` en `massMoments.ts`); el campo antiguo `liturgicalTime` (texto
libre) solo se lee si las etiquetas no dicen nada (sin escribirlo ni migrarlo).

**Sin etiquetas, degrada**: todo neutro, sugiere por rotación. No falla. Para
que la función brille hace falta etiquetar el cantoral (ver pendiente).

### Lo recordado — `utils/sundayPicksStore.ts`

AsyncStorage `@mcm_sunday_songs_v1` = `{ [fecha]: { [momento]: filename } }`,
podado a ±60 días al abrir. Es un almacén y no estado de una pantalla: se elige
desde la misa, desde el cantoral y desde la canción, y las tres ven lo mismo. Una
canción está en una sola casilla: elegirla para otra la mueve. Sin clave, la casilla está vacía (el `'quitado'` de
las versiones de antes se descarta al leer). El filename se busca con
`resolveSong`: si la canción cambia de número, se sigue encontrando.

## Sin red

| Pieza                           | Sin red                                                                                        |
| ------------------------------- | ---------------------------------------------------------------------------------------------- |
| Día litúrgico, ciclo, domingo N | Siempre (JSON empaquetado)                                                                     |
| Sugerencias                     | Sí, si el cantoral se abrió alguna vez (misma caché que las listas)                            |
| Orden por lecturas              | Si esas lecturas se abrieron antes (caché de `useDailyReadings`); si no, solo tiempo litúrgico |
| Lo elegido por fecha            | Sí (AsyncStorage)                                                                              |
| Pasar a la playlist             | Sí                                                                                             |
| Subir a mi coro                 | No (Firebase; el flujo del coro ya avisa)                                                      |

## Mantener

- **Vocabulario de etiquetas**: `SEASON_TAGS` / `MASS_MOMENTS` en
  `constants/massMoments.ts`. Un slug que no esté ahí deja la canción neutra;
  añadirlo no toca la lógica. Pactarlo con el repo del cantoral
  (`mcmapp-cantoral`, editor del admin).
- **Temas**: `constants/readingThemes.ts`. Si una canción sale donde no toca,
  casi siempre es una palabra que engaña: se quita de `words` o se pone en
  `not`. No toca la lógica.
- **Ventana del calendario**: la vigila `__tests__/liturgicalWindow.test.ts`.
- Tests: `liturgicalDay.test.ts`, `sundaySongs.test.ts`,
  `useSundaySongs.test.tsx`, `sundaySongsScreen.test.tsx`, `pickSong.test.tsx`,
  `readingText.test.ts`, `readingThemes.test.ts`, `useChoirHistory.test.tsx`.

## Pendiente (ver el plan)

- **Fase 0**: contar qué etiquetas litúrgicas hay de verdad en `songs/data`
  (sin acceso al repo del cantoral no se ha hecho; si hay menos de ~3 por
  momento y tiempo fuerte, curar en el admin antes de esperar mucho de la
  función).
- **Fase 5**: emparejar el salmo por su estribillo exacto (hoy, por su número
  y, si no, por los temas del salmo del día).
- **IA (a futuro, sin decidir)**: que un modelo lea las lecturas y elija o
  explique los cantos. Encajaría como una capa más de orden dentro de los
  tramos, sin tocar las reglas duras.
