# Laboratorio del atril

Cómo se ve **cada canción en cada aparato**, medido y no a ojo: el mismo
documento que pinta la app (`utils/songDocument*.ts` vía
`utils/songDocumentBundle.ts`) con su script de columnas y páginas
(`utils/songSheetLayout.ts`), en un navegador sin ventana. Mide todo, resume
en unas líneas y solo saca fotos de lo raro.

```bash
node scripts/lab/atril.js --villancicos  # las 26 de Navidad, todos los aparatos (~1,5 min)
node scripts/lab/atril.js                # todo el cantoral (~10 min)
node scripts/lab/atril.js --devices ipad6-h --scenes directo --shots 4
```

Necesita Playwright con Chromium (`npx playwright install chromium`; no es
dependencia del proyecto). Con WebKit instalado (en un Mac,
`npx playwright install webkit`), `--browser webkit` es lo más parecido al
iPad.

## Qué mide

**Aparatos** (`--devices`): `ipad6-h`, `ipad6-v` (el iPad de 6.ª/7.ª
generación), `ipad11-h`, `ipad13-h`, `iphone`, `iphone-se`, `android`, `web`.
Con su tamaño en puntos y sus márgenes seguros.

**Pantallas** (`--scenes`), con lo que pone la app en cada una:

| Escena         | Qué es                                                       |
| -------------- | ------------------------------------------------------------ |
| `atril`        | El detalle de la canción (en iPad, columnas o páginas solas) |
| `directo`      | Igual, con la fila del directo encima de la barra de abajo   |
| `completa`     | Pantalla completa (letra ×1,6, con scroll: lo de serie)      |
| `completa-pag` | Pantalla completa en páginas (el ajuste para el pedal)       |

**Marcas** (de más a menos grave; con ellas se ordena «lo peor»):

| Marca       | Qué quiere decir                                                         |
| ----------- | ------------------------------------------------------------------------ |
| `partida`   | Una estrofa que cabe en una página empieza en una y acaba en la otra     |
| `partitura` | Una partitura partida entre columnas                                     |
| `plegado`   | Un estribillo plegado en una página donde no se lee entero               |
| `suelto`    | Un arreglo suelto («\| Solo: violín») en otra columna que lo que anuncia |
| `se sale`   | Una línea más ancha que su columna (se corta)                            |
| `vacía`     | La última página casi vacía (< 25 %)                                     |
| `pequeña`   | Letra encogida por debajo del 86 % para que quepa                        |
| `muchas`    | 4 páginas o más                                                          |
| `media`     | Cabe en una página y deja media pantalla vacía                           |

Una estrofa repartida entre dos columnas **de la misma página** no se marca:
es lo buscado (nada de media columna vacía).

## Lo que deja

En `lab-out/` (no se sube):

- `atril.md`: el resumen por aparato y escena, y las 15 peores de cada uno.
- `atril.json`: cada medida (páginas, columnas por página, tamaño de letra,
  relleno de la última página, estrofas partidas…).
- Con `--shots N`: una hoja de contactos por aparato y escena
  (`<aparato>-<escena>.jpg`) con las páginas de las N peores y lo marcado
  **recuadrado en rojo**. Una imagen, no cien capturas.

## Probar un cambio (antes y después)

```bash
# 1) La hoja de antes del cambio, construida aparte
git stash   # o: git show HEAD:utils/songSheetLayout.ts > utils/songSheetLayout.ts
node scripts/build-sheet-bundle.js --out lab-out/.cache/antes.js
git stash pop
# 2) Medir las dos y comparar
node scripts/lab/atril.js --bundle lab-out/.cache/antes.js --out antes
node scripts/lab/atril.js --compare lab-out/antes.json
```

Cada línea del resumen dice entonces cuántas canciones han mejorado y cuántas
han empeorado. Un cambio en la hoja no se da por bueno con «0 peor» en una
sola canción: en todo el cantoral.

Un cambio solo de velocidad tiene que dar **lo mismo**: con `--json` de las
dos, cada canción en cada aparato y pantalla con el mismo modo, letra,
páginas y columnas (así se comprobó el 11/12/2026: 3528 de 3528).

## Lo que tarda (rendimiento)

```bash
node scripts/lab/rendimiento.js                    # Navidad, iPad 6 horizontal, CPU a ¼
node scripts/lab/rendimiento.js --bundle antes.js  # la hoja de antes, igual
```

Abre cada canción como la app (el estilo otra vez al cargar y `loaded`) con
la CPU frenada 4× (≈ iPad 6) y dice cuándo se enseña (`ready`), cuántas
maquetaciones enteras (`refit`) y pasadas de cortes (`relayout`) hace, y
cuánto bloquean. Con `--no-loaded`, como MCM App. Es para comparar antes y
después en la misma máquina; los milisegundos no son los del iPad.

## Límites

