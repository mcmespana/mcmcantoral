# design.md — MCM Cantoral

> Guía **prescriptiva** para quien toque interfaz (persona o IA). Corta a
> propósito. Lo que se puede romper sin enterarse está en un test, no aquí.
> Contexto y porqués: `docs/planes/fork-cantoral/03-diseno-y-flujos.md`.
> **Los tokens de `constants/theme.ts` mandan** sobre este documento.

## 1. La idea: «Escenario» (dirección A)

El atril de noche: **tinta casi negra y la luz cálida de una vela** (ámbar).
Oscuro primero; el claro («papel») bien hecho también. No es MCM App: **ni
azul MCM, ni colores por sección, ni territorios**. Estilo
decidido (D-05); afinarlo es cambiar valores en `constants/theme.ts`, sin
tocar pantallas.

## 2. Orden de prioridad (cuando dos cosas chocan)

1. **El directo**: cero toques para quien sigue, uno para quien dirige.
2. **Legibilidad de la letra** en penumbra, al sol y a un metro.
3. **Sin red, todo funciona.**
4. **Nativo** antes que propio (API del sistema → `@expo/ui` →
   `heroui-native` → componente propio).
5. Lo bonito.

## 3. Color

- **Solo roles**: `useTheme()` / `theme(isDark)` (`constants/theme.ts`) o
  `themeColors(isDark)` (`constants/colors.ts`, nombres heredados con los
  valores nuevos). Nada de hex en pantallas (`noNewMagicNumbers`).
- **Ámbar (`accent`) = acción principal, acordes y lo que está vivo.** Uno
  por pantalla como relleno (el botón principal). Tinta encima: `onAccent`.
- **Ámbar como TEXTO sobre claro → `accentText`**, nunca `accent` (no llega
  a 4,5:1; lo vigila `designTokens`).
- **En directo**: `live` (punto rojo) solo para «en directo»; nada más rojo.
- Interfaz ≥ 4,5:1. **Letra del Atril ≥ 7:1** en sus cuatro temas.

## 4. El Atril (la canción)

- Una sola vista de canción, la misma al estudiar, ensayar y en directo. El
  directo es una capa encima (seguir, avisos, reacciones), no otra pantalla.
- Temas de la hoja (`SheetPalette`): **Sistema** (claro/oscuro de la app),
  **Escenario** (negro real, OLED) y **Sol** (blanco y negro). En «Aa →
  Pantalla», a un toque.
- **Acordes en negrita** además de ámbar: se distinguen sin color.
- Marcado del cantoral: `<i>` 2ª voz (cursiva tenue), `<u>` altas/bajas
  (subrayado), `<b>` énfasis; `[*CLAP]` anotación (cursiva pequeña, no se
  transporta).
- **El sitio es de la letra.** Alrededor pueden ir la **Lista** (izquierda)
  y la **Consola del directo** (derecha, quien dirige), que se abren y
  cierran de un toque desde la barra. Con ≥ 1000 pt se acoplan; con menos
  flotan encima y se cierran al elegir (`utils/songWorkspace.ts`). La letra
  nunca baja de `MIN_SHEET_WIDTH`.
- **Columnas** Auto/1/2/3 en «Aa → Pantalla»; en Auto y ancho, si no cabe,
  columnas y luego páginas. **«Solo la letra»** quita cabecera, barra y
  paneles y deja una píldora flotante (‹ · menús · ›): todo se puede quitar,
  nada se pierde.
- **La lista se cambia en marcha** sin salir de la canción: tocar una =
  saltar; ⇅ = ↑ ↓ ✕; «Otra canción» = tocarla suelta (fuera de la lista,
  «Siguiente» vuelve a la lista) o meterla de siguiente o al final. Nada de
  arrastrar en directo: botones de un toque. **Se guarda sola** en la playlist
  de la que sale, y llega a quien sigue; para probar sin tocar la buena,
  «Guardar una copia» antes.
- **Debajo del título, una línea** (`components/song-detail/VoicingLine.tsx`)
  en la Lista del Atril y en el repertorio: quien **empieza** (🎺) al
  principio, el **tono como lo ve tu aparato** en español y mayúsculas
  (`SOL · C/3 · +5`) y los **solos y quien cierra** (🎸) al final. Sin
  tachados en las listas: lo cambiado para todos va en ámbar, los semitonos
  con fondo, lo que es **solo de tu instrumento** con borde y lo que no
  cuadra, ⚠.
- **Empieza, solos y outro** (`utils/songLeads.ts`): el 🎺 / 🎸 de la hoja de
  papel. Es de la **canción** y no se teclea aparte: sale de sus `{arr:
  Intro: trompeta}` / `{arr: Solo: guitarra}` / `{arr: Outro: piano}` (el
  admin de mcmapp-cantoral tiene botones para escribirlos) y de sus apuntes
  (marca «intro», «solo» u «outro» para un instrumento). El bajo, sin emoji
  propio, va con su nombre (nunca el de la guitarra).
- **Cada uno ve lo suyo** (`utils/songVoicing.ts`): manda **«para todos»**
  (tono y cejilla del repertorio, o de quien dirige). Quien no usa cejilla
  (todo menos la guitarra, o «Tono real» en Ajustes) lo ve en el tono real
  (SOL C/5 → DO); un instrumento que transporta (Si♭ +2) se suma solo. Una
  canción puede llevar **lo de un instrumento** («el piano, en DO»): se
  pone en «Tono y cejilla → ¿Para quién?» y, si suena distinto que todos,
  ⚠ «revisa». En la cabecera de la canción, lo cambiado para todos sale
  **tachado** (Cejilla ~~3~~ 2) y, si lo tuyo es otra cosa, «Para todos: …».
