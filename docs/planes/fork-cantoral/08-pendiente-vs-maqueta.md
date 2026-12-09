# 08 · Lo que falta respecto a la maqueta (3/12/2026)

> Parte del plan [`README.md`](README.md). **Esta es la lista viva de lo que la
> build probada no hace (o hace distinto) frente a la maqueta** del 21/11:
> <https://claude.ai/artifact/TBGfc98GLHTma1vhY1wqHa>. La maqueta es la
> referencia visual: si la build se aparta, se corrige la build.
>
> **Cómo se hizo la comparación**: leyendo el código del fork y las capturas de
> la maqueta (iPad, Inicio, Atril siguiendo y maestro en móvil), **no** mirando
> la build en un dispositivo. Cada punto dice qué se comprobó en el código; lo
> demás hay que verlo en la build antes de cerrarlo. Al cerrar un punto, se
> tacha aquí y se anota en `CHANGELOG.md`.

---

## 0. Dónde está cada plan que falta

| Qué falta                                      | Dónde está el plan                                                                                             | Dónde está lo pendiente             |
| ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| **Consola del maestro en iPad** ★              | [`03`](03-diseno-y-flujos.md) §4.4 y §2 (principio 7); [`04`](04-directo.md) §11 tarea **4.7**; esta página §1 | §1 de esta página                   |
| Inicio, Atril y avisos «como la maqueta»       | [`03`](03-diseno-y-flujos.md) §4.1, §4.5; [`02`](02-datos-offline.md) §7                                       | §2-§4 de esta página                |
| Encender el modo Navidad (datos y panel)       | [`02`](02-datos-offline.md) §6-§7; [`07`](07-tiendas-y-villancicos.md) §4.2                                    | §5 de esta página; `TODO.md`        |
| Repertorios colgados del coro y modo por coro  | Sin plan escrito: nace aquí (§6)                                                                               | §6 de esta página                   |
| Directo (QR con IP, red local, relevo, pedal…) | [`04`](04-directo.md)                                                                                          | `TODO.md` → «Directo: lo que falta» |
| Apuntes y partituras                           | [`05`](05-apuntes-y-partituras.md)                                                                             | `TODO.md` → «Apuntes y partituras»  |
| Admin por código                               | [`06`](06-administracion.md), `functions/README.md`                                                            | `TODO.md` → «Fuera del código»      |
| Tiendas, router, ensayo, guion del 19/12       | [`07`](07-tiendas-y-villancicos.md)                                                                            | `TODO.md` → «Fuera del código»      |
| Llevar lo importable a MCM App                 | [`DIVERGENCIAS.md`](../../DIVERGENCIAS.md)                                                                     | Filas ⏳ / 🟢 de la tabla           |

---

## 1. ★ Consola del maestro en iPad — NO se puede perder

**Es lo más importante que falta.** Estaba en el plan desde el principio
(`03` §4.4: «en iPad horizontal, consola»; `04` §11 tarea 4.7: «consola
iPad»; `03` §2 principio 7: «iPad no es un móvil grande») y la maqueta la
dibuja entera, pero **no está hecha**, y el estado de las fases la daba por
buena sin estarlo (corregido en el README). En el 19/12 quien dirige con un
iPad en el atril es justo el caso para el que está pensada.

### Qué hay hoy (comprobado en el código)

- `useResponsiveLayout().isWide` solo centra y limita el ancho de las listas;
  **no hay ninguna disposición en columnas** para el directo.
- Los avisos del maestro son una **hoja inferior** (`LiveAvisosSheet`), no
  una columna fija.
- La presencia (cuántos te siguen) es **una píldora** en `LiveLayer` que se pliega sola al minuto (09/12/2026); el detalle, en la consola y en el modo mando.
- El **Equipo base** es otra pantalla (`EquipoBaseScreen`), no parte de la
  consola.
- Piezas que **ya existen y se reutilizan**: rejilla de avisos y «Ahora
  hacemos…» (`LiveAvisosSheet`), presencia (`presenceSummary`), cuenta atrás
  (`state.countdown`), secciones (`utils/liveSections.ts`), pedal, estado del
  equipo base.

### Qué lleva la maqueta (iPad horizontal, tres columnas)

1. **Izquierda — el bloque**: «MAÑANA 1 · 10:00-11:00», título del evento,
   «Cambio de bloque en 12:40 · 59 de 60 min» y la **lista numerada** de
   canciones con tono y cejilla; la de ahora resaltada («ahora») y la
   siguiente marcada. **Tocar una canción = mandarla** a todos.
