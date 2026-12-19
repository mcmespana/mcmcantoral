# TODO — MCM Cantoral

> Tareas sueltas. El plan y su orden están en
> `docs/planes/fork-cantoral/README.md` §5; aquí solo lo que no cabe allí.
>
> **★ Lo que falta frente a la maqueta —y sobre todo la consola del maestro en
> iPad— está en [`docs/planes/fork-cantoral/08-pendiente-vs-maqueta.md`](docs/planes/fork-cantoral/08-pendiente-vs-maqueta.md).**

## ▶▶▶ Mapeo de direcciones (15/12/2026, `14`)

- [ ] **Usuario**: guardar la clave de Claude y desplegar `revisarMapeo`
      (`functions/README.md` «Ponerlo en marcha»). Hasta entonces, «Pedir
      revisión» dice «La revisión con IA aún no está activada en el
      servidor»; la revisión de la app funciona igual.
- [ ] Alta en bloque en el inventario de lo que falta (`14` §5).
- [ ] Exportar el mapeo en PDF para pegarlo en la mesa.
- [ ] Guardar el archivo original (PDF/DOCX) del mapeo en Storage para
      verlo tal cual (hoy: «Abrir el documento original» si vino de enlace).
- [ ] **Usuario**: volver a desplegar `revisarMapeo` para que la IA dé
      también ideas de mejora.

## ▶▶▶ Tras el repaso de interfaz (15/12/2026)

> El repaso entero está en `DSB-REPASO.md` y en el CHANGELOG del 15/12.
> Esto es lo que quedó fuera, hablado con el usuario.

- [ ] **La carga de canciones con IA no funciona** (lo dice el usuario,
      15/12): «Canción nueva» → foto / PDF / otra web, que lee la IA del
      admin del cantoral (`components/song-editor/NewSongStart.tsx`,
      `services/songEditorService.ts`: `songs/editor/url` → NAS, trabajos
      largos con espera). Sin diagnosticar: mirar primero si el NAS responde
      y si `ping` dice que tiene la IA activada; luego el trabajo en segundo
      plano.
- [ ] **Repaso a fondo de Alta y Revisar** (área técnica) en otra sesión: el
      repaso del 15/12 solo pasó por encima (son las pantallas más largas).
- [ ] **Unificar «Solo la letra» y «Pantalla completa»** (visto bueno del
      usuario, 15/12; le gusta mucho «Solo la letra»: esconde los menús y
      todo sigue igual). Propuesta: un solo modo dentro del Atril, «Solo la
      letra», que se queda con lo bueno de la pantalla completa sin sacarte
      de la canción: la píldora que se esconde sola (`useImmersiveChrome`),
      ▶ desplazamiento automático con su velocidad y «Páginas»; en la web,
      al entrar pide además la pantalla completa del navegador y la F
      alterna. «Pantalla completa» sale del «⋯» y
      `/cancionero/pantalla-completa` se queda solo como puente de enlaces
      que abre la canción en «Solo la letra». El ▶ no sale si no hay nada
      que desplazar.
- [ ] **Directo: mejoras pensadas, no hechas antes de Villancicos** (no se
      toca el directo a 4 días del 19/12 sin poder probarlo con dos
      aparatos): (1) una tira «Sin conexión · sigues donde ibas» para quien
      sigue cuando se cae la red, en vez de que solo cambie el punto;
      (2) que «Por libre» se vea siempre mientras lo estás, no solo al
      pulsarlo; (3) cabecera de la consola del maestro en iPad con la
      siguiente canción y el contador de gente siguiendo a la vista.
- [ ] **Próxima build nativa**: barra de estado clara desde el arranque en
      iOS (`ios.infoPlist.UIStatusBarStyle: UIStatusBarStyleLightContent` en
      `app.json`). En JS ya sigue el tema de la app (`Appearance
      .setColorScheme` en `app/_layout.tsx`), pero la pantalla de carga y el
      primer instante los decide el Info.plist.
- [ ] Ideas sueltas del repaso: pasar `SwipeColors` (verde/rojo de deslizar)
      a los roles del tema; en la Lista, alto de fila fijo de 56 que corta
      con letra grande del sistema; ‹ › entre canciones de la categoría en
      iPad.

## ▶▶▶ Área técnica: lista de fallos y mejoras (13/12/2026, probando F1–F5 en preview)

