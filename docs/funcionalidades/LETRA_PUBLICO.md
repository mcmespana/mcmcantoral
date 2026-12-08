# Letra para el público (`/letra`)

La página que abre la gente de la calle con el QR del concierto: la letra
de lo que suena en su móvil, grande, sin acordes y sin tocar nada.

## Cómo se usa

- **Quien dirige**: hoja «Directo» (📣) → «Para el público» → «Ver el QR de
  la letra» (o «Compartir la letra para el público»). Solo sale si el
  directo va por la nube: la wifi del coro no llega a los móviles de la
  calle.
- **El enlace**: `https://mcmcantoral.expo.app/letra?c=<clave>` (o
  `?coro=<id>`). **`/letra` a secas** sigue al directo del evento
  (`event.liveKey` en `songs/cantoralConfig`): es el que conviene imprimir
  en un cartel.
- **Quien mira**: ve «Ahora suena», el título y la letra. Si quien dirige
  marca una estrofa («Ahora: Estribillo»), se resalta y se lleva a la vista
  (salvo que la persona esté desplazando a mano). Puede mirar **una arriba**
  («Antes sonó») **y una abajo** («Después va…») y volver con «Volver a lo
  que suena»; al cambiar de canción vuelve sola.

## Nieve y luces

Solo web, CSS puro (sin renders por fotograma). De serie: en modo Navidad
o del 1/12 al 6/1. El ❄ de la esquina lo apaga o enciende (se recuerda en
el navegador). Para todos: `publicFx` en `songs/cantoralConfig`
(`auto` · `on` · `off`; `off` manda sobre lo de cada uno).

## Datos

Solo lectura de `choirSessions/<clave>/state`, `current` y `expiresAt`
(`watchPublicLive`). No se apunta en la presencia ni lee el nodo entero.
Con un maestro de MCM App (solo `current`) también funciona. La letra sale
del ChordPro del maestro o del cantoral offline (`lyricBlocks`).

## Piezas

| Qué                              | Dónde                                                                                            |
| -------------------------------- | ------------------------------------------------------------------------------------------------ |
| Ruta                             | `app/letra.tsx`                                                                                  |
| Pantalla (móvil)                 | `screens/PublicLyricsScreen.tsx`, `components/public/PublicParts.tsx`                            |
| Qué se enseña (puro)             | `services/live/publicView.ts`                                                                    |
| Letra sin acordes y diapositivas | `utils/publicLyrics.ts`                                                                          |
| Nieve y guirnalda                | `components/public/ChristmasFx.web.tsx`, `utils/publicFx.ts`                                     |
| Tokens (color, tamaños)          | `constants/publicScreen.ts`                                                                      |
| Tests                            | `__tests__/publicLive.test.ts`, `__tests__/publicLyrics.test.ts`, humo en `screenSmoke.test.tsx` |

## Pendiente: diapositivas 16:9

Para una pantalla o proyector: otra vista que coma del mismo `PublicView`
y pinte `lyricSlides(lyricBlocks(...), 4)` de una en una, centradas y
enormes (la escala `PublicType.wide` es el punto de partida), avanzando con
la sección que marca quien dirige (`LyricSlide.section`) y, si no marca,
con las flechas del teclado. La ruta podría ser `/letra?modo=pantalla`.
Acordes: fuera a propósito; si algún día se quieren, `lyricBlocks` es el
sitio (hoy descarta `seg.chord`).