2. **Centro — la canción**: título, «8 / 24 · Re · cejilla 3 · 3:20 ·
   siguiente: …», píldora **«● Diriges · PIN 4721»**, chips **«Ahora
   hacemos: Estrofa 1 · 2 · 3»**, las estrofas en columnas con la actual
   resaltada («AHORA · ESTROFA 2») y, abajo, **‹**, la **cuenta atrás de
   bloque** («2:00») y el botón grande **«siguiente canción ›»**.
3. **Derecha — la mesa de control**: **Avisos** en rejilla de dos columnas
   (uno destacado: «¡Más fuerte!»), **Conectados** (38 · «34 por la wifi del
   coro · 4 por la nube»), **Maestros** («David (tú) · Ana · Marta»), **Equipo
   base** («Android de la mesa · sirviendo») y las **reacciones** acumuladas
   (🔥 12 · 🎄 5 · 🙌 3).

### Hecho el 4/12/2026 (Atril para tocar)

- [x] Disposición por **ancho de ventana**, no por aparato
      (`utils/songWorkspace.ts`): ≥ 1000 pt, Lista a la izquierda y
      Consola a la derecha, acopladas; por debajo, flotan encima.
- [x] **Izquierda — el bloque** (`SetlistPanel`): lista numerada con tono y
      cejilla, «ahora» y «siguiente»; tocar una = mandarla.
- [x] **Derecha — mesa de control** (`LiveConsolePanel`, sin `Modal`):
      «● Diriges · PIN», avisos en rejilla de 56 pt, «Ahora hacemos…»,
      cuenta atrás de bloque, conectados por wifi/nube y reacciones.
- [x] **Centro**: la letra a 2-3 columnas si caben (o paginada) y, abajo,
      ‹ y «Siguiente · Título» grande.
- [x] **La lista en marcha** (`utils/atrilList.ts`): saltar, ordenar
      (↑ ↓ ✕), añadir («Siguiente» / «Al final») y tocar una **suelta** sin
      meterla; si diriges, lo ven todos (`LiveContext.editRepertorio`).
      «Guardar como repertorio nuevo» guarda la lista cambiada en una copia.
- [x] **Empieza y solos** (`utils/songLeads.ts`): el 🎺 / 🎸 de la hoja de
      papel, de cada canción (sus `{arr:}` y apuntes), pegado al título en la
      Lista (también siguiendo), el repertorio y «Siguiente · …».
- [x] **Maestros** («David (tú) · Ana · otro», por orden de llegada) y
      **Equipo base** («Este dispositivo / Otro dispositivo / Nadie», que
      lleva a su modo) en la consola (5/12, `utils/liveConsole.ts`).
- [x] La cabecera del bloque en la Lista: «3 de 24 · 10:00–11:00» y «59 de
      60 min» (con el `start` nuevo de `songs/packs`, `02` §6).
- [x] «Cambio de bloque en 12:40» en la cabecera de la Lista (5/12): la
      cuenta atrás del directo va delante de «59 de 60 min» y late sola
      (`SetlistPanel` → `CaptionLine`).
- [ ] Probar la cabecera en simulador y en un iPad.

### Cómo se planteó (propuesta original)

- La disposición depende del **ancho de la ventana**, no del aparato
  (Stage Manager y Split View, `04` §10): ≥ ~1000 pt → tres columnas; ~700-1000
  pt → dos (la mesa de control pasa a hoja); móvil → barra de hoy.
- Sacar el contenido de `LiveAvisosSheet` a componentes **sin `Modal`** para
  usarlos en la columna derecha y en la hoja; un `LiveConsole` en
  `components/live/` que solo coloca piezas existentes.
- Reglas que siguen valiendo: controles ≥ 56 pt (el guardarraíl de `03` §8),
  letra legible a un metro, el pedal sigue pasando página y canción.
- Probar en el **simulador de iPad** (`docs/desarrollo/PRUEBAS_EN_SIMULADOR.md`)
  porque no hay iPad físico a mano (A-05) y, en cuanto se pueda, en uno real.

---

## 2. Inicio en modo Navidad

Maqueta: una **sola tarjeta** — «VILLANCICOS SOLIDARIOS · sábado 19 dic ·
Cuatro Esquinas», «● En directo · dirige David · 38 conectados», la nota «Wifi
del coro · sin internet hace falta solo eso» y el botón **«Unirme al
directo»** — y debajo **«Bloques de hoy»** como tarjetas en horizontal con
«EN CURSO · 10:00», título y «24 canciones · 59 min». Después, «Cantoral» con
**Navidad la primera** (86 canciones) y sus **chips de subcategoría**
(Clásicos · Actuales · Versiones).

Hoy (código):

- [x] **Una sola tarjeta** (5/12): si estás dentro del directo del evento o
      el de tu coro es el del evento, la del evento lo dice («Diriges · 38 te
      siguen», «Estás dentro · sigues a David», «En directo · dirige David») y
      su botón pasa a «Volver al directo» (`homeLiveCards`, `eventLiveStatus`).