> Anotado por el usuario. Hechos el 13/12 (solo JS, sin build nativa); **falta
> probarlos en el móvil** (los de teclado y hojas, sobre todo, que no se pueden
> ver desde un test). Contexto: `docs/planes/fork-cantoral/13-inventario-tecnico.md`.

- [x] **Material prestado/alquilado en bloque**: al añadir a la lista del
      montaje, «Varias a la vez»: una cosa por línea (con «4 atriles» o
      «3 × XLR» para las unidades), todas con el mismo sitio, categoría y
      origen (`parseLineasMaterial`).
- [x] **Rediseñar «Equipos» del montaje**: arriba «Eres …» (cambiar con
      `WhoSheet`), tu equipo delante, resaltado y con «Tú», y la gente como
      chips con tu nombre marcado. Quién eres (`techMe`) y los nombres de las
      personas (`techPeople`) se recuerdan en Ajustes del dispositivo
      (`useTechMe`); las iniciales de lo que marcas salen de ahí.
- [x] **Campos que no suben con el teclado**: las pantallas con campos (alta,
      pruebas, documentos) usan `KeyboardScroll` (iOS: insets automáticos;
      Android: hueco del teclado y scroll hasta el campo) y la lista de
      «¿Qué más hay aquí?» de Revisar ya es `SheetScrollView`. Las hojas se
      arreglan con lo de la caja (abajo).
- [x] **Editar una maleta (caja) por segunda vez**: la causa era
      `TrueSheetHost`, que soltaba el `scrollableRef` al cerrar y el contenido
      sigue montado, así que la segunda apertura se quedaba sin alto ni
      teclado. Ya no se suelta (test en `sheetScrollView.test.tsx`).
- [ ] **Probar en el iPhone y en Android**: editar una caja dos veces; escribir
      en «Nota de la lista» y en «Anotaciones» del alta con el teclado
      abierto; «Equipos» con y sin nombre; «Varias a la vez» con origen.

## ▶▶▶ Playlists y eventos (11/12/2026, D-24): prompts pendientes fuera de la app

> La app ya está (`docs/planes/fork-cantoral/12-playlists-y-eventos.md`).
> Falta ejecutar, cada uno en su repo, estos dos prompts (pegarlos tal cual):

- [ ] **Repo del cantoral** (`mcmespana/mcmapp-cantoral`): eventos con
      estructura en 🎼 Packs (evento → año, coro, orden) y publicarlos con
      cada pack → [`docs/prompts/PROMPT_CANTORAL_EVENTOS.md`](docs/prompts/PROMPT_CANTORAL_EVENTOS.md).
- [ ] **MCM Panel** (`mcmespana/mcmpanel`): elegir evento, año y coro en
      `cantoralConfig.event` (los repertorios, opcionales) →
      [`docs/prompts/PROMPT_MCM_PANEL_EVENTOS.md`](docs/prompts/PROMPT_MCM_PANEL_EVENTOS.md).
- [ ] Mientras tanto, en MCM Panel: que `cantoralConfig.event` nombre en
      `packs` los repertorios de 2026 (hoy `pack-nuevo`). Si no nombra
      ninguno, la app enseña los de 2026 que deduce del texto `event` y
      **nunca** los de 2025.

## ▶▶▶ iPad en el atril (10/12/2026): lo que queda de la tanda urgente

> Hecha deprisa y **sin pasar tsc, lint ni tests** (lo pidió el usuario: «lo
> que falte que otro agente lo arregle»). Commits en la rama
> `claude/sweet-wright-gqam88`. Contexto: CHANGELOG del 10/12 18:50.

1. [x] `npm install`, `npx tsc --noEmit`, `npm run typecheck:tests`,
       `npm run format`, `npm run lint`, `npm test`, y arreglar lo que salga
       (hecho el 10/12 a las 20:10: 1983 tests, lint y formato limpios).
       Tests que seguro cambian: `songSheetLayout*` (paginar, ancla, velo,
       `sheet-turn`), `liveCueTap.dom` (`cueOnTurn`), `liveSections`
       (anillo, 60 s, `reveal`, `autoPage`), `abcParts` (`abcFolded` sin
       instrumento pliega), `abcPlay.dom` (velocidades, 120), la fila del
       directo (`useLiveRowFold` empieza plegada), `songSheet*` (`sameNotes`,
       sin adivinar con estribillo marcado, `markEnvsWithAbc`), `bottomBar`
       (`liveDot`), `songDisplayBridge` (`mark()` antes de cambiar el cuerpo),
       `songWorkspace` (`followedSelectable`, `followedCaption`) y la
       bienvenida (el paso «role» cierra con «Listo»).
