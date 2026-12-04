# Icono de MCM Cantoral

## Elegido (04/12/2026): **C · «Seis cuerdas», paleta Ámbar 1**

Una **C de Cantoral** hecha de seis cuerdas (arcos concéntricos) sobre la
**tinta casi negra** de la app, con las cuerdas del ámbar oscuro de los
acordes hasta la crema del texto: una vela que se aviva hacia dentro. Son los
mismos colores de `constants/theme.ts`, así que el icono, el splash y la app
son una sola cosa. Lámina de pruebas (iOS claro, oscuro y tintado, Android con
sus máscaras, splash, web y tamaños pequeños):
[`final/board/final.png`](final/board/final.png).

| Pieza                            | Valor                                                                |
| -------------------------------- | -------------------------------------------------------------------- |
| Fondo                            | tinta `#0D0C0A`, con luz radial de tarjeta `#1B1915` en el centro    |
| Cuerdas (fuera → dentro)         | `#9A5B00` `#C98A12` `#FFBE2E` `#FFD36E` `#FAE3AE` `#F5F0E6`          |
| Rejilla (icono de 1024)          | radio exterior 330, cuerda 32, hueco 12, hueco central 78            |
| Apertura de la C                 | puntas a ±44° (fuera) cerrando 3° por cuerda hasta ±29° (dentro)     |
| Corte pequeño (≤ 48 px, favicon) | 3 cuerdas de 64 (`#C98A12` `#FFBE2E` `#F5F0E6`), puntas ±44/±38/±32° |
| Tintado de iOS                   | grises por luminosidad (CIE L\*), la cuerda más clara en blanco      |

En el corte pequeño se cae la cuerda más oscura (`#9A5B00`): a 16 px se
fundía con la tinta.

**Antes fue Azul 3** (solo unas horas del 04/12, commit `f8ee99e`, sin llegar
a ninguna build): marino `#1E317E` y cuerdas de cielo a blanco. Se rehace con
`python3 src/kit.py azul3`; sus maestros siguen en `final/master/c-azul3-*`.

Todo son arcos SVG puros (sector anular con remates semicirculares), sin
polilíneas: escala limpia a cualquier tamaño.

### Dónde va cada fichero

| Uso                                 | Fichero                                                         | `app.json`                               |
| ----------------------------------- | --------------------------------------------------------------- | ---------------------------------------- |
| iOS claro (opaco, RGB)              | `assets/images/icon.png`                                        | `ios.icon.light` (y `icon`)              |
| iOS oscuro (fondo transparente)     | `assets/images/icon-dark.png`                                   | `ios.icon.dark`                          |
| iOS tintado (grises por luminancia) | `assets/images/icon-tinted.png`                                 | `ios.icon.tinted`                        |
| Android adaptativo                  | `adaptive-icon.png` + `adaptive-bg.png` + `monochrome-icon.png` | `android.adaptiveIcon` (fondo `#0D0C0A`) |
| Splash (claro y oscuro iguales)     | `assets/images/splash-icon.png` sobre `#0D0C0A`                 | plugin `expo-splash-screen`              |
| Web / PWA                           | `public/icons/*` (+ `icon-maskable-512.png`), `favicon.png`     | `public/manifest.json`                   |
| Pantallas de la app                 | `assets/images/icon-120…512.png` (`constants/iconAssets.ts`)    | —                                        |

El icono y el splash **no viajan por OTA**: hace falta build nativa.

### Cómo regenerarlo

Desde `docs/icono/final/`:

```bash
python3 src/kit.py      # ámbar 1 (o `azul3`): master/c-<paleta>-*.svg, build/*.svg, geometry y palette.json
node src/render.js      # png/ a tamaño exacto con el Chromium de Playwright
node src/board.js       # board/final.png (la lámina de pruebas)
```

Los PNG opacos (`icon*.png`, `icon-tinted.png`, `adaptive-bg.png`,
`icon-maskable-512.png`) se aplanan a RGB sin alfa antes de copiarlos (Apple
rechaza el icono con canal alfa):

```bash
python3 -c "from PIL import Image; import sys; [Image.open(f).convert('RGB').save(f) for f in sys.argv[1:]]" png/icon*.png png/adaptive-bg.png
```

Luego se copian a `assets/images/` y `public/icons/` con los nombres de la
tabla, y si cambia el fondo, el color va en `app.json` (adaptativo y splash)
y en `background_color` de `public/manifest.json`. `png/` no se guarda en el repo: se regenera.

Maestros sueltos (para Canva, imprenta, redes): `final/master/c-ambar1-*` —
icono, símbolo sin fondo, corte pequeño y monocromo. Para otra paleta, se
añade a `PALETTES` en `src/kit.py`.

## Las otras ideas (por si se quieren recuperar)

Todo está en [`libre/`](libre/), con sus generadores en `libre/src/`
(python con `shapely`: `pip install shapely`; láminas con Playwright).

| Idea                 | Qué es                                                     | Ficheros                          |
| -------------------- | ---------------------------------------------------------- | --------------------------------- |
| **A · Coro**         | Cinco voces de distinta altura: el coro cantando a la vez. | `libre/a-coro-*` (+ 7 paletas)    |
| **B · Fogata**       | Una fogata: la canción de campamento y de convivencia.     | `libre/b-fogata-*`                |
| **C · Seis cuerdas** | La elegida, en todas sus paletas (ámbar y azules).         | `libre/c-cuerdas-*` (+ 6 paletas) |
| **D · Pájaro**       | Un pájaro cantor: la canción que vuela.                    | `libre/d-pajaro-*`                |

- Comparativa de las cuatro: [`libre/concepts.png`](libre/concepts.png);
  paletas: [`libre/a-paletas.png`](libre/a-paletas.png),
  [`libre/c-paletas.png`](libre/c-paletas.png) («Ámbar 1» = `ambar-tinta`, «Azul 3» = `azul-marino`) y
  [`libre/colour-board.png`](libre/colour-board.png).
- Cada idea trae `icon`, `icon-dark`, `mono`, `adaptive-fg/bg` y `symbol`:
  para pasar una a la app basta con adaptar `final/src/kit.py` a su geometría
  (o exportar sus SVG con `final/src/render.js`) y seguir los pasos de arriba.
- Primera tanda (03/12, estilo «Escenario», tinta y ámbar de vela):
  [`propuestas/`](propuestas/) y [`propuestas.png`](propuestas.png) — A llama
  con nota, B atril, C M de pentagrama, D cantoral y vela, E directo, F la M
  de MCM.