- [x] **«Bloques de hoy»** en carrusel (5/12), con la hora (`start` nuevo y
      opcional en `songs/packs`, `02` §6), «EN CURSO» y los pasados apagados;
      se abre por el que toca (`utils/eventBlocks.ts`).
- [x] **Wifi del coro** en la tarjeta si el evento va por la red local; quien
      dirige ve «34 por la wifi del coro · 4 por la nube». «N conectados» solo
      lo ve quien dirige (es quien lo sabe): a los demás no se les inventa.
- [x] **Chips de subcategoría** bajo la fila de Navidad (5/12): «Clásicos ·
      Actuales · …»; un toque y entras ya filtrado (`SongsList` con `sub`).
- [ ] Falta: poner `start` en los bloques de 2026 al publicarlos (`packs.py`,
      repo del cantoral) y verlo en la build.
- [x] Navidad la primera y la tarjeta del evento existen; **solo se encienden
      con `songs/cantoralConfig`** (§5).

## 3. Atril siguiendo al maestro (móvil)

Comprobado en el código: existen la píldora («Sigues a …», `LiveLayer`), la
sección resaltada, las reacciones agregadas, la cinta de aviso y la cuenta
atrás. **Por verificar en la build** que se ven como la maqueta:

- [ ] Píldora «● Siguiendo a David 📶» y, a su lado, «8 / 24 · Mañana 1».
- [ ] La estrofa actual en **caja ámbar** con la etiqueta «AHORA · ESTROFA 2»
      y la anterior atenuada.
- [ ] Cinta grande «AVISO DE DAVID · ¡Más fuerte!» que empuja la letra.
- [ ] Barra inferior: 😊 · «Bloque · 8 / 24 ▾» (salto dentro del bloque) · Aa.

## 4. Maestro en móvil

Maqueta: píldora «● Diriges · PIN 4721» y «👥 38 · 34 wifi · 4 nube»
(hecho el 5/12: la fila del maestro dice «34 wifi · 4 nube» en cuanto
alguien te sigue); hoja de
**Avisos** con «Para: Todos ▾», rejilla de dos columnas, «Escribir otro
aviso…» + Enviar; barra **‹ · ¶ Ahora hacemos… · ›**.

- [ ] Los **avisos del evento** de la maqueta («¡Hucha!», «Entran todos»,
      «Cambio de bloque», «Solo voces») no son los de serie
      (`DEFAULT_LIVE_PRESETS`): se ponen en `livePresets` de la config
      (candidato a editor en el Panel, §5).
- [x] Desglose «34 wifi · 4 nube» en la fila del maestro (5/12).
- [ ] Verificar el resto contra `LiveAvisosSheet` (¿A quién? · Aviso libre ·
      Ahora hacemos · Cuenta atrás · Reacciones · Mandados).

## 5. Encender el modo Navidad (Panel)

El modo está en la app pero **no sale hasta que `songs/cantoralConfig` lo
pida** (`02` §7). Desde el 3/12/2026 **se enciende desde MCM Panel**
(`mcmespana/mcmpanel`, sección «Cantoral · Navidad»), con una cajita que
explica qué cambia en la app; sustituye al fichero `config/cantoral.json` del
repo del cantoral para este nodo (D-19 revisada: **la fuente de verdad de
`songs/cantoralConfig` es el Panel**). Si el repo del cantoral llegara a
publicar ese nodo, pisaría lo del Panel: **no debe**.

- **Canciones navideñas**: ya hay alguna en la categoría Navidad; se elige
  como categoría destacada.
- **Bloques**: los de 2026 aún no están; **se usan los de 2025 de forma
  temporal** (los que haya en `songs/packs`). Si no se marca ninguno, la app
  enseña todos los de `songs/packs` (`HomeSections.tsx`).
- [ ] Cuando estén los de 2026: publicarlos con `packs.py publish` y cambiar
      la selección en el Panel (`07` §4.2).
- [ ] Editor de `livePresets` (avisos del evento) y `reactions` en el Panel.

## 6. Más adelante (anotado, sin plan todavía)

- [ ] **Los repertorios deberían colgar del «Coro Consolación Castellón»**
      (hoy cuelgan de `/choirs`, que crea cualquiera desde la app). Dónde
      tocar: `services/repertorios/`, `/choirs` y la sección Coros del Panel.
- [ ] **Limitar el modo Navidad a la gente de ese coro** (hoy es para todo el
      mundo que abra MCM Cantoral). Habría que añadir a la config una
      audiencia por coro y que `effectiveMode` la compruebe
      (`utils/cantoralConfig.ts`).