2. [ ] Tests nuevos (regla 5): ancla de página al remaquetar; `foldAbcInHtml`;
       `markEnvsWithAbc`; quien sigue toca una fila → `setFree(true)` y abre
       con la lista del directo; irse por libre conserva tono y cejilla.
3. [x] **Laboratorio del atril** (10/12): `node scripts/lab/atril.js --villancicos` /
       `node scripts/lab/atril.js`, 8 aparatos × 4 pantallas, medidas y hoja de
       contactos de lo marcado (`docs/desarrollo/LABORATORIO.md`). Ya
       arregló las estrofas partidas al pasar de página y las palabras que
       se salían en el móvil.
4. [ ] Si el fundido al cambiar de canción aún se nota en el iPad 6: doble
       WebView (la siguiente se maqueta detrás).
5. [ ] Partitura en mitad de un estribillo: la sección se parte en tres
       (estribillo · partitura · resto); debería ser una con la partitura
       dentro.
6. [ ] Las cintas («Ahora: …», avisos) aún cambian el relleno de la hoja y la
       remaquetan: que floten como la fila del directo.
7. [ ] `design.md` §8 («los avisos empujan, no tapan»): la fila del directo
       ahora flota sobre la letra.
8. [ ] Barra de abajo del atril translúcida, con la letra pasando por debajo
       (punto 1 del usuario; hecho solo para la fila del directo).
9. [ ] Quien sigue: la cinta «Ahora: …» compacta, en la línea de las
       reacciones (punto 6).
10. [ ] Partitura más alta que la página: se corta; escalarla a la altura de
        la página en modo paginado.
11. [ ] Vertical u horizontal: probar el Himno (Mediterránea) y El
        tamborilero en vertical con el laboratorio y decidir.
12. [ ] «Veré la estrella»: el «solo de guitarra» final cae solo en una
        página. Evitar una última página con una sola sección corta.
13. [ ] Feliz Navidad: el usuario dejó una versión sin publicar (no se pudo
        leer: el MCP de Firebase no conectó). Revisar `{soc}`/`{eoc}` de «I
        wanna wish you».
14. [ ] El punto 4 del usuario («un drama gordo sobre el que pensar») quedó
        sin terminar: preguntarle.
15. [ ] `npm run build:sheet-bundle` tras los cambios de la zona espejo, si
        el admin usa la hoja empaquetada.

## Preparado, a la espera de build nativo

- [ ] **Descargar OTA con la app cerrada** — **ya está en `main`** (rama
      `claude/project-thread-m836a8` fusionada): tarea de
      `expo-background-task` que comprueba y descarga la OTA sin aplicarla
      (`services/backgroundOta.ts`, registro en `app/_layout.tsx`, plugin en
      `app.json`). Falta que salga en un **build nativo** (`expo-background-task` y
      `expo-task-manager`; el commit llevó `[skip-ota]`). Mejor
      esfuerzo: iOS decide cuándo despierta, Android mínimo ~15 min; no corre
      con cierre forzado ni ahorro de batería. Probar en un build de
      desarrollo antes. Misma pieza que en MCM App.

## ▶▶ Cola del 6/12 (decidida con el usuario; la ejecuta otro agente)

> **Empieza por el primer paso sin marcar y sigue en orden**, sin
> re-preguntar lo decidido aquí. Cada paso = código + tests + CHANGELOG +
> OTA a `preview` por tandas, `production` no se toca (`CLAUDE.md` regla 7). Detalle de cada idea:
> `docs/planes/fork-cantoral/11-ensayos-tiempos-y-estadisticas.md`.
>
> **Dónde va lo de administrar (decidido):** en la **propia app del
> Cantoral**, en su área de admin (la de la contraseña «coco» / código del
> evento, `06-administracion.md`), **no en MCM Panel**. Motivo: son datos que
> solo usa el Cantoral, se miran en el móvil o el iPad durante el evento (a
> mediodía) y así no hace falta otro despliegue. MCM Panel, como mucho, más
> adelante y solo para mirar el archivo.
>
> **Datos nuevos**: un solo nodo `cantoralStats/` (propuesta:
> `cantoralStats/runs/<pushId>` = una pasada de un repertorio en directo o
> ensayo, y `cantoralStats/escaleta/<repId>` si la escaleta se comparte).
> Hay que: añadirlo a `__tests__/firebaseNodesGuard.test.ts` y a la regla 1
> de `CLAUDE.md`; escribir su regla y su test en `mcmapp`
> (`mcm-app/database.rules.json` + `__tests__/databaseRules.test.ts`, rama
> `claude/…`), **sin desplegarla** (las despliega el usuario). Mientras no
> esté desplegada, la escritura funciona igual (las reglas abiertas de hoy).