- La letra del sistema no está en Linux: Inter se parece a la de iOS y
  Liberation Sans a Roboto (algo más ancha: Android sale del lado pesimista).
- Chromium no es el WebKit del iPad: los cortes entre columnas pueden variar
  una línea. Para el último detalle, `--browser webkit` en un Mac.
- No hay barra de estado ni teclado; los márgenes seguros son los de cada
  aparato. Lo que mide es la hoja, no el resto de la pantalla.

## Lo que encontró (10/12/2026)

- **Estrofas partidas al pasar de página**: en el iPad 6 en directo, 11 de
  los 26 villancicos. Ahora una estrofa que empieza al final de una página y
  cabe en una pasa entera a la siguiente si no sale una página más; si
  saldría, se prueba la letra un poco más pequeña (hasta el 86 %) con las
  mismas páginas (`keepWhole` y `turnsPage` en `utils/songSheetLayout.ts`).
  Quedan 2.
- **Una palabra más ancha que la pantalla** («duerme...doooormidito», en
  pantalla completa en el móvil) se salía y se cortaba: ahora se parte entre
  sílabas.
- Una página de más en blanco al final si la estrofa movida dejaba sitio:
  las páginas se cuentan otra vez después de moverla.
- **Arreglos sueltos** («| Solo: violín» con una línea en blanco antes y
  después) al pie de una columna, con la estrofa que anuncian en la
  siguiente: 2 en los villancicos (y en el iPad 6 con la lista acoplada).
  Ahora van pegados a ella (`cue`/`cued` en `utils/songSheet.ts`,
  `wholeUnits` en `utils/songSheetPages.ts`): 0. Con el hueco que se ahorra,
  alguna sube de tamaño (El Tamborilero en directo, del 92 al 100 %).
- **Arreglos más grandes**: a 0,88 de la letra, en el iPad 6 en directo
  cinco canciones bajaban un tamaño (del 86 al 80 %); a 0,84 y en
  seminegrita, ninguna.

## Lo que encontró el de rendimiento (11/12/2026)

Villancicos en el iPad 6 horizontal, CPU a ¼: la hoja salía a los 1,42 s.
Tres maquetaciones enteras por carga (el estilo que volvía a entrar al
cargar y `fonts.ready` sin nada que cargar) y, dentro de cada una, el coste
de verdad: `tryColumns` repartiendo la canción en columnas equilibradas
(unos 200 ms por intento, hasta ocho intentos) y `relayout` midiendo línea a
línea entre escrituras. Ahora, una maquetación, columnas descartadas con la
letra seguida y cortes escritos de una vez: 0,72 s, con la misma maquetación
en todo el cantoral (`atril.js`, 3528 de 3528).

## Lo que encontró en los flecos (11/12/2026)

- **Secciones de una línea** («Laralala…», los acordes de un instrumental)
  **pegadas a sus vecinas** en páginas: la regla que no deja sola la primera
  línea de una sección y la que no deja sola la última pasan al borde de la
  sección. Con una sola línea, la sección quedaba pegada a la de antes y a
  la de después y se llevaba a la columna siguiente las dos últimas líneas
  de la estrofa anterior, con media columna vacía. Ahora esas reglas no
  valen para una sección de una línea. iPad 6 horizontal: huecos de media
  columna de 36 a 33 en atril y de 39 a 34 en directo; en directo, cuatro
  canciones con una página menos (Oración, de 2 páginas con la segunda casi
  vacía a 1 al 86 %; La Fuerza del Evangelio y Huracán, de 3 a 2, Huracán
  con la letra al 80 %).
- **Acordes cortados al final del renglón** (móvil a pantalla completa): un
  acorde vuela por encima de la letra sin ocupar ancho, y el último de un
  renglón se podía salir. Ahora, solo en las líneas que se salen, su trozo
  mide lo que el acorde y baja al renglón siguiente (`keepChordsIn`). Salmo
  150, Por Tanto Tiempo y Con cuerdas de ternura ya no se salen (Por Tanto
  Tiempo, 5 páginas al 100 % en vez de 4 al 86 %).
- **Título repetido** en pantalla completa en páginas: `body.paged h1` lo
  volvía a enseñar debajo de la cabecera, en cada página.
- En todo el cantoral (8 aparatos × 4 escenas): «se sale» de 22 a 2. En los
  móviles a pantalla completa con páginas, con un renglón más por página
  (sin el título repetido), entre 58 y 92 canciones ocupan una página menos
  y solo 3 una más; a cambio, en el iPhone hay 10 estrofas partidas más
  (de 34 a 44): con las páginas más llenas, alguna ya no pasa entera a la
  siguiente sin sumar una página, y la regla prefiere menos páginas.
- Quedan sin tocar: una caja de estribillo vacía de un par de píxeles arriba
  de una página cuando el estribillo se parte justo al final (Con cuerdas de
  ternura, página 5, en el móvil) y alguna última página con solo un arreglo
  (Cascada).