- En iPad la barra lleva **‹ · «Siguiente · Título»**: quien toca ve qué
  viene y pasa sin soltar el instrumento más de un instante. En el móvil,
  **‹ ⏭** con iconos (además de deslizar): adelante es lo normal, atrás a
  un toque.
- En directo, los **avisos de un toque** de quien dirige están en la
  consola; bajo la letra solo con «Cinta de avisos en la letra» encendida
  (apagada de serie): el sitio es de la letra. La información del directo
  («● 12 te siguen · wifi») es una **píldora que se pliega sola al minuto**
  en «● 12» y se abre tocándola; ‹ › se quedan siempre a la derecha.
- **Modo mando** (⤢ junto a la ✕ de la consola): la consola y la Lista a
  pantalla completa, sin letra, para dirigir desde otro aparato. Dos
  columnas desde 640 de ancho; en el móvil en vertical, «Directo | Lista».
  ‹ Ahora › abajo, en la zona del pulgar.
- **Girar el móvil**: solo en la canción, su pantalla completa y el mando
  (`useAllowRotation()` / `allowRotation()`); lo demás, fijo en vertical.
  Con la pantalla baja (`isShort`) la hoja no se pagina y entra sola en
  «Solo la letra».
- La hoja (`utils/songSheet*.ts`, `songDocument.ts`) es **zona espejo** con
  MCM App: cambios pensando en las dos (`docs/DIVERGENCIAS.md`).

## 5. Navegación y barras

- **Una pila, sin pestañas ni FAB** (T-05). Lo frecuente va en la **barra
  inferior de vidrio** (`components/ui/BottomBar.tsx`), contextual por
  pantalla: pulgar abajo, nunca en las esquinas de arriba.
- La cabecera es la del fondo (vidrio en iOS, sólida en Android/web) con los
  botones en `accentText` (`utils/cantoralHeader.ts`).
- Las listas reservan el hueco de la barra: `BOTTOM_BAR_SPACE` + área segura.
- Menús: nativo en iOS (`Stack.Toolbar.Menu`), `ContextMenuSheet` en el
  resto. Hojas: `BottomSheet`, que en iOS y Android es **la hoja del
  sistema** (UIKit / Material con TrueSheet, `components/sheet/`): asa,
  arrastre y alto los pone el sistema. La lista vertical de una hoja es
  `SheetScrollView` (no `ScrollView`): así, bajar la lista desde arriba baja
  la hoja. No se hacen hojas a mano con `Modal` ni se pinta un asa propia;
  para encadenar dos, se abre la segunda en `onCloseComplete`. Las filas de
  una hoja son `components/sheet/SheetRow.tsx`.
- **Una lista se ve y se cambia en la misma pantalla** (`RepertorioScreen`):
  tres botones con su nombre arriba (Añadir · Editar · Compartir), lo de tocar
  en la barra. No hay botón de guardar: una línea dice dónde está y si está al
  día, y lo que se quita se deshace en el aviso
  (`docs/planes/fork-cantoral/15-flujos-playlists-y-directo.md`).

## 6. Tamaños y toque

- Mínimo **44 pt**; **56 pt** en todo control de directo (`TouchTarget.live`,
  guantes y prisa). Los avisos del maestro se leen a un metro: nada de texto
  pequeño en directo.
- Tipografía del sistema (`constants/typography.ts`); los títulos se
  distinguen por tamaño y peso, no por color.
- Radios y espacios de las escalas (`constants/uiStyles.ts`,
  `constants/spacing.ts`); `radii.pillFull` para «redondo».

## 7. Vocabulario (D-12, D-24)

**Cantoral · Playlist (la tuya) · Repertorio (el de un evento) · Directo · Dirige / Maestro ·
Sigue · Aviso · Apunte · Arreglo.** Todo tiene que tener sentido en el modo normal: Navidad es una
capa encima.

- Las listas que uno se arma son **«Playlist»** siempre; **«Repertorio»** es la
  de un evento (D-24, `12` §2). Nunca a mano: las frases
  salen de `useListVocab()` (`utils/vocab.ts`), con su género («la
  playlist», «el repertorio»). Por dentro (rutas, servicios, Firebase) sigue
  siendo `repertorio`.

## 8. Antipatrones (no se envían)

- Un hex, un `fontSize` o un `borderRadius` a mano en una pantalla.
- Un FAB, una barra de pestañas o un botón importante arriba a la derecha.
- Ámbar sobre claro como texto; dos rellenos ámbar en la misma pantalla.
- Algo que tape la letra en directo (los avisos **empujan**, no tapan).
- Una acción de directo de más de 1 toque para quien dirige.

## 9. Checklist de una pantalla

- [ ] ¿Se entiende entornando los ojos? ¿Qué es título y qué es acción?
- [ ] ¿Oscuro, claro, Escenario y Sol? ¿Letra del sistema enorme?
- [ ] ¿iPad en horizontal y vertical, y ventana pequeña?
- [ ] ¿Toques del flujo dentro de `03` §5?
- [ ] ¿Controles de directo ≥ 56 pt? ¿Nada tapa la letra?
- [ ] ¿Nativo antes que propio?