### A. Tiempos de las canciones (`11` §2) — primero, el resto se apoya aquí

- [x] **A1. Estimación pura** (hecho 10/12) `utils/songDuration.ts`: segundos estimados
      de una canción por nº de líneas/secciones, repeticiones (`{c}`/coros) y
      `{tempo}`; si tiene `{duration}`/`{duracion}`, manda esa. Test con
      canciones reales de la semilla (`assets/cantoral/`). Sustituir donde hoy
      se calcula la duración de un bloque (`reps.durationOf`,
      `hooks/useRepertorios.ts`) para que «59 de 60 min» ya no tenga
      «canciones sin duración».
- [ ] **A2. Medición real**: el directo ya mide cuánto está cada canción en
      pantalla (`services/live/protocol.ts`, resumen al cerrar). Al cerrar el
      directo (quien dirige), subir la pasada a `cantoralStats/runs/<id>`:
      `{ repId, repTitle, mode: 'directo'|'ensayo', startedAt, endedAt,
  songs: [{ file, seconds, order }] , gaps: [...] }`. Descartar < 20 s
      (pasos de largo). Ensayo marcado aparte (no entra en medias).
      Sin red: cola local y se sube al volver.
- [ ] **A3. Medias**: `services/stats/` lee `cantoralStats/runs` (con caché
      offline como el catálogo) y da por canción «cantada N veces · media
      3:40». La media real sustituye a la estimación cuando hay ≥ 2 pasadas.
      Se ve en la ficha de la canción (⋯ → info) y en la fila del repertorio.

### B. Escaleta en los repertorios (`11` §3)

- [ ] **B1. Huecos de escaleta**: en un repertorio, entre canciones,
      elementos que no son canción («Presentación», «Habla X», «Sorteo»)
      con duración opcional. Modelo en `services/repertorios/` (tipo de
      item nuevo, retrocompatible con los repertorios guardados y con el
      protocolo del directo: quien no lo entienda lo salta). Se ven en la
      Lista (`components/song-detail/SetlistPanel.tsx`), en el repertorio y
      en la consola; cuentan en el total del bloque, no en las medias.
- [ ] **B2. Himnos marcados**: los dos himnos (el «Feliz Navidad» y el de
      Villancicos Solidarios) en color en el repertorio y con «Aquí va la
      presentación del proyecto». Qué canciones son: configurable en
      `songs/cantoralConfig` (`hymns: [filename…]`, `utils/cantoralConfig.ts`)
      con valor por defecto.

### C. Estadísticas (`11` §4-§5) — pantalla en el área de admin del Cantoral

- [ ] **C1. Por evento**: qué se cantó, cuántas veces cada una, real vs.
      estimada, lo previsto que **no** se cantó, total por bloque.
- [ ] **C2. A mediodía**: con los bloques de la mañana, cuánto se va
      desviando cada bloque de la tarde y sugerencias («quita 1 canción de
      ~3 min de Tarde 1»); aplicarlo edita el repertorio.
- [ ] **C3. Histórico entre años**: las más cantadas, medias.
- [ ] **C4. Exportar** el resumen (PDF/WhatsApp, como los informes del área
      técnica `components/montaje/`).

### D. Coros (usuario, 6/12: «solo repertorios en cada coro y modo Navidad por coro»)

- [ ] **D1. Repertorios dentro de cada coro** (`choirs`): los del coro se
      ven al entrar en él y se sincronizan entre sus miembros. Base puesta
      el 11/12 (D-24): cada evento tiene su coro (`choir` del pack o de
      `cantoralConfig.event`, `12-playlists-y-eventos.md` §3).
- [ ] **D2. Modo Navidad por coro**: el coro puede activarlo/desactivarlo
      por encima del global de `songs/cantoralConfig`.

