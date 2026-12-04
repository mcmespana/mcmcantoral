# Icono de MCM Cantoral

## Elegido (04/12/2026): **C · «Seis cuerdas», paleta Azul 3**

Una **C de Cantoral** hecha de seis cuerdas (arcos concéntricos), sobre el
**azul marino de Consolación**, en degradado de cielo a blanco de fuera
adentro. Cuerdas de guitarra, pentagrama y la C a la vez. Lámina de pruebas
(iOS claro, oscuro y tintado, Android con sus máscaras, splash, web y tamaños
pequeños): [`final/board/final.png`](final/board/final.png).

| Pieza                            | Valor                                                                |
| -------------------------------- | -------------------------------------------------------------------- |
| Fondo                            | marino `#1E317E` (arriba se aclara a `#2A3F8E`)                      |
| Cuerdas (fuera → dentro)         | `#31AADF` `#55BDE5` `#9BD9EC` `#BCE6F3` `#DDF3F9` `#FFFFFF`          |
| Rejilla (icono de 1024)          | radio exterior 330, cuerda 32, hueco 12, hueco central 78            |
| Apertura de la C                 | puntas a ±44° (fuera) cerrando 3° por cuerda hasta ±29° (dentro)     |
| Corte pequeño (≤ 48 px, favicon) | 3 cuerdas de 64 (`#31AADF` `#9BD9EC` `#FFFFFF`), puntas ±44/±38/±32° |

Todo son arcos SVG puros (sector anular con remates semicirculares), sin
polilíneas: escala limpia a cualquier tamaño.

### Dónde va cada fichero

| Uso                                 | Fichero                                                         | `app.json`                               |
| ----------------------------------- | --------------------------------------------------------------- | ---------------------------------------- |
| iOS claro (opaco, RGB)              | `assets/images/icon.png`                                        | `ios.icon.light` (y `icon`)              |
| iOS oscuro (fondo transparente)     | `assets/images/icon-dark.png`                                   | `ios.icon.dark`                          |
| iOS tintado (grises por luminancia) | `assets/images/icon-tinted.png`                                 | `ios.icon.tinted`                        |
| Android adaptativo                  | `adaptive-icon.png` + `adaptive-bg.png` + `monochrome-icon.png` | `android.adaptiveIcon` (fondo `#1E317E`) |
| Splash (claro y oscuro iguales)     | `assets/images/splash-icon.png` sobre `#1E317E`                 | plugin `expo-splash-screen`              |
| Web / PWA                           | `public/icons/*` (+ `icon-maskable-512.png`), `favicon.png`     | `public/manifest.json`                   |
| Pantallas de la app                 | `assets/images/icon-120…512.png` (`constants/iconAssets.ts`)    | —                                        |

El icono y el splash **no viajan por OTA**: hace falta build nativa.

### Cómo regenerarlo

Desde `docs/icono/final/`:

```bash
python3 src/kit.py      # master/*.svg y build/*.svg (+ geometry.json)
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
tabla. `png/` no se guarda en el repo: se regenera.

Maestros sueltos (para Canva, imprenta, redes): `final/master/` — icono,
símbolo sin fondo, corte pequeño y monocromo.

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
  [`libre/c-paletas.png`](libre/c-paletas.png) («Azul 3» = `azul-marino`) y
  [`libre/colour-board.png`](libre/colour-board.png).
- Cada idea trae `icon`, `icon-dark`, `mono`, `adaptive-fg/bg` y `symbol`:
  para pasar una a la app basta con adaptar `final/src/kit.py` a su geometría
  (o exportar sus SVG con `final/src/render.js`) y seguir los pasos de arriba.
- Primera tanda (03/12, estilo «Escenario», tinta y ámbar de vela):
  [`propuestas/`](propuestas/) y [`propuestas.png`](propuestas.png) — A llama
  con nota, B atril, C M de pentagrama, D cantoral y vela, E directo, F la M
  de MCM.
