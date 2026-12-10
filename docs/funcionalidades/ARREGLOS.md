# Cantoral — Arreglos (`{arr: ...}`)

Anotaciones de **arreglo** dentro de las canciones del cantoral: indicaciones sutiles
sobre cómo se interpreta una parte ("esta estrofa la cantan Ana y Sara", "aquí entran
los violines", "intro solo guitarra", dinámicas, entradas de voces, etc.).

## Directiva

```
{arr: TEXTO LIBRE}
```

- Es una **directiva propia** del cantoral MCM. ChordPro **no** define una directiva
  estándar para esto (solo `{comment}`/`{c}` y `{comment_italic}`/`{ci}`, que usamos para
  comentarios normales). Por eso adoptamos `{arr:}`, explícita y específica de "arreglos".
- El texto es libre. Una directiva `{arr: ...}` por anotación.
- Colócala en su **propia línea**, justo encima de la línea/sección a la que se refiere.

### Ejemplo

```
{title: Ejemplo}
{arr: Intro: solo guitarra}
[C]Esta es la pri[G]mera estrofa
{arr: Esta parte la cantan Ana y Sara}
[Am]y aquí entran los [F]violines
```

## Cómo se ve en la app

- El texto del arreglo se muestra **alineado a la derecha**, en cursiva, algo más pequeño
  que la letra y en color de acento (rojo MCM `#E15C62`; en modo oscuro `#FF8A80`), con un
  prefijo `"| "` delante. Es deliberadamente sutil: complementa la letra sin competir con
  ella. La alineación a la derecha y la barra `|` son los rasgos que lo hacen identificable
  de un vistazo.
- **Activación (ON por canción):** cualquier canción que contenga `{arr:}` muestra los
  arreglos **activados por defecto**. Se pueden ocultar desde el botón flotante de ajustes
  (acción "Arreglos ON/OFF"), pero ese estado **no se persiste** ni se arrastra a otras
  canciones: al abrir otra canción con arreglos, vuelven a salir activados.
- **Indicación:** la acción "Arreglos" solo aparece en canciones que tienen arreglos.
  Cuando hay arreglos disponibles, el botón flotante muestra un pequeño indicador de color
  de acento (esquina superior izquierda), distinto del punto rojo de "modificaciones".
- **Alcance:** se muestran en el detalle de canción, en pantalla completa (presentación) y
  en la exportación a PDF de playlists.

## Añadir, cambiar y quitar arreglos desde la app (admin)

- **Quién:** solo quien administra (Ajustes → «Soy administrador», con el
  código: `docs/planes/fork-cantoral/06-administracion.md`).
- **Añadir:** **mantén pulsada** (~450 ms) la línea sobre la que va el arreglo
  → «Un arreglo oficial (para todos)» → escribe el texto → «Añadir». Se
  inserta `{arr: …}` **encima** de esa línea (`components/ArrangementInputModal.tsx`).
- **Cambiar o quitar:** mantén pulsado **el propio arreglo** → «Cambiar o
  quitar el arreglo». La hoja sale con el texto puesto: «Guardar», o «Quitar
  este arreglo» (pregunta antes). También se puede en el editor de la canción
  (el botón «+ Arreglo» de debajo del texto).
- **Dónde se guarda:** por el **mismo camino que el editor**
  (`saveSongContent` → `saveSongEdition`: el cantoral del NAS hace commit y
  push). Se ve **ya** en este aparato, en todas las pantallas; a los demás les
  llega cuando el cantoral publica (un par de minutos). Sin red se queda en
  cola y sale solo. Si el cantoral no lo acepta, no cambia nada y la hoja lo
  dice. De uno en uno: el cantoral guarda la canción entera y dos a la vez
  podían llegar al revés. (Hasta el 10/12/2026 iba a `songs/ediciones`, el
  buzón de MCM App, y aquí solo se veía mientras no se salía de la canción.)
- **El texto se limpia:** en una sola línea y sin llaves (un salto de línea o
  una `}` rompían el `.cho`).
- **Mapeo robusto:** en modo admin, la hoja de canción (`utils/songSheet.ts`) pinta cada
  línea con `data-line` = número de línea que da el parser, que es el de la línea en el
  ChordPro original (el preproceso de `useSongProcessor` no añade ni quita líneas). La
  transposición no mueve líneas, así que el índice es **transpose-invariante**. El
  arreglo también lleva su `data-line`: así el toque largo sobre él sabe que es para
  cambiarlo (`arrangementAtLine`, `setArrangementAtLine` en `utils/arrangements.ts`).

## Quién empieza y quién tiene solo (en las listas)

Un arreglo que nombra un instrumento con «intro» o «solo» sale además como
**emoji pegado al título** en la Lista del Atril, en el repertorio y en
«Siguiente · …» (`utils/songLeads.ts`): quien empieza, delante
(«🎺 Feliz Navidad»); los solos, detrás («Noche de paz 🎸»).

- `{arr: Intro: solo guitarra}` → 🎸 delante. También vale un comentario
  (`{c: Solo de trompeta}`).
- Lo que va **antes de la primera línea de letra** es la entrada aunque no
  diga «intro» (`{arr: Trompeta}` encima de la primera estrofa).
- Cada uno puede añadir el suyo sin tocar el `.cho`: un **apunte** en la
  línea, marca «intro» o «solo», y en «¿Quién toca?» el instrumento.
- Se reconocen guitarra, bajo, percusión, teclado/piano/órgano, viento
  (trompeta, flauta, saxo…) y cuerda (violín, chelo, contrabajo…). Las voces
  no («solo voces» es «sin instrumentos»).

## Detalles técnicos (para mantenimiento)

- `utils/arrangements.ts` centraliza la lógica:
  - `hasArrangements(chordPro)` — detecta si hay `{arr:}`.
  - `preprocessArrangements(chordPro)` — convierte `{arr: T}` en `{comment: @@ARR@@T}`
    **antes** de parsear con ChordSheetJS (así el `HtmlDivFormatter` lo posiciona solo).
  - En la canción, la hoja (`utils/songSheet.ts`) reconoce el centinela y pinta
    `<div class="arrangement">` con el prefijo `"| "` (sin duplicarlo), alineado a la
    derecha.
  - `postProcessArrangementsHtml(html)` hace lo mismo sobre el HTML de `HtmlDivFormatter`,
    que solo sigue usando el PDF de la playlist.
- El toggle de visibilidad usa la clase `arr-hidden` en `<body>` (igual que `chords-hidden`),
  por lo que es un cambio **en vivo** sin reconstruir el HTML (`hooks/useSongProcessor.ts`).
- `utils/playlistPdfHtml.ts` aplica el mismo pre/post-proceso para el PDF.

---

## Prompt para el generador de archivos ChordPro

> Copia este texto en tu gestor/generador de archivos ChordPro para que sepa incorporar
> la directiva de arreglos:

```
Cuando una canción tenga una indicación de ARREGLO (quién canta una parte, qué instrumento
entra, dinámicas, entradas de voces, etc.), añádela con la directiva custom {arr: TEXTO} en
su propia línea, justo encima de la línea o sección a la que se refiere.

Reglas:
- Una directiva {arr: ...} por anotación. El texto es libre.
- No la confundas con {comment:} (que es para comentarios normales). Usa {arr:} solo para
  indicaciones de arreglo/interpretación.

Ejemplo:
{arr: Intro: solo guitarra}
[C]Primera [G]estrofa
{arr: Esta parte la cantan Ana y Sara}
[Am]segunda [F]parte
```