### E. Explicar al usuario y esperar respuesta (no ejecutar)

- [ ] **E1. Editor de los avisos rápidos del directo** (usuario: «no lo
      entiendo, suena interesante, me vas diciendo»). Explícale: los
      botones que el maestro toca para mandar un aviso a todos («¡Hucha!»,
      «Entran todos», «Solo voces», «Cambio de bloque») hoy son fijos
      (`DEFAULT_LIVE_PRESETS`); con el editor, cada evento tendría los suyos
      (`livePresets` en `songs/cantoralConfig`), editables desde el área de
      admin del Cantoral. Propón hacerlo ahí (encaja con lo de arriba).
- [ ] **E2. «Pantalla completa» vs «Solo la letra»**: el usuario lo quiere
      **debatir en breve** (ver «Aparcado»). Llévale la propuesta, no lo hagas.

### Más adelante (el usuario lo dijo: no ahora)

- Fotos del material técnico (Storage + regla en `mcmapp`).
- QR con `ip:puerto` (no es necesario ya; si sobra tiempo, vale).
- Portar a MCM App las filas 🟢 de `docs/DIVERGENCIAS.md`.
- La pantalla de contraseñas en MCM Panel: el usuario cree que **ya está
  hecha**; solo comprobar que escribe en `/_config/cantoral/adminCodes` y
  `adminCodeHashes` (prompt en `functions/README.md`).

## ▶ Cola de código (en orden)

> Ordenada con el usuario el 4/12. **«Ve haciendo» = el primer paso sin
> marcar.** Cada paso es una entrega cerrada (código + tests + CHANGELOG)
> que se puede probar sola. Lo de «Aparcado» no se empieza sin hablarlo.

### 1. Pantalla antes del permiso de red local de iOS — sencillita

- [x] Antes de que iOS enseñe su aviso (la primera vez que se busca por la
      wifi en «Unirme», `components/live/LiveJoinSheet.tsx`), una hoja
      propia de una pantalla: qué es («para seguir al maestro por la wifi
      del coro, aunque no haya internet»), un dibujo y **Continuar**. Se
      enseña una sola vez (ajuste guardado). Si después sale denegado: una
      línea con «Abrir Ajustes». Nada más (`04` §5.4). Solo JS. **Hecho
      (4/12)**: `hooks/useLocalNetworkPrimer.ts`.

### 2. Consola: qué instrumentos tienen parte propia en esta canción

- [x] En la consola de quien dirige, junto a la canción de ahora, una fila
      corta con las **partes propias** que trae (las `Parts` de
      `utils/songVoicing.ts`: «🎹 Piano · DO», «🎺 Trompeta · Si♭»), cruzada
      con quién sigue con ese instrumento (`byInstrument`). Si una parte
      suena en otro tono que «todos» (`mismatch`), el ⚠. Sirve para que el
      maestro sepa a quién avisar antes de arrancar. Solo lectura, sin
      botones nuevos. Cuando existan las partituras (paso 4) la misma fila
      dirá también «🎻 Violín: intro». **Hecho (4/12)**:
      `utils/liveConsoleParts.ts`, «En esta canción» en la consola.

### 3. «Estamos aquí» tocando la sección en la hoja

Propuesta (sin chocar con los apuntes, que van con **toque largo**):

- [x] Solo quien **dirige** y solo **en directo**: **doble toque** en una
      sección de su hoja = «estamos aquí». Un toque sigue siendo lo de
      siempre (mostrar/ocultar controles); toque largo, apunte.
- [x] En **todos** (y en el del maestro, como confirmación de que ha
      salido) la sección **parpadea dos veces** y se queda con una barra
      fina de color a la izquierda; si no está a la vista, la hoja se
      desplaza sola hasta ella. Doble toque en la misma sección la quita.
- [x] También con el pedal (siguiente/anterior sección) y lo de hoy en
      «Avisos → Ahora hacemos…» se queda (`04` §10.1). **Hecho (4/12)** el
      gesto y el parpadeo (`hooks/useLiveCueTap.ts`); el resalte se queda
      como recuadro (no barra). Pedal (4/12): Ajustes → Pedal → «Si diriges,
      pasa de sección» (apagado de serie); en la última sección vuelve a
      pasar página. Falta probarlo con un pedal real y con la hoja en
      páginas (el resalte lleva la sección a la vista con `scrollIntoView`).

### 4. Partituras por instrumento (riffs, intros, puentes… o la parte entera)

**Lo que ya hay**: la app pinta en la hoja los bloques
`{start_of_abc: Violín}` … `{end_of_abc}` del `.cho` con abcjs, sin red y
siguiendo el transporte (Fase 5, 22/11). **Por qué no se ve nada**: nadie
puede escribirlos (el admin no tiene nada de ABC) y el generador no deja
pasar el bloque hasta que MCM App también lo pinte (DIV-011). Formato: **ABC**
(el «ChordPro de las partituras»; `05` §5).

- [ ] **4a. Que se vea en MCM App.** Prompt dado al usuario (4/12) para
      portar la hoja con ABC (DIV-011). Mientras tanto **no bloquea**: con
      `APP_ABC = False` las partituras viajan en `contentMarkup`, que solo
      lee MCM Cantoral (como la 2ª voz). Cuando MCM App las pinte: `APP_ABC
  = True` en `mcmapp-cantoral/scripts/chordpro.py` y regenerar
      `mcm-sheet.js` del admin. Ojo hasta entonces: una edición hecha desde
      MCM App borra las partituras de esa canción.
- [x] **4b. Admin del cantoral** (4/12, mcmespana/mcmapp-cantoral#39):
      pestaña **🎼 Partitura** en el editor (instrumento, dónde va, ABC con
      vista previa y mini tutorial plegado); guarda
      `{start_of_abc: Violín · Intro}` en su sitio. El generador la manda en
      `contentMarkup`.
- [x] **4c. En la app** (4/12): cada uno ve **desplegada la de su
      instrumento** y las demás plegadas («🎻 Violín · Intro ▸», un toque
      las abre); tocar el pentagrama → **en grande** con transportar ±. La
      etiqueta cuenta como marca («Violín · Intro» = 🎻 empieza) y la consola
      dice «partitura». `utils/abcParts.ts`,
      `components/song-sheet/AbcViewer.tsx`.
- [x] **4c+. Lo que falta de 4c**: ~~▶ escucharlo~~ (hecho 4/12: ▶
      Escuchar y «Despacio» en la partitura en grande, WebAudio sin
      soundfont; ojo: en iPhone con el interruptor de silencio puesto no
      suena) y ~~la pantalla completa~~ (hecho 4/12). ~~Nombres de acordes en
      notación ES~~ (hecho 4/12). ~~El ABC en el PDF~~ (hecho 4/12; con sus
      acordes en ES). **Cerrado** salvo probar en
      iPhone/Android que ▶ suena y que el PDF sale con el pentagrama.
- [ ] **4d. Escribir sin saber ABC**: ~~teclado de piano → ABC en el
      admin~~ (hecho 4/12, mcmespana/mcmapp-cantoral#39: duración + teclas,
      con armadura y alteraciones del compás). **Tararear/tocar → ABC**: el
      motor está (4/12, `utils/abcFromPitch.ts`: lecturas del afinador →
      notas → cuadradas al tempo → ABC con armadura, barras y ligaduras;
      abcjs lo lee sin avisos). ~~En la app~~ (hecho 4/12, decidido: en el
      **editor de canciones**): ayudante «🎼 Partitura» con teclado de piano y
      «🎤 Grabar»; mete el bloque `{start_of_abc: Trompeta · Intro}` en el
      `.cho`, así lo ven todos, **al momento** (4/12: la app escucha
      `songs/updatedAt` y en un directo el líder lo reenvía). Falta probarlo
      en el móvil (micrófono).
- [ ] **4e. (Fase 2) PDF entero**: una parte en PDF por instrumento,
      enlazada (Drive o almacén propio) desde la canción. Solo si hace falta
      tras 4a-4c.
- [ ] **4f. (Después) IA**: escuchar el violín y sacar el ABC (Basic Pitch o
      un modelo vía el NAS; la app no lleva claves). Siempre se enseña
      pintado para confirmar (`05` 5.9).

### 5. Que un maestro suba su cantoral más nuevo al equipo base

- [ ] **Hablarlo antes de empezar** (el usuario lo quiere «en breve»). Hoy
      el base reparte el suyo por la wifi.

## Ideas anotadas el 4/12 (repasar con el usuario antes de empezar)

- [x] **Material y montaje** (equipo técnico): **hecho el 5/12** —
      Ajustes → «Equipo técnico», contraseña «cocos», nodo `montajes`,
      informes PDF. Cómo quedó: `10-material-y-montaje.md` §0.
- [ ] **Fotos del material o de cómo se conecta algo** en el área técnica
      (usuario, 5/12: «algo muy interesante. Hacer»). Necesita dónde
      guardarlas (Storage) y su regla en `mcmapp`.
- [x] **Editar un acorde rápido en el ensayo** desde la hoja (el editor
      entero ya existe para admins) y **reportar un fallo desde la línea**.
      `11` §1 (hecho el 5/12: el atajo al editor y el aviso con la línea
      puesta; queda la edición sin salir de la hoja, si hiciera falta).
- [ ] **Tiempos de las canciones**: estimación por longitud y ritmo;
      guardar lo que dura cada una en el directo (hoy solo sale en el
      resumen) y sacar medias. `11` §2.
- [ ] **Escaleta**: los dos himnos en color con «aquí va la presentación» y
      huecos («Presentación», «Habla X») entre canciones. `11` §3.
- [ ] **Estadísticas** de Villancicos (app y panel): qué se cantó, cuántas
      veces, medias, lo que no se cantó; a mediodía, ajustar la tarde con
      los datos de la mañana. `11` §4-§5.

## Aparcado (no empezar sin hablarlo)

- [ ] **«Pantalla completa (atril)» frente a «Solo la letra»** — idea del
      usuario (4/12), sencilla: al **unirse a un directo**, si no ha dicho
      qué toca, se le pregunta; si **canta** → letra en grande y **acordes
      ocultos por defecto** (los puede enseñar). Quien toca ve lo suyo (p.
      ej. el violín, su partitura) sin más lío. De paso, ¿se funden las dos
      vistas en una?
- [ ] **QR con `ip:puerto`** para entrar por la wifi cuando Bonjour falla
      (`04` §5.1). No corre prisa.
- [ ] Pasar las **skills de diseño** externas que ya se usaron en otros
      repositorios (las del autor de skills de diseño) por el Atril, la
      consola del directo y el Inicio. En esta sesión no había ninguna para
      React Native: el Atril del 4/12 se hizo a mano con `design.md`.

## Diseño (siguiente pasada)

- [x] ~~¿Guardar en el repertorio el orden cambiado en marcha?~~ Decidido
      (4/12): **«Guardar como repertorio nuevo»** (una copia; el original no
      cambia). Las marcas de empieza / solo sí van al repertorio de origen.
- [x] ~~«Veníamos de la N» en el protocolo del directo~~: el usuario no lo
      necesita (4/12). Quien sigue ya ve la lista entera.
- [x] ~~Marcas de empieza / solo por canción~~ (4/12): salen de la canción
      (`{arr:}`, comentarios y apuntes), no del repertorio.
- [x] ~~Instrumentos de los `{c: Intro …}` que no reconocía
      `utils/songLeads.ts`~~ (4/12, repasados los 939 `.cho` de
      `mcmapp-cantoral`): «GUIT», «trompetero», «violón», emojis 🎺🎻🎹🎸🥁🎷 y
      «Final» como cierre.
- [ ] Probar el Atril en el **simulador de iPad** (11″ y Pro 13″, horizontal
      y vertical, Split View) y con un directo real dirigiendo: la consola
      solo se ha visto en código y tests, no en pantalla.

- [ ] Tono por instrumento: probar en un ensayo real que quien sigue en
      piano/violín ve el tono real y que «¿Para quién?» se entiende a la
      primera. (Lo del maestro viendo las partes: cola, paso 2.)
- [x] ~~Páginas en iPad: volver a la primera sin deslizar~~ (4/12): en la
      última, tocar la insignia «6 / 6» vuelve a la 1.

- [ ] **Build nativa para girar el iPhone** (hecho en código el 09/12/2026:
      `expo-screen-orientation`, `orientation: default`, `utils/orientation.ts`):
      sacar build de preview y probar en un iPhone de verdad que gira en la
      canción, su pantalla completa y el mando, y que todo lo demás sigue en
      vertical (también al volver atrás estando girado).
- [ ] Probar el modo mando con dos aparatos de verdad (iPad con la letra
      siguiendo + iPhone dirigiendo) en un ensayo.

## Fuera del código (usuario)

- [x] `eas init` del proyecto EAS **nuevo** (24/11): `mcmespana/mcmcantoral`,
      id en `app.json` (`extra.eas.projectId`).
- [ ] Secreto `EXPO_TOKEN` en GitHub (expo.dev → Access tokens). Sin él no
      hay OTA, web ni builds desde el CI.
- [ ] Las `EXPO_PUBLIC_FIREBASE_*` en EAS (`npx eas-cli env:push
  --environment production --environment preview --environment
  development`, desde `.env.local`) para las builds en la nube, y en los
      secretos de GitHub para las OTA y la web.
- [x] App en App Store Connect (`com.familiaconsolacion.mcmcantoral`), Apple ID
      `6838954378` en `eas.json` y `utils/storeLinks.ts` (25/11).
- [ ] App en Play Console (`com.mcmespana.mcmcantoral`) y la huella SHA-256 de
      firma en `public/.well-known/assetlinks.json`.
- [ ] Spike de wifi local en dos móviles reales (`01` §2.10).
- [x] Icono definitivo (D-06): C «Seis cuerdas» en Ámbar 1, en la build
      nativa del 04/12 (`docs/icono/README.md`).
- [ ] Izan como colaborador del repo.
- [ ] Probar un **pedal real** en iPad y en Android (`04` §8.6) y los
      botones de volumen como pedal (iOS: norma 2.5.9; si Apple se queja,
      `cantoralConfig.volumeButtons.ios = false`). iPad 7 + iRig BlueTurn
      (19/12): se quedaba mudo tras la primera pulsación; arreglado por OTA
      (`utils/pedalHub.ts`), **falta confirmarlo** en el iPad y probar Android.
- [ ] **Ensayo con el router del evento** y 10+ móviles (`04` §5.3): una sola
      red, sin aislamiento de clientes, mDNS permitido. Probar también el
      relevo (apagar el equipo base a mitad) y «Los dos» sin internet.
- [ ] Crear en `songs/cantoralConfig` el evento con su `liveKey` y
      `liveTransport`, y los bloques en `songs/packs` (repo del cantoral).

- [ ] **Admin por código** (`functions/README.md`): activar el inicio de
      sesión **anónimo** en Firebase Auth y desplegar `functions:cantoral`
      (con Cloud Scheduler para `expireCantoralAdmins`). La huella de `coco`
      ya está en la base de datos y las reglas, en la rama de `mcmapp`
      (`claude/serene-lovelace-shwwc7`, sin desplegar). Luego, probar el
      editor contra el NAS con un admin anónimo (`06` 6.4).
- [ ] **MCM Panel**: pantalla para la contraseña de edición del Cantoral con
      fecha de caducidad (`adminCodes` + `adminCodeHashes`; el prompt está
      en `functions/README.md` → «Prompt para MCM Panel»).

## Directo: lo que falta en el código

> «Estamos aquí», la pantalla del permiso de red local y subir el cantoral
> al equipo base están en la **cola** (pasos 1, 3 y 5); el QR, aparcado.

- [ ] El «Probar la conexión del coro» del onboarding de Navidad (`04` §5.4).
      Android 17: `ACCESS_LOCAL_NETWORK` en tiempo de ejecución cuando el
      targetSdk llegue a 37.
- [ ] Revisar en dispositivo lo que solo está comprobado por tipos en
      `services/live/local/native.ts` (puerto tras `listen`, `setEncoding`).

## Apuntes y partituras: lo que falta (`05`)

> Escuchar el ABC, teclado/tararear → ABC, el bloque del admin, `APP_ABC`,
> notación ES y el ABC en el PDF están en la **cola, paso 4**.

- [ ] Exportar los apuntes también en el `.mcm` (hoy viajan al subir el
      repertorio a la nube o al coro; `SelectedSongsScreen` está por encima
      del límite de líneas y hay que partirla antes de tocarla).

## Rama sin fusionar que merece la pena retomar (revisión del 9/12/2026)

- [x] **`eas-build.yml` y Android** (10/12): ya en `main` (81ddb38). Android se construye sin `--auto-submit` salvo que la variable del repo `EAS_ANDROID_SUBMIT` valga `true`; para activarlo hace falta la Google Service Account Key en EAS y la primera versión subida a mano en Play Console. Revisado: `--platform all` separa iOS y Android; el YAML es válido.
