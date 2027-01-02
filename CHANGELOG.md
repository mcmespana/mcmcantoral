# Changelog — MCM Cantoral

> Registro de cambios importantes (funcionalidad, datos, navegación,
> dependencias). Entrada nueva arriba, con fecha Y hora de España. La
> historia anterior al fork está en el repo de MCM App.

## 2027-01-02 12:50 — «Canciones para esta semana»: repaso de diseño

- **Más canciones a la vista**: la cabecera ocupa menos y cada casilla también. A la izquierda solo hay casillas de marcar.
- **El ámbar, solo para lo importante.** «Cambiar» y «Elegir» van en tinta: eran hasta once en amarillo por pantalla.
- **Los nombres de las canciones se leen enteros**, también en móviles estrechos y con la letra grande. Una sugerida de otra categoría dice de cuál es.
- **Nada salta al tocar**: marcar una canción ya no le cambia el ancho al título, las lecturas guardan su sitio mientras llegan y «Rellenar» se queda donde está (al quitarse, «Crear la playlist» caía debajo del dedo).
- **«Rellenar» marca las casillas una detrás de otra**, en un cuarto de segundo. Con «Reducir movimiento», a la vez.
- Arreglado: la ✕ de borrar la búsqueda se salía de la pantalla en móviles de 320 (web), y «Crear la playlist» salía cortado en cuanto había algo elegido.
- En todas las barras de abajo, el botón principal que aún no se puede usar va en gris, no en ámbar desvaído.
- Solo JS.

## 2027-01-02 00:52 — «Canciones para esta semana» sugiere mejor y lo explica en dos palabras

- **Sugiere por el tema del domingo**, no por palabras sueltas en común. Con los pescadores del lago sale «Pescador de Hombres»; con el Bautismo del Señor, las del agua y el Espíritu. Antes salían motivos como «dije, nadie».
- **Si la canción es el salmo o el pasaje que se lee ese día, va la primera.**
- **Las cuatro etiquetadas como «Tiempo Ordinario» ya no salen todos los domingos** por delante de las demás.
- **El motivo, una o dos palabras** («Luz», «Adviento»), y nada cuando no dice nada.
- Las «Lecturas del domingo» de las playlists proponen con las mismas reglas: dos canciones por cada parte de la misa.
- Solo JS.

## 2027-01-02 00:36 — «Canciones para esta semana»: la misa por casillas

- Se llama así lo que era «Cantos para el domingo», y explica que las sugerencias parten del Evangelio y las demás lecturas.
- **Una casilla por categoría del cantoral**: las once de una Eucaristía, con su nombre y en orden. Empiezan vacías y se marca lo que se va a
  cantar. «Rellenar» pone las de casi siempre; el Gloria y el Salmo, a mano. En Adviento y Cuaresma no se sugiere el Gloria.
- **Elegir otra abre el cantoral** (pantalla nueva `/cancionero/elegir`) por la categoría de la casilla: se ven todas sus canciones, se pasa a
  cualquier otra categoría y se busca en todas. Dice por qué pega cada una y cuánto la ha cantado el coro, que no cuenta para sugerir.
- **Tocar una canción siempre la abre**, y desde dentro también se puede elegir.
- **Lecturas cómodas de leer**: una cada vez, con letra grande y párrafos; en el iPad, al lado de las casillas. También en las playlists.
- Arreglado: el historial del coro no aparecía al bajarse, tampoco en las playlists (`useChoirHistory`).

## 2027-01-01 23:58 — «Letra y vista», simplificada

- **De entrada, solo lo que se toca cantando**: el tamaño (tocar el porcentaje vuelve al 100%), los acordes, la pantalla (Sistema, Escenario, Sol) y, en el iPad, las columnas. Fuente, estribillo, números, aire y mapa
  siguen estando, plegados en «Más ajustes», con un «Dejarlo como venía» que los devuelve a lo de serie.
- **Los acordes se quitan y se ponen también aquí**, además de en «⋯», donde casi nadie los encontraba.
- **Otro aspecto**: tamaño y acordes en un solo bloque, como los ajustes de lectura del iPhone, y la pantalla se elige viendo sus colores.
- La hoja ocupa bastante menos, así que la canción de detrás se ve cambiar.
- **Es el mismo fichero en MCM App y aquí** (`components/SongFontBottomSheet.tsx`, zona espejo): lo que solo tiene una app le llega por props.
- Solo JS.

## 2027-01-01 23:50 — Las canciones de «Cantos para el domingo» se abren con su letra

Al abrir una canción desde «Cantos para el domingo», la letra no llegaba y la pantalla se quedaba en «Cargando…». Ahora la canción viaja
entera, como desde cualquier lista, y un test lo vigila.

## 2027-01-01 23:47 — El tono y la cejilla ya no se quedan cambiando solos

- **Toques rápidos en − / +** (tono, cejilla y tamaño de letra): podía quedarse un temporizador suelto y el valor cambiaba sin parar, hasta
  recorrer los 12 tonos. Ahora cada toque para el anterior (`HoldStepButton`, test `holdStepButton.test.tsx`).
- **Mantener pulsada la cejilla** avanza traste a traste (antes solo movía uno) y se para en el 11, el mismo tope que el editor.

## 2027-01-01 18:20 — Última puesta al día antes de la build 1.2

- **Wifi del coro**: `react-native-tcp-socket` 6.4.7. Arregla que la app pudiera cerrarse en el iPhone de quien dirige si un móvil se
  desconectaba justo al entrar, y escribir a un móvil que ya se había ido en Android. Lleva código nativo.
- `@lodev09/react-native-true-sheet` 4.2.3 (nativo), `chordsheetjs` 18.0.1 y los avisos de seguridad de `ws` y `js-yaml`. Expo 58.1.5 y el
  resto de lo nativo ya estaban en la última que encaja con el SDK 58.
- **Android se lanza sin `--auto-submit`**: las dos builds del 31/12 fallaron por eso (falta la clave de Google en EAS). Ver el README.

## 2026-12-28 22:50 — Repaso antes de la build 1.2

- **Los cambios de canciones guardados sin red salen solos.** La app decía «se enviará solo en cuanto vuelva», pero solo lo intentaba con el
  editor de canciones abierto. Ahora lo hace al abrir la app, al volver a ella y al recuperar la conexión (`flushOutboxWhenOnline`).
- **Dependencias al día** para una build que dura meses: Expo 58.1.5 y lo que pide (Router 58.1, Worklets 0.13.3), Firebase 13.5,
  Audio API 1.0.3 y los avisos de seguridad que se arreglan sin saltos. `expo-doctor`: 20 de 20. Lleva código nativo.
- iPhone: la hora y la batería salen claras desde la pantalla de carga, que es negra (`UIStatusBarStyle`).
- **Los fallos de la app recién instalada llegan legibles a Sentry**: la build sube ya sus source maps (`eas.json`; estaba apagado desde noviembre).

## 2026-12-27 05:10 — Expo Observe: cuánto tarda la app en los móviles

- Nueva dependencia `expo-observe`: tiempos de arranque y de cada pantalla, descarga de las OTA y crashes nativos, en la pestaña Observe de expo.dev (`utils/observe.ts`, `docs/desarrollo/OBSERVE.md`).
- No manda ningún param de ruta (claves de directo, códigos), y los errores de JS siguen yendo solo a Sentry.
- EAS CLI 28.5 en los workflows (lo pide la subida de símbolos de `eas.json`). Lleva código nativo: sale con la build 1.2.

## 2026-12-27 00:50 — 1.2: avisos, sugerencias y modo Navidad, por la web del editor

- **Avisar de un fallo y sugerir una canción** entran directamente en el Buzón del editor (`services/songReports.ts`), con copia en Firebase.
  Si la web no contesta, van a Firebase con la misma clave: aunque llegue por los dos caminos, es un solo aviso.
- El aviso que da la app sola cuando una canción no se puede leer sale una vez por canción mientras esté abierta, no cada vez que se entra.
- **El modo Navidad, el evento de Inicio y la revisión de las tiendas se cambian en el editor** (Ajustes → App MCM Cantoral), no en MCM Panel.
  Llegan con el índice del catálogo; se sigue mirando también Firebase y vale lo más nuevo.
- Solo JS, pero sale con la 1.2.

## 2026-12-27 00:20 — Buscar canciones por la letra

- **El buscador encuentra también por un trozo de la letra**, sin tildes ni signos y aunque salte de línea. Las que se llaman así salen primero;
  las demás, debajo, en «En la letra», con la línea donde está (`utils/lyricSearch.ts`). El botón «Buscar canción o letra» ya lo prometía.
- Busca en el cantoral guardado en el móvil, que ya trae la letra: funciona sin red y no pregunta a la base de datos.
- Solo JS; sale con la 1.2.

## 2026-12-27 00:10 — Tomar el mando desde MCM App y porcentaje del montaje

- **Directo**: si otra persona toma el mando desde MCM App en la misma clave, quien dirigía desde el Cantoral se entera: sale un aviso,
  pasa a seguirla y le queda el resumen de lo cantado. Antes los dos escribían a la vez y, al salir, cerraba el directo de la otra persona.
  Vale también para quien entró con el código para dirigir y si la app estaba cerrada. Si iba además por la wifi del coro, ese camino termina.
- **Montaje**: el porcentaje y el «3/5» de cada sitio solo cuentan lo cogido entero; lo que va a medias («3 de 4») ya no suma.
- Solo JS.

## 2026-12-26 20:25 — 1.2: coros y playlists, por la web del editor

- **Los coros y las playlists compartidas se leen y se guardan en la web del editor** (`utils/webChoirs.ts`), que las deja también en Firebase
  al momento, y al revés: quien tenga una versión anterior ve lo mismo y puede seguir cambiándolas. Si la web no contesta en 7 segundos se
  hace como siempre contra Firebase, y ella lo recoge después.
- Subir una playlist a un coro es **una sola llamada** (la lista, su sitio en el coro y lo cantado): ya no puede quedarse a medias.
- Las playlists de un coro ya no caducan a los seis meses.
- Sin conexión se dice al momento, en vez de dejar la subida en la cola de Firebase, que podía llegar tarde y pisar algo más nuevo.
- El directo y los repertorios del evento siguen en Firebase, que avisa al instante. Solo JS, pero sale con la 1.2.

## 2026-12-26 04:30 — 1.2: el cantoral, directo de la web del editor

- **Las canciones, las etiquetas y los bloques se leen de la web del editor** (base de datos), no de Firebase: lo publicado llega al momento a las apps abiertas:
  la web apunta la última versión en `songs/version` (Firebase) y la app lo escucha; no pregunta cada rato. Se baja **solo la categoría que cambia** (`utils/webCatalog.ts`, `services/catalog/`). Si la web no
  contesta, Firebase como hasta ahora; la configuración (Navidad, evento) sigue allí. Las versiones anteriores no notan nada.
- **El editor guarda en la web, no en el NAS** (`services/songEditorService.ts`). Ya no se lee `songs/editor/url`.
- **Una canción que cambia de número o de categoría ya no desaparece** de las playlists, los apuntes, el historial del coro ni los enlaces:
  se busca por su nombre sin el número y la lista se pone al día sola (`utils/songRef.ts`). Con dos del mismo nombre no se adivina.
- **Deslizar hacia abajo** para actualizar, también dentro de cada categoría (`hooks/usePullToRefresh.tsx`).
- La semilla se saca también de la web (`scripts/snapshot-cantoral.mjs`).
- La web del editor es ahora `cantoraladmin.movimientoconsolacion.com` (`utils/webEditor.ts`). La de antes sigue funcionando.
- Si el control antirrobots de Vercel corta un guardado, el cambio se queda en la cola del móvil y se envía después; antes se descartaba.
- **De dónde salen las canciones**, en Ajustes → Canal alpha: «canciones de Neon, versión N» o «Neon no contesta».
- Versión y `runtimeVersion` 1.2.0: va en build nativa.

## 2026-12-25 22:25 — Ordenar canciones no pierde lo movido

- Volver a tocar la categoría ya elegida deshacía, sin avisar, lo movido sin guardar (`screens/SongReorderScreen.tsx`). También en MCM App.
- Solo JS.

## 2026-12-25 22:07 — Limpieza: fuera lo que ya nadie usaba

- **`hooks/useFirebaseData.ts` borrado**: ninguna pantalla lo usaba desde que las canciones salen del catálogo (`services/catalog/`).
  Los reintentos de las escrituras, lo único vivo, están en `utils/withRetry.ts`.
- Fuera unas 25 funciones sin ningún uso (o que solo usaba su propio test), entre ellas renombrar y borrar coros, y estilos huérfanos.
  En la zona espejo (`arrangements`, `chordNotation`, `songEditor`, `songTags`) se quita lo mismo en MCM App.
- La app se comporta igual. Solo JS.

## 2026-12-25 22:05 — Rendimiento: arranque, listas, directo y datos

- **Arranque**: cada módulo se ejecuta la primera vez que se usa, no al abrir la app (`inlineRequires`, `metro.config.js`). Lo que tiene que
  correr al arrancar va en `utils/arranque.ts`; lo vigila `__tests__/arranqueImports.test.ts`. En web (móvil simulado), de 3,4 a 3,2 s.
- **Web**: los bundles con hash ya guardados no se vuelven a pedir en cada visita (`public/sw.js`).
- **Directo**: cada móvil que sigue late cada 30 s, y cada latido repintaba el directo entero en todos. Ahora los latidos se aplican como
  mucho cada 15 s y lo demás (canción, avisos, quién entra) al momento (`utils/liveSessionDiff.ts`).
- **Lista de canciones**: «mi coro» se lee del móvil una vez para toda la app, no una por canción (en web, de 39 lecturas al abrir la lista a 1).
- **Catálogo**: si la descarga no llega a tiempo ya no se pide otra encima (hasta 4 × 460 KB con mala cobertura): tiene 2 minutos y un
  intento. Un cantoral publicado roto no se vuelve a bajar hasta que haya otro, salvo tirando para actualizar (`services/catalog/store.ts`).
- Solo JS.

## 2026-12-25 21:50 — Caza de bugs (5): apuntes en directo, wifi del coro y metrónomo

- **Quitar una canción de la lista en pleno directo borraba para siempre sus apuntes**, también a quien dirige. Ahora solo se borran al
  borrarlos o al pasarlos a «Solo yo» (`hooks/useLiveApuntesSync.ts`). Un aparato sin actualizar que dirija los sigue borrando.
- **Al abrir un directo, los apuntes viejos de quien dirige pisaban los más nuevos de la nube**: se espera a leerla antes de escribir.
- **Apuntar mientras se leía el disco**, o si la lectura fallaba, borraba los apuntes anteriores de esa canción (`services/apuntes/store.ts`).
- **Wifi del coro**: una tilde o una eñe partida entre dos lecturas llegaba rota y el cantoral no se actualizaba (`Utf8Decoder`,
  `services/live/local/framing.ts`); una orden atrasada ya no corta la descarga del cantoral.
- «Tu coro está en directo» ya no se queda puesto al terminar, y el metrónomo no arranca solo después de pararlo o de salir.
- **Mapeo**: guardar la ficha de un canal ya no deshace lo que otra persona cambió con la ficha abierta, y cerrar el lápiz guarda el nombre de
  la tabla.
- Solo JS.

## 2026-12-25 21:20 — Caza de bugs (4): cambios de canciones sin red y tonos raros

- **Los cambios de canciones sin enviar se perdían** con la sesión caducada y sin red, o al guardar dos a la vez: la cola solo descarta lo que el
  cantoral rechaza de verdad (`services/songEditorService.ts`).
- **«Quitar de la nube» podía borrar la playlist de otro coro** si el código había caducado y se había vuelto a dar (`codeReused`,
  `services/repertorios/share.ts`).
- **Cambiar el tono con un corchete raro** (`[la-]`, `[vamos]`) daba la pantalla de error: ahora se deja como está y se transporta el resto. `[C-D]`
  mueve todos sus acordes, no solo el primero (`utils/transposeSong.ts`; lo usan la hoja, el PDF y «Dejar este tono en el cantoral»).
- **El editor repetía la cabecera** (dos `{key:}`) si había una línea en blanco o un comentario por medio, y guardaba «Fadd9» como «Fdd9».
- «CM7» ya no se lee como Do menor. Partituras: `transposeAbc` conserva el modo (`K:Ddor`) y no toca `[V:…]` ni comentarios, y el aviso de tono
  acierta con cejilla 5.
- Solo JS.

## 2026-12-25 17:45 — Acordes de paso, `[(Em)]`

- Un acorde entre paréntesis es un acorde de paso (la forma de ChordPro): en Do Re Mi se lee «(mim)» y «(FA)», cuando antes salía «(em)» y «(F)»
  (`passingChord` y `convertChord`, `utils/chordNotation.ts`). El editor ya no lo marca como error, traduce «(lam)» y la revisión del tono de
  las partituras lo cuenta. Transportar ya iba bien; ahora hay un test que lo vigila.
- Solo JS.

## 2026-12-25 17:10 — Caza de bugs (3): material y montaje sin red

- **Al volver la red, lo marcado sin cobertura pisaba lo que otra persona había marcado después** (montajes, mapeos e inventario): la cola se
  mandaba con la copia de antes del corte. Ahora se pide antes la del servidor (hasta 10 s). Tampoco se borra ya el % de la lista ni sale sin
  marcar lo mandado al abrirlo otra vez sin red (`services/{montaje,mapeo,inventario}/store.ts`).
- **Si otra persona borra el montaje o el mapeo que tienes abierto**, se dice, en vez de quedarse en blanco.
- **Una nota en algo sin recoger** ya no cuenta como recogido, y con cosas cogidas en parte pone «1 a medias» y no «Todo cogido».
- **Reimportar un mapeo con dos canales del mismo nombre**: cada uno conserva su estado.
- **«Avisar de un error» y «Sugerir canción» sin red** lo dicen al momento en vez de quedarse en «Enviando…» (`services/firebaseWrites.ts`).
- «Guardar como playlist nueva» de madrugada ya no lleva la fecha de ayer.
- Solo JS.

## 2026-12-25 16:10 — Caza de bugs (2): la misma canción dos veces, y los apuntes

- **Una canción que abre y cierra un bloque** ya es dos en todas partes (`turnOf` e `indexOfTurn`, `utils/atrilList.ts`): el Atril enseñaba y
  cambiaba el tono de la otra, tocar la que cierra abría la primera, saltar de una a otra dejaba la letra en blanco, quitar o mover una se
  llevaba la otra de la lista guardada, y el coro veía el sitio y el tono de la primera.
- **Apuntes**: cerrar la app a media escritura o tener otra pestaña abierta ya no los borra (`services/apuntes/store.ts`). Lo que se escribe
  siguiendo un directo se queda en su canción aunque quien dirige pase a otra. Cambiar el texto de uno perdido no lo cuelga de otra línea, y el
  segundo en la misma línea no sale con el texto del primero.
- **«Empezar» con la primera canción fuera de este cantoral** daba error: empieza por la primera que sí está.
- **«Avisar de un error» en una canción con puntos en el título** no se mandaba (`components/ReportBugsModal.tsx`).
- **Terminar un directo abierto por un enlace** dejaba puesto «tu coro está en directo» (`services/choirDirectoryService.ts`).
- Solo JS.

## 2026-12-25 15:49 — Accesibilidad: contraste, zonas de toque y letra grande

- «Añadir» y «Quitar» al deslizar una canción se leen: con los verdes y rojos
  de iOS, el blanco se quedaba en 2,2:1 y 3,4:1; ahora pasan de 4,5:1
  (`__tests__/swipeContrast.test.ts`). El ✓ de «ya está» también se ve en
  claro.
- **Afinador**: sin permiso de micrófono sale solo la tarjeta, sin el icono de
  fondo asomando por detrás.
- Mapeo: los botones pequeños llegan a 44 pt de toque. Con la letra del
  sistema grande, «Conectados» y «Por probar» ya no se parten ni se cortan.

## 2026-12-25 15:46 — Área técnica: dar de alta y revisar, con menos toques

- **Alta**: al elegir el tipo, categorías y tipos se pliegan en una fila
  («XLR · Cambiar»), y largo y cantidad quedan a la vista. Al añadir sale un
  aviso con «Deshacer» (antes no se veía que hubiera pasado nada). Sin decir
  qué es, no deja añadir. El nombre va detrás de la cantidad.
- **Revisar, elegir sitio**: cada lugar y cada caja dicen cuántas cosas tienen
  y cuándo se revisaron por última vez.
- **Revisar un sitio**: «Está todo» / «Lo demás está» marca de golpe lo que
  queda (con «Deshacer»); un filtro deja solo lo que falta por marcar; con
  todo marcado, el botón principal pasa a ser «Cerrar».

## 2026-12-25 15:01 — Editar una canción en la web

- **«Editar en la web»** en el menú de la canción, debajo de «Editar canción»
  (administradores): abre esa canción en el editor web del cantoral. En el
  móvil y el iPad, en el navegador del sistema dentro de la app, no en un
  `WebView`, porque Google no deja iniciar sesión ahí; en web, en otra
  pestaña. El editor de la app no cambia (`utils/webEditor.ts`).
- Solo JS.

## 2026-12-25 11:12 — Directo: si se cae la red, se dice

- Al perder internet en un directo **no avisaba nadie**: la sesión sigue en
  memoria y la app creía tener nube. Ahora lo dice el propio cliente de
  Firebase (`hooks/useCloudUp.ts`, `.info/connected`), tras unos segundos para
  no asustar con un corte de un momento. Quien sigue lee «Sin conexión ·
  Sigues donde ibas»; quien dirige, «Tus cambios no llegan».
- **«Libre» y «Sin red» también en «Solo la letra»** y en el iPad de quien
  dirige: una pestaña en el borde, sin mover la letra. Tocar «Libre» vuelve al
  directo.
- **Consola del maestro**: arriba, el código entero (salía «Diriges · cód…»),
  cuántos te siguen y la siguiente canción.
- **Equipo base**: el título ya no se parte a media palabra.

## 2026-12-25 11:16 — «Solo la letra» y «Pantalla completa», un solo modo

- «Pantalla completa» sale del «⋯»: **«Solo la letra»** se queda con lo suyo
  sin sacarte de la canción. La píldora se esconde sola y vuelve al tocar (a
  quien dirige un directo no se le esconde); lleva **▶ desplazar la letra
  sola**, con − y + para la velocidad mientras corre, y **páginas o scroll**. En iPad y
  escritorio, **canción entera o letra grande** (×1,6, para proyectar). El ▶ no sale si la canción cabe entera.
- **Web, para proyectar**: entrar en «Solo la letra» pone el navegador a
  pantalla completa y esconde el cursor; Esc sale de todo y la F alterna.
- El ajuste guardado «Pantalla completa en páginas» pasa a `readerPaging`. Los
  enlaces a `/cancionero/pantalla-completa` abren la canción en «Solo la
  letra».
- El desplazamiento automático corre dentro de la hoja en las tres
  plataformas (`utils/readerScript.ts`).

## 2026-12-25 11:12 — Caza de bugs (1): listas, wifi del coro y tonos raros

- **Abrir la app con un archivo `.mcm` borraba las listas del aparato**: la nueva se guardaba antes de haber leído el disco y el índice
  pisaba al que había (`services/repertorios/store.ts`). Test: `__tests__/repertoriosDisco.test.ts`.
- **Seguir (o dirigir) por la wifi del coro no conectaba**: al tocar un directo de «Cerca de ti» el camino seguía siendo solo la nube. Si quien
  servía se cae, ahora se busca y se sigue a quien toma el relevo, y no se dice «por la wifi» hasta que alguien contesta
  (`contexts/LiveContext.tsx`, `components/live/LocalLiveBridge.tsx`). Test de punta a punta: `__tests__/liveFlow.test.tsx`.
- **Una canción con un acorde en `{key:}`** («Aadd9») daba la hoja de error al cambiarle el tono (Sentry MCMAPP-4C). `parseChordPro` se queda
  con la nota («A»; sin nota, la canción va sin tono) y `transposeKey` ya sabe transportar «Aadd9». Test: `__tests__/songDocumentRareKey.test.ts`.
- **Reabrir la app dirigiendo podía borrar el repertorio de todos**: abrir una canción antes de que contestara la nube publicaba un directo
  nuevo y vacío. Ahora la canción espera (`LiveContext.publishSong`).
- **Cerrar la app a media escritura podía borrar todas las listas**: sin índice, se rehace con los ficheros del disco; una lista a medias se lee
  de su `.tmp`. En la web, **dos pestañas ya no se pisan las listas** (`CatalogFiles.list` y `watch`). Test: `repertoriosDisco`.
- **Una canción que suena dos veces en un bloque** guarda cada vez su tono, nota y título (`services/repertorios/model.ts`, `inTurn`), y «sin
  cejilla» (0) ya no se pierde al recibir una lista.
- **Catálogo**: tras un fallo de red se reintentan también bloques y configuración sin esperar 15 minutos, un cantoral rechazado no deja fuera lo
  demás y lo que llega por la wifi durante una descarga no se pierde (`services/catalog/store.ts`).
- **Enlace sin conexión**: con dos canciones con el mismo número en una categoría llegaba la otra (`utils/listShare.ts`).
- **Cantos del domingo**: al cambiar de fecha sin red no salen las lecturas del domingo anterior. **Modo Navidad**: entra y sale en su día con
  la app abierta.
- Solo JS.

## 2026-12-25 11:15 — iPad y escritorio: Inicio y las listas aprovechan el ancho

- **Inicio**: las categorías van en tarjetas bajas, con el icono al lado del
  nombre: en el iPad en vertical se ven casi todas sin desplazarse.
- **La tarjeta del evento** pone sus botones en una fila en pantalla ancha y,
  pasado el día (hasta las 6 de la mañana siguiente), «Unirme al directo»
  deja de ser el botón ámbar de Inicio.
- **Playlists, la playlist y el evento** se centran a un ancho que se lee, como
  el resto de listas; antes cada fila cruzaba el iPad entero.
- «24 canciones · 110 min» ya no sale cortado en las tarjetas de Inicio.
- En Android y web, la barra de abajo lleva un borde fino: encima de una lista
  no se distinguía de las tarjetas.

## 2026-12-25 02:20 — Canción nueva: la foto vuelve a llegar a la IA, y también un PDF

- **La foto no llegaba a salir del móvil**: desde Expo 58 el `fetch` de la app es el de Expo, que no admite la forma `{ uri, name, type }`
  de React Native. Lanzaba antes de enviar nada y se leía «El cantoral no contesta». Ahora se manda el archivo de `expo-file-system`
  (`services/songEditorService.ts`), y el motivo de verdad de un fallo queda en el registro. Guardarraíl: `__tests__/songEditorUpload.test.ts`.
- **«Elegir un PDF»** en «Canción nueva» (el servidor ya los leía; la app no dejaba elegirlos). Se espera a la IA hasta 8 minutos.
- Solo JS.

## 2026-12-24 17:55 — Web: las listas vuelven a hacer scroll con el dedo

- En el móvil, por web, las filas deslizables (`ReanimatedSwipeable`) quedaban con `touch-action: none` y la lista no se
  desplazaba (react-native-gesture-handler 3.3.0 pierde el `touchAction` de su detector). Parche
  `patches/react-native-gesture-handler+3.3.0.patch` y guardarraíl `__tests__/swipeableWebTouchAction.test.ts`, igual que en MCM App.

## 2026-12-23 02:40 — Playlists, repertorios y directo, rehechos

Tras el concierto del 22/12: se quitaban canciones y volvían, quien seguía veía
el nombre del archivo, y para hacer una playlist había que pelearse con dos
pantallas y un menú de 16 opciones. El análisis y las historias, en
`docs/planes/fork-cantoral/15-flujos-playlists-y-directo.md`.

- **Una sola pantalla** por playlist o repertorio: Añadir · Editar · Compartir
  arriba y Empezar · Dirigir · ⋯ abajo. Se edita ahí mismo. Fuera la pantalla
  de la selección, su menú y la hoja del coro.
- **Se guarda sola**, también lo que se cambia en la Lista del Atril y en
  directo, y llega a quien sigue. Lo que se quita se puede deshacer.
- **Tocar una lista mientras sube no la estropea**: vaciarla, quitarla del coro,
  deshacer o editarla a medio subir ya no pisa la del coro ni la del evento.
  Dirigiendo, una canción que ese aparato no tiene en su cantoral ya no
  desaparece del directo. «Guardar como nueva playlist» sigue con la copia.
- **Un repertorio del evento ya no se rellena solo** al volver a abrirlo: tu
  copia conserva lo tuyo y, si el publicado cambia, entra solo lo que cambió.
  «Volver al publicado» para soltarla y, quien administra, «Guardar para todos».
- **Compartir** una vez con el coro o poner en el evento: desde ahí, los cambios
  suben solos. Una línea dice si está al día, subiendo o sin conexión; si la ha
  cambiado otra persona, se pregunta.
- **Traer** (del coro, código, QR o archivo) entra siempre como otra playlist.
  El icono del coro de Inicio ya no importa la última sin preguntar.
- **Títulos** en vez de archivos en el directo y en todas las listas.
- **«Editar canción»** ya no desaparece: el permiso se recuerda en el aparato y,
  si ha caducado, el botón pide el código.
- **«¿Cantas o tocas?»** a quien sigue un directo y nunca lo ha elegido: un toque
  y se quitan los acordes.
- **Cantos del domingo**: van a la playlist desde la que se abren, o crean una
  nueva. Los enlaces y QR de siempre siguen valiendo.

## 2026-12-22 15:39 — Fuera el evento anotado en el código

- El «Conciertito Diputación» deja de estar en la app: los eventos son datos y
  el de ahora se pone en MCM Panel (`songs/cantoralConfig`). «Convertir en
  repertorio» publica en ese, como antes.

## 2026-12-22 12:00 — Playlist: subirla al coro y convertirla en repertorio, a la vista

Lo que pasó: con una playlist abierta no había forma de subirla (el «⋯» solo
tenía duplicar, renombrar y borrar) y el botón del coro, dentro de «Editar»,
destacaba **importar** la última: quien iba a subir su lista de 21 canciones
acababa con la de 16 del coro, que se llamaba igual.

- **En la playlist**, debajo del título, dice dónde está: «Subir al coro»
  (solo en este dispositivo), «Subir los cambios» o «Subida · código 1234».
  En el «⋯», «Playlists del coro» y «Enlace y QR».
- **Hoja del coro**: si aquí hay algo que el coro no tiene, lo destacado es
  subirlo; «Traer la última del coro» va debajo, con sus canciones y su fecha.
  Se propone el nombre de la playlist (antes, «Canciones» y el sábado) y, si
  en el coro hay una que se llama igual, ofrece **actualizarla**.
- **«Convertir en repertorio»** del evento en curso, para quien administra y
  en modo Navidad: sale a todos en Inicio y en el evento, con «Dirigir» del
  evento. Si se cambia la playlist, «Actualizar el repertorio»; desde el
  repertorio, «Quitar del evento». Va en `choirs/<coro>/repertorios` (mismo
  formato que `songs/packs`, sin tocar reglas): `services/eventPacks.ts`,
  `services/repertorios/publicar.ts`, `docs/planes/…/12` §8.

## 2026-12-20 14:00 — Sentry como en MCM App, y la hoja que no se abría al primer toque

Repaso de Sentry tras los Villancicos Solidarios (19/12: ningún crash del
Cantoral; los fallos graves de la semana, MCMAPP-40 y -45, ya estaban
arreglados y quedan resueltos en Sentry). Para que las dos apps sean
coherentes, el Cantoral usa ahora el mismo sistema que MCM App (copias de sus
ficheros y tests; `docs/desarrollo/SENTRY.md`):

- **Cada aviso, su issue**: los mensajes van sin pila y se agrupan por su
  texto sin ids (antes todos salían «warn» y mezclados).
- **Sin ruido del entorno**: la falta de red (también el plazo agotado del
  catálogo, `TimeoutError`) no llega a Sentry. La letra que iOS cierra y se
  recarga sola pasa a `logger.info`.
- **Source maps de cada OTA**: `getSentryExpoConfig` en `metro.config.js` y
  los workflows de OTA exportan, publican y suben el mapa de ese bundle (hace
  falta el secret `SENTRY_AUTH_TOKEN`; sin él la OTA sale igual, con aviso).
- **Hojas de abajo**: si iOS no puede presentarla al primer intento, se
  reintenta una vez; si tampoco, se da por cerrada y se puede volver a tocar
  (`components/sheet/presentWithRetry.ts`).
- Un tono ilegible («AADD9») se avisa una sola vez, diciendo cuál; la canción
  sin letra dice qué fichero es (`[cantoral] canción sin letra: …`, como en
  MCM App).

## 2026-12-20 12:30 — Directo: la Lista de quien sigue va con la de quien dirige

Lo que pasó en los Villancicos Solidarios (19/12): el repertorio del directo
se fijaba al **empezar** y solo cambiaba con lo que se editaba en la Lista
del Atril. Si quien dirige pasaba al bloque de la tarde, o volvía al de la
mañana tras añadirle canciones en su repertorio, los iPads seguían la canción
pero con la lista vieja («enganchados» en la de la mañana).

Ahora, cuando quien dirige se pone a tocar **otra lista** (un repertorio o
una playlist, no una categoría), esa pasa a ser la del directo y la ven todos
al momento: lo que suena, lo que viene y el orden en marcha (también MCM App,
por la playlist del coro). Una canción suelta no la cambia. Si dirigen dos y
uno cambia la lista, el otro no se la vuelve a pisar hasta que cambie la suya.

- `replacedRepertorio` (`services/live/convert.ts`) y `LiveContext.setRepertorio`.
- `useAtril`: manda al directo la lista de quien dirige cuando cambia.
- Tests en `__tests__/liveConvert.test.ts`.

## 2026-12-20 02:03 — Equipo técnico: «Aciertitos», lo que salió bien (y a lo grande)

Hermano contento de los fallitos: entrada «Aciertitos» al final de la portada
técnica, justo debajo de «Fallitos». Misma estructura (un año por pestaña,
apuntar uno por línea con las iniciales de quien lo apunta, corregir, pasarlo
al año siguiente o borrar), pero **sin «arreglado»** —un acierto se celebra— y
con la pantalla a propósito **cutre y sin sentido**, casi sin texto:

- Al entrar, una lluvia de bienvenida de emojis; por detrás flotan caritas,
  comida y bichos sin hacer nada de provecho.
- La **carita grande** de arriba cambia de cara y hace una gracia al azar
  (giro, salto, aplastarse, bamboleo, crecer, voltereta) a cada toque; al
  séptimo, fiesta gorda.
- Cada aciertito lleva una **pegatina** (un emoji que se sortea al apuntarlo y
  se queda) que se balancea sola y hace gracias al tocarla; las tarjetas van
  un poco torcidas y entran cada una a su manera.
- **Al apuntar uno, fiesta**: lluvia grande, estallido en estrella, un emoji
  gigante dando botes, un arcoíris que cruza la pantalla, temblor de pantalla
  y redoble de háptica (`h.party`).
- Con «reducir movimiento» queda solo el emoji del centro apareciendo y
  yéndose. Nodo `tecnica/aciertitos/<id>` (`services/aciertitos/`,
  `hooks/useAciertitos.ts`, `screens/AciertitosScreen.tsx`,
  `components/aciertitos/`, ruta `aciertitos`); copia en el móvil para verlo
  sin red. Mismo nodo padre que los fallitos: no hace falta tocar reglas.

## 2026-12-19 02:05 — Mapeo: cada canal con el dibujo de lo que es

- En el mapeo de direcciones, cada canal lleva un **icono de lo que es**, en
  el color de su tipo y con un cuadradito de fondo muy suave: micro, diadema,
  **guitarra, bajo, teclado, violín, viento, batería**, ambiente, ordenador,
  DCA, PA, monitores… Se ve en las tarjetas (grande, al lado del nombre), en
  las filas y en las tiras del iPad, y en la prueba de línea. Un inalámbrico
  lleva la antenita.
- Se detecta por el nombre (`iconoDe` en `services/mapeo/model.ts`; lo que
  no se reconoce se queda con el del tipo). «Unidireccional 10 (Piano)»
  sigue siendo una voz: la de quien toca. Guitarra, bajo, violín, trompeta y
  batería son dibujos propios (`components/mapeo/glyphs.tsx`, SVG).
- Tarjetas: el fader va en una plaquita neutra debajo del nombre y cada
  casilla (micro, destino, caja, mesa, DCA) lleva su iconito.

## 2026-12-19 02:10 — Víspera de Villancicos: directo blindado, estribillos con scroll y la hoja que no se cuelga

- **El directo siempre arranca con la clave del panel**: la clave que llega en
  `songs/cantoralConfig` (`event.liveKey`) se da por buena tal cual, se escriba
  como se escriba (`trustLiveKey`); solo se rechaza si no se puede usar como
  nodo de Firebase (`isSafeDbKey`). Las claves con «_» también valen. Si aun
  así falla, el aviso dice por qué («Internet no contesta» o «La clave de este
  directo no vale. Revisa la del evento en MCM Panel») y no un genérico
  (`liveStartErrorText`). Un test comprueba que la clave de la semilla vale.
- **Estribillos plegados con scroll**: con «Plegar estribillos repetidos», una
  repetición solo sigue plegada si su estribillo entero se ve en la misma
  pantalla; si no, sale desplegada (`unfoldScroll`, zona espejo, DIV-048). En
  páginas ya era así (DIV-047).
- **La hoja se recupera sola** si el sistema cierra el WebView de la letra tras
  mucho rato abierta (iPad 6/7): se vuelve a montar en vez de quedarse en
  blanco o sin pasar de página, y lo apunta en Sentry (DIV-049).
- **Pasar página dirigiendo**: en páginas, un toque en el tercio izquierdo o
  derecho pasa la página al momento; solo el centro espera al doble toque que
  marca la sección (antes cada toque esperaba y, tocando deprisa, se comía
  páginas).
- **Menos remaquetado en directo**: en páginas, la barra de avisos del directo
  solo agranda el hueco de abajo dentro de la misma canción (no lo encoge y
  vuelve a crecer con cada aviso), así la hoja no se recalcula entera cada vez
  (`hooks/useLiveSpace.ts`).
- Los estilos de la pantalla completa, a `screens/song-fullscreen/styles.ts`
  (el fichero pasaba de 1000 líneas; no cambia nada).
- Semilla del catálogo al día (321 canciones).

## 2026-12-19 02:06 — Pedal: dos pulsaciones muy seguidas ya no lo dejan mudo

Con el arreglo de antes iba bien, pero **dos pulsaciones muy seguidas** lo
volvían a dejar sin responder hasta salir y volver a entrar.

- La app volvía a pedir el foco del teclado 60 ms después de cada suelta; si
  la segunda pulsación caía ahí, se perdía su suelta. Ahora **espera a que se
  suelte la tecla** (`scheduleRegrab`).
- Una «repetición» que llega tarde ya no se ignora: es otra pulsación cuya
  suelta se perdió (`REPEAT_FIRST_MS`/`REPEAT_NEXT_MS` en `createPedalGesture`).
  Antes podían ignorarse todas las siguientes.
- **Vigilante** (`WATCHDOG_MS`, 2,5 s): mientras una pantalla escucha el pedal
  y lleva un rato callado, vuelve a pedir el foco (no si hay una tecla abajo ni
  si se está escribiendo en un campo). Y al cargar la hoja de otra canción.
  Como mucho ese rato sordo; nunca hay que salir y volver a entrar.

## 2026-12-19 01:50 — Mapeo: «#N» es la toma física y «IPN» el canal

- La revisión del mapeo de direcciones ya no toma `#21` por una errata de
  `IP21`: `#N` es la toma física de la mesa donde se enchufa e `IPN` el
  canal digital al que se patchea (`#12 - IP29`).
- Nuevo aviso: **dos canales en la misma toma física** (error si las dos
  filas lo dicen; aviso si una se supone por el patch de fábrica). Lo que
  llega por QU-PAC no ocupa tomas.
- `#21` a secas pasa a duda, con arreglo `#21 - IP21`. La revisión con IA lo
  sabe también (función, al volver a desplegarla).

## 2026-12-19 01:50 — Pedal: ya no se queda mudo tras la primera pulsación; «pulsa otra vez» al final

Probado en un iPad 7 con un **iRig BlueTurn**: el pedal valía **una vez por
canción** (pasaba una canción o una página y luego nada hasta salir y volver a
entrar; en Ajustes → Pedal la prueba se quedaba en «Siguiente»).

- **Por qué**: en iPadOS, tras la primera flecha el foco del teclado se iba de
  la vista oculta de `expo-key-event` a la hoja (WebView), que se quedaba las
  teclas: el ↓ hacía un poco de scroll y el atril pasaba sus páginas, pero no
  de canción. Además todos los `usePedal` oían todas las teclas (también los
  desactivados: la pantalla de debajo de Ajustes o de la pantalla completa) y
  cualquiera que se desactivaba apagaba la escucha de todos.
- **Arreglo** (solo JS): centralita nueva `utils/pedalHub.ts` — una sola
  escucha con recuento, las teclas solo a la pantalla de arriba, y tras cada
  pulsación la vista oculta vuelve a pedir el foco. La hoja (detalle y
  pantalla completa) **reenvía a la app las teclas que le lleguen**
  (`PEDAL_KEY_FORWARD_SCRIPT`). Una suelta perdida ya no deja el pedal
  bloqueado (`createPedalGesture`).
- **Al final de la canción, «Pulsa otra vez para pasar a la siguiente
  canción»** (y «…volver a la anterior» al principio), en grande en el centro
  de la hoja; la segunda pulsación en 4 s cambia (`createEdgeConfirm`). Sin
  canción al lado: «No hay canción siguiente». Si la canción cabe y solo
  sobra un poco de scroll, ya cuenta como final (antes la primera pulsación
  solo bajaba ese poco). La pulsación larga sigue saltando de canción directa.

## 2026-12-18 23:55 — Material: arrastrar entre sitios y botones nuevos; mapeo en tarjetas

- **Material**: eligiendo varias en el móvil, la barra ya no sale cortada:
  «Cogido (n)» con texto, «Mover a otro sitio» y los demás estados en un menú
  (en el iPad, todos con texto). Nuevo **«Ordenar y mover de sitio»** en «⋯»:
  se mantiene una cosa y se arrastra, y se queda en el sitio que tenga encima
  (`reorderRows`, `planDrop`, `moveItemsToSite`; los sitios no cambian de
  orden). Solo en el móvil; en web, «Mover a…».
- Los botones del final de la lista, en baldosas («Añadir a la lista» en ámbar),
  y «＋ Añadir algo que también he cogido» con borde discontinuo.
- **Fallitos**: «Apuntar un fallito» va arriba (el teclado lo tapaba).
- **Mapeo**: el fader (F1, F2…) ocupa menos y deja sitio al nombre. «Todo»
  tiene un tercer formato, **tarjetas** de verdad (destino, caja, mesa, DCA en
  casillas; de una a tres por fila), además de filas y tabla.

## 2026-12-18 22:10 — Equipo técnico: «Fallitos» de cada año

Nueva pantalla en el área técnica (entrada «Fallitos» al final de la portada):
lo que salió mal cada año, para no repetirlo. Una pestaña por año, apuntar
(uno por línea), marcar como arreglado, corregir el texto, pasarlo al año
siguiente o borrarlo, con las iniciales de quien lo apunta. Nodo
`tecnica/fallitos/<id>` (`services/fallitos/`, `hooks/useFallitos.ts`,
`screens/FallitosScreen.tsx`, ruta `fallitos`); se guarda la última copia en el
móvil para verla sin red. Los de 2026 ya están cargados en Firebase.

## 2026-12-18 19:55 — Material: lo cogido a medias («3 de 4») se queda arriba, aparte

En la lista de material de un montaje, una cosa cogida con menos unidades de las
que tocan ya no baja con lo cogido: sube arriba de su sitio, en su propio bloque,
sin atenuar y con «Falta 1». También sale en «Solo lo que falta» y en el informe
deja de pintarse como hecha. `siteGroups` (`services/montaje/model.ts`) marca la
fila con `partial`.

## 2026-12-18 18:30 — Arreglo urgente: el directo del evento con clave `vs26` ya se puede dirigir y seguir

- **Arreglado**: «Dirigir» el directo de Villancicos Solidarios 2026 decía
  «No se pudo abrir el directo. ¿Hay conexión?» aunque la hubiera. La clave
  del evento en `songs/cantoralConfig` es `vs26`, y la app solo aceptaba 4
  cifras o un id de coro con guion (`ensayos-2026` sí valía): la rechazaba
  antes de tocar la red. Pasaba igual al seguir y en la letra del público.
  Ahora vale también la clave con nombre de un evento (letras, cifras y
  guiones entre medias, 3-48), en una sola regla: `utils/liveKeys.ts`
  (`__tests__/liveKeys.test.ts`). Las claves con nombre guardan sus apuntes,
  como las de coro.

## 2026-12-17 17:45 — Arreglo: el himno (y cualquier canción con un apunte huérfano) ya abre

- **Arreglado**: al abrir una canción con un apunte «huérfano» (su línea
  cambió o desapareció, como en el himno tras editar el 13/12) salía «Algo ha
  ido mal · Maximum update depth exceeded». `reanchorNotes` devolvía un
  apunte nuevo cada vez aunque ya fuera huérfano; `useApuntes` lo tomaba por
  un cambio, lo guardaba y se volvía a ejecutar, sin fin. Ahora, si nada
  cambia, devuelve los mismos objetos
  (`__tests__/useApuntesOrphanLoop.test.tsx`, `__tests__/apuntes.test.ts`).

## 2026-12-17 01:20 — Mapeo: más sencillo y 11 fallos arreglados

- **Más sencillo**: la cabecera es una tarjeta con «X de N conectados», la
  barra y cuatro cifras que hacen de filtro (fuera la fila de chips y las
  píldoras). Las tarjetas de canal son solo texto: fader, quién (la persona
  si el nombre es genérico), nombre y micro, y una línea con el recorrido y
  el DCA. «Tarjetas | Tabla» va dentro del buscador. El detalle empieza por
  el estado y los motivos de fallo solo salen si falla. En Revisar, solo el
  botón del arreglo va lleno.
- **Arreglado**: la cola de cambios se atascaba con columnas con `/` o `.`
  en el nombre; reimportar movía notas, marcas e IA a otro canal; «Da
  igual» tapaba avisos nuevos; la prueba de línea no avanzaba tras «No
  suena»; el % de avance se pisaba; «Duplicar» no hacía nada sin haberlo
  abierto; la IA ocultaba avisos suyos y una revisión vieja pisaba a la
  nueva; celdas combinadas del HTML; «Piano» salía como voz; lo escrito en
  una celda se perdía; editar un canal lo reescribía entero
  (`14-mapeo-de-direcciones.md` §9, `__tests__/mapeoArreglos.test.ts`).
- La función `revisarMapeo` cambia: hay que volver a desplegarla (§7).

## 2026-12-16 19:15 — Partituras: revisión de tono, −½ / +½ y cejilla por instrumento

- **Revisión de tono** de cada partitura frente al tono de la canción
  (`utils/abcToneCheck.ts`): en el editor de la canción cada partitura dice
  «✓ En Do, como la canción» o «⚠ … Arreglar: bajar 3», y reconoce si se
  escribió sonando con la cejilla, para trompeta en Si♭ o saxo alto, o si
  solo está mal la armadura. Avisa también si el `{key:}` no cuadra con los
  acordes.
- **−½ / +½** por partitura en el editor de la canción (para siempre: armadura,
  notas y acordes).
- **Partitura en grande**: −½ / tono / +½ junto a ▶ Escuchar. El cambio se
  queda en este aparato, por canción y partitura, y la hoja la pinta así
  («Tono −1» en su etiqueta); el del medio la devuelve a su tono. Quien es
  admin puede «Guardar» así en el cantoral, para todos (la canción se
  vuelve a pintar al momento).
- **Cejilla solo para guitarra, teclado y bajo**: con viento, cuerda, voz o
  percusión sale tachada en «Transportar», con el porqué (ves el tono real,
  ya transportado para tu instrumento).
- Arreglado: una parte asignada a la trompeta (o al clarinete, saxo…) no
  sumaba el transporte de su instrumento.

## 2026-12-15 23:40 — Mapeo: tabla, lápiz, varios canales y arreglos en bloque

- **Vista de tabla** (Todo → «Tarjetas | Tabla»): como el documento original,
  con sus columnas, nombres y orden (las nuevas también).
- **Lápiz** en la cabecera: modo edición sin cambiar de pantalla. Celdas,
  títulos de sección, fecha y lugar, y el detalle del canal (columnas nuevas
  incluidas); añadir y quitar filas. Todo queda apuntado.
- **Varios canales a la vez** (mantener pulsado o ⋯): marcar estado, cambiar
  un dato en todos y quitar filas.
- **Revisar**: «N arreglos listos para aplicar», todos marcados para
  aceptarlos de golpe. La IA da también **ideas de mejora** (máx. 8) aunque
  no haya errores; no cuentan como «por revisar».
- ⋯ «Abrir el documento original» si el mapeo vino de un enlace.

## 2026-12-15 22:25 — Mapeo de direcciones

Nuevo en el área técnica (`docs/planes/fork-cantoral/14-mapeo-de-direcciones.md`):
el mapeo canal a canal entre el escenario y la mesa, sin tablas.

- **Importar** desde Markdown (Google Docs → Descargar), un enlace de Google
  Docs, o pegando TSV, CSV o HTML. Las columnas nuevas se guardan y se
  enseñan. Va **de un montaje** (Documentos → «Mapeo de direcciones», o el
  «⋯» del montaje) o suelto (Técnica → «Mapeos de direcciones»).
- **Vistas**: Todo (recorrido de cada canal), **Mesa** (tiras de fader por
  bloques de 4, DCA y salidas) y **Escenario** (por caja, en orden de
  conexión, con «Todo conectado»). Además Revisar, Material, Incidencias y
  **Prueba de línea**. Búsqueda por «2», «D2», «IP22», «SM58»…
- **Estados** por canal en tiempo real para todos, con iniciales: por
  conectar → conectado → probado (un toque), y falla con motivo y notas.
- **Revisión**: la app encuentra al momento lo que no cuadra (entradas
  repetidas, `#21` por `IP21`, dudas, canales sin DCA…) con «Arreglar» de un
  toque. Y **la IA** (función nueva `revisarMapeo`, Claude Opus 5.5) lo
  revisa también: todo el equipo ve si lo está mirando, quién lo pidió y qué
  ha contestado. Solo sugiere; no cambia nada sola.
- **Material**: lo que hace falta, sumado, frente al inventario (solo lee).
- **Datos**: `tecnica/mapeos` (sin red, como montajes e inventario).
  Importado el mapeo del **Edificio Hucha** en Villancicos Solidarios.
- Dependencia nueva **solo en `functions/`**: `@anthropic-ai/sdk`. Para
  activar la IA hay que guardar la clave y desplegar la función
  (`functions/README.md`).

## 2026-12-15 12:40 — Barra de estado en iOS y barra inferior de Montajes

- **iOS: la barra de estado sigue el tema de la app**, no solo el del
  móvil. Con la app en oscuro (la de serie) y el iPhone/iPad en claro, en
  los momentos que decide el sistema (hojas, alertas) la hora y la batería
  salían en negro sobre fondo negro. Ahora `app/_layout.tsx` le dice a iOS
  el tema elegido (`Appearance.setColorScheme`). El arranque lo decide el
  Info.plist: va en la próxima build nativa (`TODO.md`).
- **Barra inferior con una sola acción**: se queda con todo el ancho en vez
  de flotar en el medio con mucho hueco (Montajes: «Nuevo montaje» y el
  candado al final). Arreglado en `BottomBar` para cualquier pantalla.
- Anotado en `TODO.md` lo que quedó tras el repaso: la carga de canciones
  con IA no funciona, repaso de Alta y Revisar, unir «Solo la letra» con
  «Pantalla completa» y las mejoras del directo para después de Villancicos.

## 2026-12-15 08:15 — Repaso entero de la interfaz (Emil, antislop, detalles)

Doce secciones, una a una (checklist y commits en `DSB-REPASO.md`). Lo que
se nota:

- **Fallos arreglados.** «Cerrar el directo» lo terminaba para todos sin
  preguntar; «Quitar» de «Ahora hacemos» no salía en canciones sin
  secciones; en la web, borrar un repertorio no pedía confirmación; el «⋯»
  del repertorio se salía de la pantalla; un montaje sin red ni copia se
  quedaba cargando para siempre; en Pantalla completa, «atrás» de Android
  no cerraba bien y el botón de atril tapaba una velocidad; en el editor el
  teclado tapaba la última línea y tocar media sílaba ponía el acorde en la
  siguiente.
- **Un solo ámbar por pantalla.** El segmentado activo es neutro (rol nuevo
  `cardSelected`), los botones dejan de salir en marrón, la acción
  destructiva del menú va en rojo, los campos de texto marcan el foco en el
  ámbar del tema (era el verde de iOS).
- **Legible con datos reales.** Tonos con mayúsculas solo en la nota
  (`keyLabel`: «LAadd9», no «LAADD9»), plurales («1 canción»), títulos a dos
  líneas, vídeo/audio junto al autor para que el título no se parta, rejilla
  del iPad sin huecos, cifras tabulares, zonas táctiles de 44 (56 en el
  directo).
- **Movimiento.** Todo con `motionEasings`/`springs` de la casa, nada de la
  curva por defecto que arranca lenta, ≤ 300 ms y «reducir movimiento»
  respetado (menú «⋯», cajones, aviso del directo, controles que se apagan).
- **iPad.** Barra del Atril con texto; editor con la vista previa al lado.
- **Textos.** Sin emojis de adorno ni rótulos en mayúsculas, «Avisar de un
  error», la bienvenida más corta, la letra pública avisa si tarda.
- **Carga.** El esqueleto de las listas tiene la forma de la lista (en la
  web era transparente).
- Desarrollo: Metro y Jest ignoran `.claude/` (copias de trabajo de
  agentes).

## 2026-12-14 21:15 — Un estribillo plegado siempre se puede leer en su página

- **En páginas (iPad, escritorio, pantalla completa con el pedal)**, un
  estribillo repetido solo va plegado en una línea si en esa misma página
  está el estribillo entero. Si no (la página 3 de una canción larga, con el
  estribillo en la 1), se despliega el primero de esa página —una sola
  vuelta, con «×2» en la etiqueta si eran dos seguidas— y los demás de la
  página se leen en él. Antes había que tocar la línea para leer la letra.
- **Un estribillo que solo cambia en un arreglo o un comentario** (no en la
  letra ni en los acordes) se pliega igual, con ese arreglo o comentario
  debajo de su línea (Himno, Hallelujah «| Capella final», Haciendo el
  Bien). Si cambia una partitura dentro, sale entero como hasta ahora.
- Un `{arr:}` dentro de un estribillo ya no hace que su repetición salga
  como «otros acordes».
- Laboratorio del atril: marca nueva `plegado`. En los 26 villancicos pasa
  de hasta 16 canciones marcadas por aparato a ninguna.

## 2026-12-13 15:10 — Salto a la versión 1.1.0 (runtime nuevo) [skip-ota]

- `version` y `runtimeVersion` pasan de 1.0.0 a **1.1.0**: la próxima build
  nativa (OTA en segundo plano, Android con R8, `expo-system-ui`, RN 0.88.2…)
  ya sale con el runtime nuevo. Los binarios 1.0.0 de las tiendas reciben su
  última OTA (`cd1fe3e8`) justo antes y no más.
- `main`, `preview` y `production` quedan iguales en 1.1.0 (`8b9d332c`); los
  1.0.0 de tienda no reciben más OTA salvo hotfix desde `cd1fe3e8`. La nota de
  ritmo de `docs/desarrollo/OTA.md` queda al día: las OTA vuelven a salir a
  `production` desde la publicación en tiendas.

## 2026-12-13 14:30 — Área técnica: equipos, varias a la vez y teclado

- **Equipos** rehecho: arriba «Eres …» para cambiar quién eres, tu equipo
  primero y resaltado con «Tú», y la gente como chips con tu nombre marcado.
  Tu nombre en el área técnica y las personas de los equipos se recuerdan en
  el dispositivo (ajustes `techMe` y `techPeople`).
- **Añadir a la lista del montaje, «Varias a la vez»**: una cosa por línea,
  con las unidades delante, y todas con el mismo sitio, categoría y origen
  (alquilado, prestado o de casa) y «de quién».
- **Teclado**: las pantallas del área técnica con campos de texto (alta,
  pruebas, documentos) llevan el campo enfocado por encima del teclado
  (`components/ui/KeyboardScroll.tsx`).
- **Fallo de las hojas nativas**: al volver a abrir una hoja (editar una caja
  por segunda vez) no salían los campos; `TrueSheetHost` ya no suelta el
  registro de su lista al cerrarse.
- Se traen a `main` la documentación de la revisión de Apple
  (`docs/desarrollo/REVISION_APPLE.md`) y la lista de pendientes del área técnica.

## 2026-12-13 04:48 — Área técnica: revisar sitios y cajas, y día de pruebas

- **Revisar** (desde la entrada del área técnica o desde la ficha de una
  caja): eliges un lugar o una caja y vas marcando cada cosa con ✓ está, ✗
  no aparece o ↪ está en otro sitio (un lugar o una caja). Escanear marca ✓,
  y lo escaneado que no era de allí se apunta para traerlo. «Hay algo más»
  busca lo que no lleva código.
- Al marcar ✓ se puede apuntar también «limpio», «cintas bien» y «probado».
- El inventario no cambia hasta **cerrar**: entonces se mueve lo de otro
  sitio y lo encontrado, y lo que quede sin marcar se apunta como «no
  aparece» o se deja como estaba (se elige al cerrar). Las revisiones a
  medias salen en la entrada y se pueden seguir entre varios.
- **Día de pruebas**: lo que está por probar, averiado o en reparación, en
  fila, con «Funciona», «Sigue mal» o «Retirar» y una nota. Queda en el
  historial de cada cosa.
- La entrada enseña las **instalaciones** activas (montada o no, dónde y
  hasta cuándo) aparte de los montajes.

## 2026-12-13 04:40 — Área técnica: códigos QR, pegatinas y montajes con el inventario

- **Escanear** desde la entrada, el inventario y la ficha: un código conocido
  abre su pieza; uno nuevo ofrece darlo de alta o ponérselo a algo. En web se
  escribe (o lo teclea un lector USB).
- **Etiquetar**: la ficha escanea pegatina tras pegatina; si es un lote, se
  separa una unidad y se queda con el código. El alta también escanea en
  ráfaga.
- **Pegatinas QR** propias (`MCM-0001`…): se eligen piezas y sale un PDF para
  imprimir, en hoja de 24 (70×37 mm) o de 65 (38×21 mm). Nueva dependencia
  JS: `qrcode`.
- **Montajes con el inventario**: añadir material del inventario (una pieza
  concreta o «2 SM58»), con su sitio de ahora para ir a cogerlo; cada línea
  puede ser alquilada, prestada o de casa de alguien.
- Lo cogido a la ida sale del inventario («1 fuera») hasta que se recoge a la
  vuelta. Al borrar un montaje, lo suyo vuelve.
- **Instalaciones** (lo que se queda montado una temporada, como el coro):
  un montaje fijo con lugar y fechas. Lo que lleva cuenta en ese lugar
  («Ricky: Iglesia › Coro · Coro 26/27») y lo de dentro de sus cajas
  también. Al archivarla, todo vuelve a su sitio.
- Arreglado: una hoja sin título pintaba un texto vacío (error en web).

## 2026-12-13 03:54 — Área técnica: espacios y cajas ya dados de alta

- **Datos**: la Iglesia (bajo coro, coro, interior del bajo coro, sala bajo
  las escaleras) y el Salón de actos (cabina, escenario, almacén técnico,
  truss frontal y lateral) ya están en la base de datos, con su color. También
  las cajas con nombre: Ricky, Hannah, el flight case de la mesa, la bolsa de
  regletas, la de alimentación, la maleta de micros y las fundas de pies de
  micro (sin sitio: se colocan desde la app).
- Fuera el botón «Empezar con Iglesia y Salón de actos».
- En el inventario, cada caja y cada pieza con mote va en su fila y se llama
  por su nombre («Ricky», no «Flight case ×3»).
- La barra de la entrada ya no esconde botones: Montajes se abre desde su
  bloque.

## 2026-12-13 03:46 — Área técnica: el inventario en el móvil

- «Equipo técnico» abre ahora una **entrada** propia: buscar material,
  pasos para empezar, el inventario por zonas con su color, lo que pide
  atención (averiado, por probar, sin sitio…) y los próximos montajes.
- **Inventario**: búsqueda sin tildes, filtros por sitio, tipo, estado y
  dueño, agrupar por sitio, tipo o estado, y elegir varias cosas para
  moverlas, cambiarles el estado o el dueño, o borrarlas.
- **Dar de alta en ráfaga**: dónde → qué es → tipo → chips (largo,
  conectores, tomas…) o un modelo habitual (SM58, Stagepas…) → cuántos, en
  lote o uno a uno. Se queda listo para el siguiente, con deshacer.
- **Ficha** de cada material (dónde está cada pieza, cajas con lo que
  llevan) y hoja de cada pieza con su historial.
- **Lugares y cajas**: Iglesia y Salón de actos con sus estancias en un
  toque; cada zona nueva recibe sola un color de cinta.

## 2026-12-13 03:21 — Área técnica: modelo del inventario y todo bajo `tecnica/`

- Nuevo **inventario del equipo técnico** (plan `docs/planes/fork-cantoral/13-inventario-tecnico.md`),
  de momento solo por dentro: categorías y tipos con campos y nombre
  automático («XLR 10 m», «Regleta 6 tomas 3 m»), fichas y piezas (sueltas
  o en lote), lugares en árbol con color de cinta, cajas (lo de dentro va
  con la caja), dueños, estados, historial por pieza, búsqueda sin tildes y
  filtros combinables. Sin red primero, como los montajes.
- **Datos**: el área técnica pasa entera a `tecnica/` (`inventario`,
  `historial`, `montajes/lista`, `montajes/datos`). Los montajes de prueba
  que había en `montajes/` se quedan allí y no se leen. Regla para `mcmapp`
  en el §9 del plan.

## 2026-12-12 21:30 — Hoja: la letra también crece si sobra sitio

- El ajuste automático de la letra ya no solo encoge: si la canción cabe
  entera con sitio de sobra (un Aleluya corto, «Salid al encuentro» en el
  iPad), la letra **crece** por encima del tamaño elegido hasta lo más grande
  con lo que siga cabiendo (hasta ×1,8 y nunca más de 44 px). Vale en una
  columna, a columnas y en páginas; no cambia columnas ni páginas. Con
  «1 columna» elegida a mano, como antes. Solo MCM Cantoral (DIV-046).
- Laboratorio, todo el cantoral: ninguna canción encoge ni cambia de
  columnas o páginas; en el iPad 6 crecen 77 (horizontal) y 72 (vertical).

## 2026-12-12 11:10 — Estrofas que no se cantan, plegadas

- Una estrofa (o varias) puede marcarse como «Otras estrofas»: sale plegada en
  la hoja y se abre al tocarla. En el `.cho` es una `{start_of_verse:
  label="…"}` estándar con la marca `{x_mcm_collapsed}` (las directivas `x_`
  las ignoran los demás lectores ChordPro: las canciones siguen sirviendo).
  Editor: atajo «Estrofas plegadas». Detalle: `docs/funcionalidades/PARTES_PLEGADAS.md`.

## 2026-12-12 11:10 — Partituras: botones según de quién es y lupa con sonido

- Una partitura plegada que **no es de tu instrumento** ya no lleva el
  «Desplegar» grande y de color: ahora son dos botones redondos discretos
  (desplegar y la lupa, esta un poco más marcada, que es lo que se usa con
  la de otro). Las tuyas que pliegues siguen con los grandes. La fila mide
  lo mismo: la hoja no se mueve.
- **La lupa abre el visor en grande** (▶ Escuchar, velocidades y
  transportar), el mismo que sale tocando el pentagrama. Antes era un
  vistazo mudo en una ficha.

## 2026-12-11 23:20 — Hoja: tres flecos de maquetación

- En páginas, una sección de una sola línea («Laralala…», los acordes de un
  instrumental) ya no se pega a la de antes y a la de después: se llevaba a
  la columna siguiente las dos últimas líneas de la estrofa anterior y
  dejaba media columna vacía. En el iPad 6 quedan menos huecos y alguna
  canción ocupa una página menos (Oración, La Fuerza del Evangelio).
- El último acorde de un renglón ya no se sale por la derecha ni se corta
  (móvil a pantalla completa, un «Aaaaah» con varios acordes detrás): baja
  al renglón siguiente con su trozo de palabra. Una palabra partida en un
  renglón de continuación tampoco pasa del borde.
- Pantalla completa en páginas: el título ya no sale dos veces (en la
  cabecera y otra vez encima de la letra en cada página); ese renglón es
  ahora para la letra.

## 2026-12-11 21:31 — Playlists y eventos: cada cosa en su sitio (D-24)

- **«Playlist» es siempre lo tuyo**, con Navidad o sin ella; **«Repertorio»**
  solo la lista de un evento. Fuera «Tu selección» y «Bloque» de la
  interfaz (`12-playlists-y-eventos.md` §2).
- **Eventos → año → repertorios**, de un coro: «Villancicos Solidarios»
  con 2026 y 2025 (Edificio Hucha) por separado. Pantalla nueva **Evento**
  (`/cancionero/evento`), con la edición en curso abierta y las anteriores
  plegadas; sección «Eventos» en la lista de playlists.
- **Inicio en Navidad** enseña solo los repertorios **de este año**: los de
  `cantoralConfig.event` o, si no nombra ninguno, los de su edición. Nunca
  los de 2025; si 2026 aún no tiene, lo dice.
- **El «+» va siempre a una playlist** (la «EN USO»): tocar, dirigir o
  editar un repertorio del evento ya no hace que las canciones caigan en
  él. Las copias de trabajo de los repertorios no se listan, y «Guardar
  copia como playlist» da una playlist suelta (las de antes se sueltan
  solas al cargar).
- **Nueva playlist rápida** desde Inicio, el menú «+» y la lista de
  playlists: nombre y sugerencias («Misa · dom 13 dic», «Ensayo · …»), y
  la playlist vacía ofrece «Buscar canciones» y «Cantos del domingo».
- **Dirigir sin mezclar**: la tarjeta del evento solo dirige el evento (ya
  no ofrece «Otra de tus playlists»); un repertorio de este año dirige el
  directo del evento con él ya elegido; una playlist o un repertorio de
  otro año, un directo propio con su código.
- Datos: la app lee, si llegan, `eventId`, `eventTitle`, `year`, `place`,
  `choir` y `order` de cada pack, y `eventId`, `year` y `choir` de
  `cantoralConfig.event`. Prompts pendientes para el repo del cantoral y
  MCM Panel en `docs/prompts/`.

## 2026-12-11 19:05 — Pasar de canción en la mitad de tiempo (iPad 6)

- Abrir una canción maqueta la hoja una vez, no tres. Al cargar, la
  pantalla le volvía a mandar el estilo con el que ya se había pintado, y
  las letras del sistema provocaban otra pasada «por si acaso»: ahora el
  puente solo maqueta si de verdad se mueve la letra (los colores no
  maquetan), y una letra solo maqueta otra vez si llega tarde de verdad.
- Elegir entre columnas y páginas cuesta mucho menos: antes de repartir la
  canción en columnas (lo caro), se mira con la letra seguida si puede caber;
  y los cortes de línea se escriben todos y luego se miden, en vez de
  recolocar la canción entera por cada línea partida.
- La hoja se enseña en cuanto acaba de maquetar, sin los 200 ms de espera
  «por si llega algo más».
- En el laboratorio (CPU a ¼, como un iPad 6), los villancicos salen en
  0,72 s en vez de 1,42 s en horizontal y en 0,51 s en vez de 1,41 s en
  vertical; en el móvil, 0,24 s en vez de 0,52 s. Exactamente la misma
  maquetación: las 294 canciones dan lo mismo en iPad 6 (las dos
  orientaciones), iPad 13″ y móvil, en atril, directo y pantalla completa.
- La pantalla de la canción y el Atril los optimiza ya el React Compiler
  (antes se los saltaba por un comentario de lint).
- Nuevo `node scripts/lab/rendimiento.js`: lo que tarda cada canción en
  abrirse, para comparar antes y después (`docs/desarrollo/LABORATORIO.md`).

## 2026-12-11 00:51 — Partituras: desplegar sin recolocar la canción, lupa y a tu gusto para siempre

- Desplegar o plegar una partitura ya no vuelve a maquetar la hoja entera:
  con la misma letra y las mismas columnas solo se recuentan las páginas, y
  lo recién abierto queda a la vista. En el atril del iPad 6 (laboratorio,
  CPU a ¼) pasa de 0,7–1,7 s con la pantalla parada, y la letra cambiando
  de tamaño, a nada (la primera partitura de la canción, 0,2 s: arranca el
  pintor). Si la canción estaba entera a columnas y ya no cabe, sí se
  rehace una vez para pasar a páginas.
- Botones claros en la etiqueta: «Desplegar» y una lupa que enseña la
  partitura en una ficha (solo el pentagrama, sin «Escuchar» ni tocar la
  hoja); abierta, un «Plegar» discreto. Salen ya al pintar: la hoja no
  crece después.
- Lo que despliegas o pliegas se guarda en el aparato, por canción y
  partitura, para siempre; la hoja ya sale así. Volver a dejarla como venía
  lo borra.
- «Partituras abiertas» (Ajustes, en «¿Qué tocas?»): además de las de tu
  instrumento, las de los que elijas (violín y trompeta a la vez).
- Los apuntes: si llegan los mismos no se repintan; si cambian, la hoja
  les hace sitio con lo justo. Antes no avisaban y, en páginas, el final
  podía quedar fuera de la última.
- Estribillo plegado que se abre en páginas: lo mismo, sin maquetar entera.

## 2026-12-11 00:37 — Deslizar de canción: la misma salida, sin aviso desde la animación

- Al soltar el dedo, la letra sigue saliendo por su lado (220 ms, con
  frenada) y la canción cambia con un temporizador de JS, no con un aviso
  desde la animación: es lo que cerraba la app en el iPad 6, y así no puede
  volver por ese camino.
- Soltar quieto después de pasar el umbral ya no deja la canción nueva
  desplazada: la letra sale igual que con un deslizamiento rápido.

## 2026-12-11 00:25 — Directo: pasar página solo parpadea; «Ahora: …», solo desde la consola

- Quien dirige pasa página con «marcar por dónde vamos»: a quien sigue le
  parpadea esa sección y ya está (sin cinta abajo y sin quedarse el anillo
  un minuto).
- La cinta «Ahora: …» sale solo cuando la sección se marca en la consola.
  El doble toque y el pedal parpadean y dejan el anillo, sin cinta.
- Va en el estado del directo (`sectionMark`: `console`, `tap` o `turn`).
  Un maestro con una versión vieja manda sin el campo: se trata como la
  consola.

## 2026-12-11 00:21 — Arreglo: la app se cerraba al pasar de canción deslizando

- Al soltar el dedo y cambiar de canción, la app entera se cerraba (iPad 6
  dirigiendo; Sentry MCMAPP-3M y MCMAPP-3N, 7 cierres). Pasaba a cualquiera
  que deslizara desde la tanda de la tarde del 10/12: el aviso de «ya ha
  salido la letra» (`done`, un worklet) se creaba antes que la función que
  llama (`swapAfterSlide`) y se quedaba con `undefined`; el hilo de la
  interfaz hacía `scheduleOnRN(undefined)` y el módulo nativo lo leía como un
  objeto. Ahora va en el orden bueno.
- Test nuevo (`workletClosureOrder.test.ts`): pasa cada fichero con worklets
  por el Babel de la app y falla si un worklet usa algo que se declara más
  abajo en su función. Ni TypeScript ni ESLint lo ven.

## 2026-12-10 23:58 — Directo: «Ahora: Estrofa 2» ya no mueve la canción

- La cinta «Ahora: …» que sale al marcar quien dirige una sección flota
  encima de la capa de abajo, algo transparente, y se va con un fundido.
  Ya no cuenta en el alto que la hoja reserva abajo (`onHeight`): antes,
  cada sección marcada recolocaba la letra entera (y en páginas, la
  repaginaba). Con «reducir movimiento», sin fundidos.

## 2026-12-10 23:55 — Directo: repaso de pulido (avisos, cuenta atrás)

- Un aviso a un instrumento dice su nombre («PERCUSIÓN», «VOCES»), no la
  clave interna («PERCUSION», «VOZ»); también en «Mandados».
- La cuenta atrás de bloque (cinta y consola), con cifras de ancho fijo: no
  baila a cada segundo.
- Un error de conexión largo se parte en líneas en vez de salirse.
- La ayuda del QR para el público, más corta.

## 2026-12-10 23:50 — Directo: «Ir por libre» se queda en icono tras tres usos

- Quien sigue: el botón «Ir por libre» / «Volver a directo» lleva texto las
  tres primeras veces que se toca; después, solo el icono (🚶 o la antena),
  que ya se sabe qué es y deja sitio. El nombre sigue para el lector de
  pantalla. Se cuenta en este aparato (`freeUses` en las preferencias del
  directo, `FREE_LABEL_USES`).

## 2026-12-10 23:40 — Arreglos desde la hoja (admin): cambiar y quitar; y lo que quedaba de la revisión

- Arreglos `{arr:}`, quien administra: mantener pulsado un arreglo en la
  hoja abre «Este arreglo» → «Cambiar o quitar el arreglo» (antes solo se
  podía añadir; cambiarlo o quitarlo, en el editor). Añadir sigue igual:
  mantener pulsada una línea → «Un arreglo oficial (para todos)».
- Se guardan por el camino del editor (`saveSongContent`, de uno en uno, en
  `services/songEditorService.ts`): se ven ya en este aparato, en todas las
  pantallas, y llegan a todos cuando el cantoral publica (sin red, en cola).
  Antes iban a `songs/ediciones` y solo se veían en esa pantalla hasta
  salir. Las partituras puestas desde la hoja, igual. El fork ya no escribe
  en `songs/ediciones` (lo vigila `firebaseNodesGuard`).
- Canciones con marcado (2ª voz…; ahora, las seis de Navidad que lo
  llevan): lo guardado desde la app (editor, «Dejar este tono», un arreglo)
  se ve ya en todas las pantallas. La versión de antes (`contentMarkup`) lo
  tapaba hasta que publicaba el cantoral (`withLocalEdit`).
- El texto de un arreglo se limpia (una línea, sin llaves): con un salto de
  línea rompía el `.cho`. En el editor, botón «＋ Arreglo».
- Directo: cambiar el tono, la cejilla o lo de un instrumento como quien
  dirige también se publica en la playlist del coro (la que leen MCM App y
  las versiones viejas); allí se quedaba el tono de antes.
- Directo, apuntes: con más de 300 en el nodo del coro, un apunte borrado
  en la nube ya se borra también a quien sigue (se mira el nodo entero; lo
  que solo no cabe en la vista no cuenta como borrado).
- Repertorios: las copias de bloques de antes (sin `baseKey`) se sellan con
  el original de ahora, si lleva un minuto sin cambiar (`withBaseKeys`).
  Desde ahí se recolocan como las nuevas: lo que suena, también lo tocado en
  el ensayo, sigue igual cuando el cantoral cambia el original, en todos los
  aparatos.

## 2026-12-10 22:30 — Directo y repertorios: arreglos de la revisión del lote del día

- Repertorios: las copias de los bloques guardan sobre qué tono original se
  calculó su transporte (`baseKey`). Si el cantoral lo cambia («Dejar este
  tono en el cantoral», en cualquier aparato), en cuanto llega el catálogo
  se recolocan solas y suenan igual, también lo subido a mano en el ensayo
  (`rebasedToCatalog`, en `useRepertorios`; y al volver a abrir el bloque,
  `keepPlayedVoicing`). Antes el iPad de quien dirige se quedaba en otro
  tono y el directo lo llevaba a todos. `retunedItems` ya no toca lo de un
  bloque, para no moverlo dos veces. Las copias de antes, sin `baseKey`,
  siguen como estaban.
- Directo, apuntes: quien dirige ya no pierde un apunte que pasa a «Solo
  yo» (la baja que avisa a los demás le volvía y se lo borraba del aparato).
  Y si el nodo del coro tiene más apuntes de los que caben en el directo
  (300), que falte uno ya no cuenta como borrado: solo las bajas explícitas.
  Antes quien dirige podía borrar sus apuntes más viejos y, al publicar,
  para todos.
- Directo, pasar página: si en la página nueva no empieza ninguna sección
  (sigue una estrofa larga), ya no se marca «estamos aquí» la de la página
  anterior, que devolvía a quien dirige a esa página. Un pase pendiente se
  anula al cambiar de canción, con un doble toque o con el pedal.

## 2026-12-10 22:20 — Hoja: los arreglos se leen desde el atril y van con lo que anuncian

- Los arreglos `{arr:}` de la hoja, más grandes (0,84 de la letra, antes
  0,78) y en seminegrita; siguen en cursiva, en su color y a la derecha.
  Más grandes quitaban sitio a la letra (en el iPad 6, en directo, varias
  canciones bajaban un tamaño).
- Un arreglo suelto (con una línea en blanco antes y después, «| Solo:
  violín») va pegado a la sección que anuncia: sin hueco de por medio, nunca
  solo al pie de una columna y, en páginas, pasa de página con ella. Antes
  se podía quedar al final de la página 1 con su estrofa en la 2 (`cue` /
  `cued` en `renderSheetHtml`, `wholeUnits` en `utils/songSheetPages.ts`;
  zona espejo, DIV-040). En directo, pasar página no marca «estamos aquí»
  en una nota, y el doble toque en un arreglo suelto marca la sección que
  anuncia (`utils/liveSections.ts`).
- «Solo la letra» en directo: los botones de la píldora (‹ menús ›), a 56 pt;
  sin menús son el mando de quien dirige.
- Laboratorio: marca nueva `suelto` (un arreglo suelto en otra columna que
  lo que anuncia).

## 2026-12-10 21:45 — Editor: «¿En qué tono la has escrito?» al poner una partitura

- El compositor de partituras del editor de canciones (teclado y grabar),
  si la canción lleva cejilla, pregunta si está en el tono de los acordes o
  en lo que suena con la cejilla, y la guarda en el de los acordes
  (`transposeAbc`, `storeShift`, `keyLabel` en `utils/abcCompose.ts`). Lo
  grabado con el micrófono se marca solo como «lo que suena».

## 2026-12-10 21:17 — Partituras: en lo que suena, con la cejilla

- Las partituras ABC se guardan en el **tono de los acordes** (el `{key:}`,
  sin cejilla) y en nota real. La hoja las pinta ahora en **lo que suena**:
  tono + cejilla (Do con cejilla 2 → Re), también para quien ve el tono real,
  que antes las veía con la cejilla sumada de más (`abcTransposeFor`,
  `utils/songDocument.ts`, zona espejo; también el PDF de la playlist).
- Ajustes → ¿Qué tocas?: «Partituras: En lo que suena / Como los acordes»
  (sale si ves la cejilla). «Como los acordes» es para un teclado que
  transporta solo (`LivePrefs.abcFollowCapo`, `ScoreChoice`).
- El admin del cantoral pregunta al poner una partitura en qué tono está
  escrita y la pasa al de los acordes; Mi Navidad, Bella noche y El
  tamborilero, que estaban en lo que suena, ya están pasadas.

## 2026-12-10 20:43 — Directo: la información plegada es una pestañita en el borde

- La píldora del directo de la pantalla de canción («● ›», abajo a la
  izquierda) se pliega ahora en una **pestañita «›» pegada al borde
  izquierdo**, a la misma altura; tocarla la abre como antes
  (`components/live/LiveLayer.tsx`, `StatusPill`). El toque sigue siendo de
  56 pt.

## 2026-12-10 20:15 — Lo del ensayo se queda: apuntes del coro, tono y cejilla en el repertorio, tono al cantoral y laboratorio del atril

- **Apuntes de quien dirige** (`services/choirSessionService.ts`,
  `hooks/useLiveApuntesSync.ts`): viven en el nodo del coro y **se quedan de
  un directo a otro** (cerrar o empezar un directo ya no los borra). Lo que
  quien dirige borra no vuelve (lápidas en `apuntes/borrados.json`) y a quien
  sigue le llegan sin recargar la canción. Los de cada uno siguen en su
  aparato, solo suyos.
- **Tono, cejilla y partes del ensayo** se guardan en el repertorio (también
  en un bloque): al volver a abrirlo está como se dejó.
- **«Dejar en LA en el cantoral»** (admin, en la hoja de Tono): cambia el tono
  de una canción para todos sin abrir el editor. Solo mueve acordes (la letra
  no se toca; si algo no cuadra, no guarda) y los repertorios del aparato se
  ajustan solos. Va por el mismo camino que el editor (NAS → repo del
  cantoral, con copia; sin red, a la cola).
- **Partituras**: siguen llegando con la descarga del cantoral, pero las
  plegadas no se pintan y abcjs arranca al abrir la primera.
- **Hoja paginada** (zona espejo: `utils/songSheetLayout.ts` y el nuevo
  `utils/songSheetPages.ts`): una estrofa que cabe en una página ya no se
  parte al pasar de página si se puede evitar sin añadir páginas (o con la
  letra un poco más pequeña, nunca por debajo del 86 %). En el iPad 6 en
  directo, de 11 villancicos con una estrofa partida a 2 (en todo el
  cantoral, de 59 a 9), y ninguna canción sale peor en ningún aparato
  (medido en las 294 con el laboratorio). Una palabra más
  ancha que la pantalla («duerme...doooormidito» a pantalla completa en el
  móvil) se parte entre sílabas en vez de cortarse.
- **Laboratorio del atril** (`node scripts/lab/atril.js --villancicos`, `node scripts/lab/atril.js`):
  pinta cada canción en 8 aparatos y 4 pantallas con la hoja de verdad, mide
  y resume en unas líneas; fotos solo de lo marcado, en una hoja de
  contactos. Cómo leerlo: `docs/desarrollo/LABORATORIO.md`.

## 2026-12-10 18:50 — iPad en el atril: más letra por página, cambios de canción sin parpadeo y un directo más tranquilo

- **Hoja paginada** (zona espejo, `utils/songSheetLayout.ts`): las secciones
  se parten entre columnas (sin dejar una línea sola arriba o abajo), la
  cabecera va en una línea y el tamaño se ajusta solo para ahorrar páginas.
  Al plegar una partitura, cambiar la letra o abrirse la fila del directo
  **se queda en la página en la que estabas** (antes volvía a la 1).
- **Cambio de canción**: la hoja llega tapada y avisa (`sheet-ready`) cuando
  está maquetada; la pantalla funde sin deslizar con ‹ ›, el pedal o el
  maestro. Las partituras ya vienen plegadas en el HTML.
- **Partituras**: sin instrumento elegido se pliegan las de instrumento (la
  voz no). ▶ Escuchar con cuatro velocidades (0,75×–1,5×) y a 120 sin `Q:`.
- **Estribillos**: un `{soc}` con partitura dentro sigue siendo estribillo;
  no se adivinan estribillos si la canción ya marca alguno (Feliz Navidad);
  un estribillo con otros acordes u otras notas no se pliega.
- **Directo**: la fila flota sobre la letra (sin hueco doble abajo); la
  píldora de quien dirige se pliega a «›»; las reacciones salen en una
  columna al margen derecho sin mover nada; «Volver a directo»; «por dónde
  vamos» dura un minuto y no se corta; quien sigue pasa página cuando la
  pasa quien dirige (interruptor junto a «Ir por libre»), y en la consola
  «al pasar página, "vamos por aquí" salta a mi página».
- **Quien sigue** ve siempre la lista del directo y puede tocar cualquier
  canción: se va por libre sin que cambie el tono, la cejilla ni lo de su
  instrumento.
- **Bienvenida**: una pregunta («¿Cantas o tocas?») y «Listo»; con la voz,
  sin acordes. Lo demás, en «Más ajustes».

## 2026-12-10 17:40 — Tiempos: duración estimada de las canciones (A1)

- `utils/songDuration.ts` (nuevo, zona espejo): segundos estimados por la letra (líneas × 6 s + 10 s de entrada, el estribillo tras cada estrofa o las veces que lo llame `{chorus}`, `{tempo}` acelera o frena, tope de 8 min); si la canción trae `{duration}` o `duration`, manda esa. Probado con las 288 canciones de la semilla (media 3:30).
- Los totales de repertorios, bloques y consola (`reps.durationOf`) usan la estimación cuando la canción no trae duración: «59 de 60 min» ya no deja canciones sin contar. Misma lógica llevada a MCM App («Tu selección»).

## 2026-12-10 00:09 — Modo revisión de tiendas: solo canciones de la Consolación

- Nuevo campo opcional `songs/cantoralConfig/data.review = { enabled, tag }`,
  que enciende MCM Panel. Con él, la app solo enseña las canciones con esa
  etiqueta (`consolacion`) y quita las categorías que se quedan vacías, sin
  ningún aviso. Filtra en memoria (`filterByReviewTag` en `useCatalogSongs`):
  `songs/data` no cambia y MCM App no se entera.
- Mientras está encendido, el modo Navidad queda apagado (`effectiveMode`):
  los bloques del evento traen canciones de fuera.
- Va en la semilla: encenderlo antes de `snapshot:cantoral` saca una build
  filtrada desde el primer arranque.

## 2026-12-09 23:10 — Enlaces del cantoral: abren la app en iOS y Android

- `public/.well-known/assetlinks.json`: huellas SHA-256 reales (las de la
  firma de Play y la clave de subida de EAS). Antes tenía un marcador.
- `public/.well-known/apple-app-site-association`: apuntaba a **MCM App**
  (`com.familiaconsolacion.mcmapp`, heredado del fork); ahora a
  `com.familiaconsolacion.mcmcantoral`, y cubre también `/cancion`.
- Lo vigila `__tests__/wellKnownLinks.test.ts`. Hace efecto cuando se
  despliegue la web (rama `production`).

## 2026-12-10 00:04 — Android: avisos de Google Play

- **R8 con reducción de recursos** (`expo-build-properties`:
  `enableShrinkResourcesInReleaseBuilds`; la minificación ya venía activa
  por defecto). Quita el aviso «La reducción de recursos no está
  habilitada».
- **`expo-system-ui`** (`~58.0.7`): sin él, `userInterfaceStyle: automatic`
  no llegaba a Android (el prebuild lo avisaba).
- **`react-native` 0.88.1 → 0.88.2**, el parche que pide Expo 58.1
  (`expo-doctor` 20/20).
- Las APIs obsoletas de pantalla completa que señala Play
  (`setStatusBarColor`, `setNavigationBarColor`, `LAYOUT_IN_DISPLAY_CUTOUT_*`)
  salen de React Native (`WindowUtil.enableEdgeToEdge`) y del recortador de
  `expo-image-picker`, como compatibilidad con Android antiguos; no se pueden
  quitar desde la app y no bloquean la publicación. Se irán cuando las
  librerías las retiren.
- Test nuevo: `__tests__/androidRelease.test.ts`.
- Nativo: hace falta build nueva (commit con `[skip-ota]`).

## 2026-12-09 23:58 — OTA en segundo plano con la app cerrada (preparado, sin mergear)

Rama `claude/project-thread-m836a8`. Tarea `expo-background-task`
(`services/backgroundOta.ts`) que cada ~6 h (a criterio del sistema) comprueba y
descarga la OTA sin aplicarla. Dependencias nativas nuevas: hace falta build
nativo y `[skip-ota]` al mergear. Pendiente en `TODO.md`.

## 2026-12-09 17:50 — Editor de capturas y banners de las tiendas

- **`store-assets/`**: editor (Next.js, de la skill
  `ParthJadhav/app-store-screenshots`) con el carrusel de la App Store ya
  montado: 5 capturas de iPhone y 5 de iPad, en tinta y ámbar, con los
  titulares en español. También sirve para Google Play (móvil, tabletas,
  feature graphic) y los banners horizontales nuevos de Apple. Cómo se usa:
  `store-assets/LEEME.md`.
- Es un proyecto aparte: lo ignoran ESLint, oxfmt, Jest, Metro, Tailwind
  (`@source not`) y EAS (`.easignore`). La app no cambia.

## 2026-12-09 14:50 — Puesta a punto para la primera build de producción

- **Lint a cero en todo el repo** (`npx eslint .`: 0 errores, 0 warnings;
  antes 10 errores y 28 warnings). Sin `eslint-disable` nuevos: se han
  quitado cinco viejos. Cómo se arregla cada caso: `docs/desarrollo/WARNINGS.md`.
- **`SelectedSongsScreen` partida** (1838 → 723 líneas, sin cambiar lo que
  hace): tipos, catálogo de la playlist, texto para compartir, ficheros
  `.mcm`/PDF, acciones de la nube y del coro, parámetros de los enlaces y el
  menú «⋯» en `screens/selected-songs/`; estado vacío, modal de exportar y
  menú contextual en `components/playlist/`. Los efectos de «solo al montar»
  usan `useEffectEvent` (React 19.3).
- **`SongListScreen` partida** (1141 → 820): datos y estilos en
  `screens/song-list/`.
- **Dependencias al día** con lo que pide Expo 58 (`expo install --check` en
  verde): `expo` 58.1.2, `expo-file-system` 58.0.17, `expo-router` 58.0.35,
  `expo-status-bar` 58.0.6, `react-native-screens` 4.31.0, y parches dentro
  de rango (Babel, tipos, Testing Library, lint-staged,
  `react-native-audio-api` 1.0.2, `react-native-qrcode-svg`, uniwind).
  `react-test-renderer` fijado a 19.3.0, igual que `react` (Expo lo fija).
  `npm audit fix` sin cambios rompedores. `expo-doctor`: 20/20 (se excluye
  del aviso de la «New Architecture» a `react-native-tcp-socket`, la wifi del
  coro, que ya funciona en las builds).
- Semilla del catálogo regenerada: 288 canciones.

## 2026-12-09 14:30 — «Soy administrador»: mensajes claros cuando falla

- Si el servidor aún no está montado (la función `claimCantoralAdmin` sin
  desplegar o el inicio de sesión anónimo sin activar), dice «La comprobación
  de códigos aún no está activada en el servidor» en vez de «No se pudo
  comprobar. Inténtalo luego».
- Cada aviso lleva icono; en rojo solo el código mal puesto y el exceso de
  intentos, y en gris lo de la red o el servidor. Lo vigila
  `__tests__/useAdminStatus.test.ts`.
- Venía de otra sesión del 7/12 que se quedó sin fusionar; se integra ahora.

## 2026-12-09 13:56 — El iPhone gira en la canción y en el mando

- **Girar el móvil solo donde sirve**: la canción, su pantalla completa y
  el modo mando dejan girar el iPhone; el resto de la app sigue fija en
  vertical (`utils/orientation.ts`, `hooks/useAllowRotation.ts`; retenciones
  con cuenta, al salir de la pantalla se vuelve a vertical). El iPad gira
  como siempre en todas partes.
- **Letra en horizontal**: con la pantalla baja (`isShort`, < 560 de alto)
  la hoja no se pagina (antes salían «1 / 22» páginas diminutas) y entra
  sola en «Solo la letra», sin tocar el ajuste guardado; la píldora saca los
  menús mientras siga girado.
- **Dependencia nueva**: `expo-screen-orientation` (~58.0.4), `app.json` →
  `orientation: default` con el plugin fijando vertical al arrancar.
  **Requiere build nativa** (sin OTA hasta entonces).

## 2026-12-09 13:12 — Modo mando: dirigir desde otro aparato, y menos directo encima de la letra

- **Modo mando** (`components/live/LiveMando.tsx`): botón ⤢ junto a la ✕
  de la consola del Atril. La consola («En esta canción», avisos a todos,
  «Ahora hacemos…», cuenta atrás, quién está) y la Lista (saltar, ordenar,
  meter otra) a pantalla completa, sin la letra, con ‹ Ahora · Siguiente ›
  abajo a 56 pt y la pantalla siempre encendida. iPad en vertical u
  horizontal y móvil en horizontal: dos columnas; móvil en vertical:
  «Directo | Lista» (`utils/liveMando.ts`). Pensado para un iPad con la
  letra («Solo la letra», siguiendo) y otro aparato para mandar.
- **Fuera el 📣 de la letra** de quien dirige: la cinta de avisos de un
  toque solo sale si se enciende **«Cinta de avisos en la letra»** en la
  consola (`LivePrefs.avisosRibbon`, apagada de serie).
- **La fila del directo se pliega sola** (`hooks/useLiveRowFold.ts`):
  «● 12 te siguen · wifi» (o «Sigues a Ana») empieza abierta y al minuto
  queda en una píldora «● 👥 12» a la izquierda; se abre tocándola. Sigue
  plegada al pasar de canción. ‹ › a la derecha, como estaban.

## 2026-12-09 12:00 — Material: sitios nuevos y cambiar el nombre de un sitio (vuelve a aplicarse)

- **«Nuevo sitio»** al final de la lista del material (y en la pantalla
  vacía): pides el nombre y se abre «Añadir a la lista» con ese sitio ya
  elegido. Antes no había forma clara de crear otro sitio.
- **«Cambiar el nombre del sitio»** en el «⋯» de cada sitio: cambia en
  todas sus cosas; si el nombre ya existe, se juntan los dos.
- El sitio sigue siendo el campo `site` de cada cosa: sin datos nuevos en
  Firebase (`renameSite`, `withSite` en `services/montaje/model.ts`; hoja
  `components/montaje/SiteNameSheet.tsx`). Tests:
  `__tests__/montajeModel.test.ts`.
- Solo en `main`: sin OTA todavía (decisión del usuario, 09/12/2026).

## 2026-12-09 12:00 — «¿Qué tocas?»: un instrumento y la hoja lista, también dentro de cada canción

- **Elegir instrumento deja la hoja preparada** (`utils/instrumentPresets.ts`):
  voz y batería, solo letra; guitarra y teclado, con cejilla; bajo, tono
  real (se puede cambiar); violín y vientos, tono real siempre y, si
  transportan, ya transportados (trompeta, clarinete y saxo tenor en Si♭,
  saxo alto en Mi♭; «Afinado en» para cambiarlo). Sustituye en Ajustes a
  «¿Qué tocas?» + «Cejilla» + «Mi instrumento está en», que iban por
  separado. Lo de antes se entiende solo (sin migrar nada).
- **Dentro de cada canción, en Tono y cejilla**, una tarjeta «Tú»: lo que
  ves («Ves DO»), tu instrumento con «Cambiar» que despliega, y «Con
  cejilla / Tono real» a un toque si la canción lleva cejilla.
- **El onboarding empieza por «¿Qué tocas?»** (antes «¿Tocas o cantas?») y
  la canción de muestra ya se ve como la verá tu instrumento.
- Ajustes: «¿Qué tocas?» va en su propio bloque, antes de «Directo».

## 2026-12-09 10:00 — Hojas nativas, segunda vuelta: TrueSheet

- Las hojas del sistema de la build 6 (`@expo/ui`) fallaban en el móvil:
  **«Un apunte» no abría nada**, **arrastrar el contenido hacia abajo no
  cerraba la hoja** y **añadir una partitura o un apunte dejaba la app
  bloqueada**. Se cambian por **TrueSheet**
  (`@lodev09/react-native-true-sheet` 4.2): la hoja de UIKit
  (`UISheetPresentationController`) en iOS y la de Material en Android, que
  presenta encima de lo que haya y espera sola a que se vaya la anterior
  (fuera la cola `sheetQueue`).
- **Bajar la lista estando arriba del todo baja la hoja**, como en
  cualquier hoja del sistema: las hojas usan `SheetScrollView`
  (`components/sheet/sheetScroll.tsx`) en vez de `ScrollView`.
- Dependencias: **sale `@expo/ui`, entra `@lodev09/react-native-true-sheet`
  ^4.2.1** (nativa: necesita build). Perfil de EAS nuevo `simulator` para
  probar en el simulador antes de mandar a TestFlight.

## 2026-12-08 23:30 — Hojas nativas del sistema y el apunte que no se abría

- **Todas las hojas de abajo son ahora las del sistema** en iOS y Android
  (usuario e Izan: «no se deslizan bien, tienen que ser nativas»). La
  `BottomSheet` compartida —la usan ~50 hojas: Ajustes, apuntes, menú del
  toque largo, tono, letra y vista, directo, coro, montaje…— presenta la
  `sheet` de SwiftUI en iOS y la `ModalBottomSheet` de Material 3 en
  Android (`@expo/ui`, `components/sheet/`): asa, arrastre arriba y abajo,
  alto según el contenido, cierre al bajarla, tocar fuera o con el atrás de
  Android, y en iPad la hoja centrada del sistema. Por dentro, el mismo
  contenido y la misma cabecera de siempre; ninguna hoja ha cambiado.
- **Encadenar hojas ya no falla en iOS** (`sheetQueue`): «cierra esta y abre
  aquella» espera a que el sistema confirme que la primera se ha ido. Era
  el fallo de **mantener pulsado → «Un apunte»** y de **la lista de apuntes
  → tocar uno**, que no sacaban ninguna hoja. La lista de apuntes además
  abre el apunte en `onCloseComplete` (arregla también la hoja de siempre).
- En el Atril por páginas (iPad), **tocar un apunte o una partitura ya no
  pasa de página** (zona espejo, `utils/songSheetLayout.ts`).
- En web, y en una app sin la build nueva (si le llega una OTA antes), sigue
  la hoja de siempre: se decide por si el módulo nativo está.
- Dependencia nueva: **`@expo/ui` ~58.1.0** (nativa: necesita build).

## 2026-12-08 22:40 — Letra para el público: `/letra`, con QR, nieve y luces

- **Nueva página web `/letra?c=<clave>`** (`app/letra.tsx`,
  `screens/PublicLyricsScreen.tsx`): la gente de la calle escanea un QR y ve
  en su móvil la letra de lo que suena, grande y sin acordes, sin tocar
  nada. Cambia sola con cada canción; si quien dirige marca «Ahora:
  Estribillo», se resalta y se lleva a la vista. Se puede mirar **una
  canción arriba y una abajo** («Antes sonó…» / «Después va…») y volver a lo
  que suena; nada más: sin barras, menús ni salidas al resto de la app (en
  `/letra` tampoco salen el «instala», la paleta de comandos ni los avisos
  del cantoral). La pantalla no se apaga mientras se lee.
- **`/letra` a secas** sigue al directo del evento (`event.liveKey` de
  `songs/cantoralConfig`): un cartel impreso vale aunque cambie la clave.
- **QR para el público** en la hoja «Directo» de quien dirige (solo si el
  directo va por la nube), y «Compartir la letra para el público».
- **Nieve y guirnalda de luces** (web, CSS puro): de serie en modo Navidad o
  del 1/12 al 6/1; quien mira lo apaga con el ❄ (se recuerda) y el flag
  remoto `publicFx` (`auto` · `on` · `off`) lo fuerza para todos. Con
  «reducir movimiento», ni nieve ni parpadeo.
- Datos: **solo lectura** de `choirSessions/<clave>/state`, `current` y
  `expiresAt` (`watchPublicLive` en `services/live/cloud.ts`): ni el nodo
  entero ni presencia, para que puedan mirar cientos de móviles.
- Preparado para unas diapositivas 16:9: la vista sale de
  `services/live/publicView.ts` y la letra, ya partida, de `lyricSlides`
  (`utils/publicLyrics.ts`). Ficha: `docs/funcionalidades/LETRA_PUBLICO.md`.

## 2026-12-08 13:50 — La letra ya no parpadea en el iPad y «Letra y vista» se desplaza

- **Letra que parpadeaba o no salía** (iPad, con columnas o páginas solas a
  ciertos tamaños de letra; el Himno de los Villancicos Solidarios se quedaba
  en blanco): al pasar la hoja a páginas solas cambiaba si se podía deslizar
  entre canciones, y el detalle metía o sacaba la letra del
  `GestureDetector`. Eso cambia el árbol: React **desmontaba y volvía a montar
  el WebView**, la hoja recargada avisaba otra vez de sus páginas (primero
  «1», luego «3»), volvía a cambiar el deslizar… y así en bucle. Ahora la
  letra va siempre dentro del detector (el gesto se apaga con
  `.enabled(canSwipe)`), la hoja solo avisa del resultado final de cada
  maquetación (`sheet-pages`, sin el estado de paso), el mismo aviso no
  vuelve a pintar la pantalla, un `resize` sin cambio de tamaño no
  remaqueta y, al pasar a páginas, la hoja vuelve arriba.
- **«Letra y vista» no se podía desplazar** en el iPad (con columnas, tema,
  estribillo… no cabe en horizontal y se cortaba por abajo). Su contenido va
  ahora en `SheetScroll` (`components/ui/SheetScroll.tsx`), un `ScrollView`
  con el alto que deja la hoja: si cabe se ve igual, si no se desplaza. Lo
  llevan también «Tono y cejilla» y «Compartir un informe».
- Tests: `songSheetPagesNotify.dom`, `songSheetRemountGuard`,
  `sheetScroll`.

## 2026-12-07 20:30 — Partituras: compases por renglón según el ancho y barras solas en el teclado

- La hoja reparte la partitura en 2 compases por renglón en el móvil, 3 en
  tablet o apaisado y 4 a partir de ahí (antes, 4 siempre: en un teléfono
  salía apelotonada). Igual en la partitura en grande (`abcViewerHtml`).
- El teclado de la partitura escribe en 4/4 (`M:4/4` en la cabecera) y pone
  la barra solo al completar cada compás; ⌫ la quita con la nota. Sin
  compases (como en «Ya es Navidad»), abcjs no puede partir la línea y todo
  cabía en un renglón. Las partituras sin `M:` se escriben como antes.

## 2026-12-07 19:40 — Partituras en el móvil: solo en su sitio, teclado con figuras y sonido en silencio

- **Alerta al editar Feliz Navidad** (solo nativo, donde se usa el editor de
  texto): el revisor tomaba el `|]` de fin de pieza de una partitura ABC por
  un «]» sin abrir. Lo de dentro de `{start_of_abc}`…`{end_of_abc}` (y
  `tab`/`grid`, también `{soa}`/`{eoa}`) ya no se revisa y se pinta en su
  color (`utils/chordProLint.ts`, `tokenizeBody`).
- **Teclado de la partitura** (`AbcComposerSheet`): la hoja hace scroll; las
  figuras (semicorchea … redonda) van dibujadas con SVG (`NoteGlyph`) en vez
  de los caracteres musicales de Unicode que iOS pintaba como «???», con el
  nombre de la elegida debajo; cada tecla suena; y además de Intro y Final,
  **Solo**: la partitura va justo antes de la línea que se elija
  (`placeAbcBlock(…, 'here', line)`, `lyricLines`).
- **«Una partitura aquí (un solo)»** en el toque largo de la hoja para el
  admin, junto a apunte y arreglo: abre el teclado con el solo ya colocado
  en esa línea, se pinta al momento y se propone a `songs/ediciones` como un
  arreglo (`hooks/useScoreEditor.tsx`, `proposeSongEdit`).
- **Sin menú de copiar/pegar de iOS** al dejar pulsada una línea con los
  apuntes activos: el toque largo es para el apunte (`[data-line]` sin
  selección). Copiar la letra sigue en «…», ahora sin las notas de las
  partituras (`utils/plainLyrics.ts`).
- **Suena con el móvil en silencio**: ▶ Escuchar y las teclas usan la
  sesión de audio de reproducción (`navigator.audioSession` en iOS 17+ y un
  audio mudo en bucle antes), no la de avisos (`ABC_PLAYBACK_SESSION_JS`).
- Para MCM App: `docs/DIVERGENCIAS.md` DIV-028.

## 2026-12-07 01:02 — Formato: Prettier → oxfmt

- El formateador es **oxfmt** (`.oxfmtrc.json`, mismas opciones que el
  `.prettierrc`). Fuera `prettier` y `eslint-plugin-prettier`: el formato
  ya no va dentro de ESLint, lo comprueba `npm run lint` al final con
  `oxfmt --check` (en ~0,1 s). `npm run lint` baja de ~19 s a ~15 s.
- `npm run format` y `lint-staged` usan oxfmt; `build:abcjs` formatea el
  módulo generado con la API de oxfmt.
- Reformateados 17 ficheros: casi todo, tipos de unión uno por línea. Sin
  cambios de comportamiento. Para MCM App: `docs/DIVERGENCIAS.md` DIV-027.

## 2026-12-07 00:30 — Deshecho: sitios nuevos y renombrar sitios del material

- Se quita lo añadido en la entrada anterior («Nuevo sitio» y «Cambiar el
  nombre del sitio»), a petición del usuario. El material vuelve a como
  estaba tras la nota rápida.

## 2026-12-06 21:55 — Material: la nota rápida se guarda y sale en la lista

- **La nota de una cosa del material no se guardaba** si después no se
  tocaba un estado: escrita en algo pendiente y cerrada la hoja, se perdía.
  Ahora se guarda al cerrar la hoja (fondo, arrastre o «Hecho» del teclado)
  y sale en pequeño debajo del nombre en la lista
  (`components/montaje/ItemSheet.tsx`).
- Una cosa pendiente puede tener nota: se guarda como marca `pending`
  (`services/montaje/model.ts`, `nextMark`), que sigue contando como
  pendiente. Marcar con el check de la fila, en bloque o «Dejarlo
  pendiente» ya no borra la nota; vaciar el campo sí. Tests:
  `__tests__/montajeModel.test.ts`.

## 2026-12-06 21:35 — El scroll de Ajustes y el «Equipo técnico» llegan al modo alpha

- **El arreglo estaba hecho pero no llegaba al canal alpha.** Al igualar
  `preview` con `production` (06/12), la OTA de `preview` se **saltó** sin
  avisar: el guard de nativo vio commits `[skip-ota]` (Expo 58.1, icono) en
  el rango, aunque ese nativo ya está en el binario de tienda. Quien tenía
  el modo alpha seguía con el JS del 04/12: Ajustes sin scroll y sin
  «Equipo técnico» en el «⋯».
- **Para que no vuelva a pasar** (`.github/workflows/ota-preview.yml`): si
  lo nativo del commit es idéntico al de `production`, se publica. Y una OTA
  saltada deja un aviso visible en el run (también en `ota-production.yml`).
  Doc: `docs/desarrollo/OTA.md`.
- Sale OTA a `preview` **y** a `production` (petición del usuario).

## 2026-12-05 22:20 — Las hojas con scroll vuelven a bajar en iOS (Ajustes)

- **Ajustes seguía sin bajar.** La causa no era Ajustes sino la hoja base
  (`components/BottomSheet.tsx`): su contenedor del contenido se quedaba
  todos los toques (`onStartShouldSetResponder`), y en iOS React Native
  desactiva el scroll de un `ScrollView` cuando quien tiene el toque es un
  antepasado suyo. Solo se podía bajar empezando el gesto encima de un
  botón. Ahora eso solo pasa en web (`contentClaimsTouch`). Arregla también
  el resto de hojas con scroll (montaje, apuntes, directo…). Test:
  `__tests__/bottomSheetPlatform.test.ts`.

## 2026-12-05 21:55 — Montaje: el material vacío ya no se mete bajo la cabecera

- En iOS la cabecera del cantoral es transparente y el estado «Aún no hay
  material» era un `View` suelto: se pintaba por debajo de ella (el título
  pisaba el icono y la fecha del montaje quedaba bajo la isla) y sin margen
  a los lados. Ahora va en un `ScrollView` con `contentInsetAdjustmentBehavior`,
  como el resto (`components/montaje/MaterialView.tsx`). Revisadas las demás
  pantallas del cantoral: o van en un scroll con ese inset o están centradas.

## 2026-12-05 21:30 — Ajustes con scroll, modo alpha a la vista y Equipo técnico en el «⋯»

- **Ajustes ya se puede deslizar** (`components/AjustesSheet.tsx`): la hoja
  no tenía scroll y lo de abajo quedaba inalcanzable.
- **«Equipo técnico» pasa al «⋯» de Inicio** (junto a Afinador), fuera de
  Ajustes (`screens/CategoriesScreen.tsx`). Sigue pidiendo su contraseña.
- **Modo alpha**: el interruptor «Recibir las versiones de prueba» está
  siempre a la vista en Ajustes (antes, pulsación larga en la versión). Con
  él encendido sale un indicador «Alpha · versión · OTA» en Inicio
  (`components/AlphaBadge.tsx`) y el pie de Ajustes añade «· alpha».

## 2026-12-05 20:49 — Avisar de un fallo desde la línea y cuenta atrás en la Lista

- **Avisar de un fallo desde la línea** (`11` §1): el apunte nuevo de una
  línea (toque largo) trae «¿Está mal la canción? Avisa del fallo». Abre el
  aviso de siempre (`songs/fallitos`) con la línea citada y «Acorde · Letra
  · Otra cosa»; contarlo es opcional. Al Panel le llega en `description`
  («Acorde · en «Alzad las puertas»: es un Sol») y, aparte, `line`,
  `lineText` y `kind` (`utils/lineFault.ts`, `components/ReportBugsModal.tsx`,
  `components/apuntes/ApunteSheet.tsx`). La hoja del aviso se abre al
  acabar de cerrarse la del apunte (iOS no enseña dos a la vez).
- **Cuenta atrás en la cabecera de la Lista** (`08` §1): «Cambio de bloque
  en 12:40 · 59 de 60 min» mientras hay una cuenta atrás en el directo y la
  Lista es la del directo. Solo esa línea late cada segundo
  (`components/song-detail/SetlistPanel.tsx`).

## 2026-12-05 15:45 — Corregir los acordes desde la hoja

- **Edición rápida** (`11` §1): a quien es admin, el toque largo en una
  línea de la hoja le ofrece ahora, lo primero, **«Corregir los acordes»**.
  Abre el editor en Acordes con esa línea marcada y a la vista: tocar la
  letra pone un acorde, arrastrar lo mueve, «Guardar» y listo
  (`components/apuntes/useSongApuntes.tsx`, `screens/SongEditorScreen.tsx`,
  `components/song-editor/ChordGrid.tsx`, `utils/songEditorFocus.ts`).
- El editor acepta `line` en la ruta (la línea del ChordPro, como la marca
  la hoja con `data-line`). Test: `__tests__/quickChordEdit.test.tsx`.

## 2026-12-05 14:04 — Atril más limpio, salir del directo y contraseña de edición con caducidad

- **Barra de abajo del Atril** (`components/SongControls.tsx`): orden lógico
  (transportar · apuntes · tamaño de letra · «Solo la letra» · afinador · ⋯). «Solo la
  letra: quitar los menús» pasa a la barra (se quita el botón de arriba);
  «Ocultar acordes» y «Pantalla completa (atril)» pasan al ⋯. Se quita el
  difuminado de los bordes, que en el iPhone apagaba botones al deslizar la
  barra (`components/ui/BottomBar.tsx`).
- **⏮ ⏭ solo en una lista** (repertorio, playlist o directo) y con el mismo
  icono los dos (`components/song-detail/useAtril.tsx`).
- **Deslizar entre canciones mueve solo la letra**, más rápido; las barras se
  quedan quietas (`screens/SongDetailScreen.tsx`).
- **Hojas con teclado (iOS 26)**: la banda transparente del teclado ya no deja
  ver lo de detrás (`components/BottomSheet.tsx`). **Equipo base**: el aviso
  ya no queda debajo de la cabecera.
- **Salir del directo** (`hooks/useLeaveLive.ts`): «Terminar el directo»,
  «Dejar de dirigir» o «Dejar de seguir», igual en la banda de Inicio, en la
  tarjeta del evento (enlace discreto) y al final de la consola del maestro.
  Quien dirige confirma.
- **Contraseña de edición con caducidad** (`functions/`): la huella va en
  `/_config/cantoral/adminCodeHashes/<id>` (nadie la lee) y el nombre y la
  caducidad en `/_config/cantoral/adminCodes/<id>`, para ponerla desde MCM
  Panel. Nueva función `expireCantoralAdmins` (cada hora) que quita la marca
  a quien entró con un código caducado o borrado. El **código para dirigir
  el evento** también hace administrador, hasta el final del día siguiente al
  evento. Guardada la huella de «coco» (sin caducidad). Reglas en `mcmapp`
  (sin desplegar). Funciones sin desplegar.

## 2026-12-05 09:20 — Equipo técnico: material y montaje, con informes en PDF

- **Área nueva** para el equipo técnico (`10-material-y-montaje.md` §0):
  Ajustes → «Equipo técnico», con la contraseña «cocos» (se recuerda en el
  móvil y se cambia desde `songs/cantoralConfig` con `techKeyHash`).
- **Montajes** (`screens/MontajesScreen.tsx`): cada bolo con su fecha, su
  sitio y cómo va; duplicar para el año que viene («… 2026» → «… 2027»: el
  material, los equipos con sus funciones y las tareas, sin personas ni
  marcas), archivar y borrar.
- **Un montaje** (`screens/MontajeScreen.tsx`), con barra Material ·
  Equipos · Panel · Docs:
  - **Material** por sitio: check enorme (un toque = cogido), «Cogí 3 de
    4», «No se lleva», «No lo encuentro» siempre en `danger` y arriba,
    notas rápidas, quién marcó (iniciales), «Solo lo que falta», marcar
    varias a la vez (mantener una fila) o todo un sitio, «Añadir algo que
    también he cogido» y la vuelta (recoger lo que se llevó).
  - **Equipos**: personas (autocompletado con las de otros montajes),
    funciones y tareas de montaje y desmontaje; «Tu equipo» primero si tu
    nombre del coro está en él.
  - **Panel** legible a un metro: el material y cada equipo con su % y su
    estado (sin empezar, le falta mucho, va justo, va bien, terminado).
  - **Docs**: enlaces (rider, Drive…) y notas.
- **Informes en PDF** para WhatsApp (`services/montaje/report.ts`): todo el
  montaje, lo que falta, la lista de material con casillas y equipos y
  tareas; y el material en **CSV**. Importar el material de un CSV (fichero
  o pegado de una hoja de cálculo).
- **Sin red**: copia en el móvil y cola de cambios que se manda en una sola
  escritura al volver la conexión; si dos marcan lo mismo, gana la marca más
  nueva.
- **Datos**: nodo nuevo `montajes` (`lista` y `datos/<id>`); la regla va en
  `mcmapp`. El guardarraíl lo deja escribir solo desde
  `services/montaje/firebase.ts`.
- `BottomBar`: la tira ya no tiembla en web cuando desliza (la medida y el
  hueco se perseguían en décimas de píxel).

## 2026-12-05 01:55 — Consola del maestro: Maestros, Equipo base y el bloque

- **Maestros** en la consola (`LiveConsolePanel`): quién dirige, por orden de
  llegada, con tu nombre marcado («David (tú) · Ana · otro»). El contexto del
  directo expone `masters` (`utils/liveConsole.ts → liveMasters`).
- **Equipo base**: quién sirve la wifi del coro («Este dispositivo · no lo
  bloquees», «Otro dispositivo», o «Nadie» en rojo si el directo iba por la
  wifi y no hay servidor); tocarlo abre el modo equipo base. Sin wifi en el
  directo, no sale.
- La fila del maestro en el móvil dice por dónde te siguen («34 wifi · 4
  nube») en vez de por dónde vas tú, en cuanto te sigue alguien.
- La **Lista** de un bloque lleva su hora y cuánto suma: «3 de 24 ·
  10:00–11:00», «59 de 60 min».

## 2026-12-05 01:50 — Inicio de Navidad como la maqueta

- **Una sola tarjeta del evento** (`components/home/HomeSections.tsx`): si
  estás dentro de su directo ya no sale aparte «Tu directo»; la tarjeta dice
  lo que se sabe («● Diriges · 38 te siguen», «● Estás dentro · sigues a
  David», «● En directo · dirige David») y su botón pasa de «Unirme al
  directo» a «Volver al directo», que lleva a la canción que suena
  (`hooks/useOpenLiveNow.ts`, el mismo de la banda del directo). Cuántos
  siguen solo lo ve quien dirige: a los demás no se les inventa la cifra.
- **Wifi del coro** en la tarjeta si el evento va por la red local («Wifi del
  coro · sin internet, solo hace falta eso»); quien dirige ve «34 por la wifi
  del coro · 4 por la nube».
- **«Bloques de hoy»**: los bloques salen de la tarjeta a un carrusel, con su
  hora, el que está «EN CURSO» con borde ámbar y los pasados apagados; se abre
  por el que toca (`utils/eventBlocks.ts`). En curso es el que ha cargado
  quien dirige si estás dentro; si no, el de la hora (solo el día del evento).
- **Datos**: `songs/packs/<id>/start` (`HH:MM`), **opcional y nuevo**: la
  hora de cada bloque (`parsePacks`). Sin él, «BLOQUE 2». MCM App lo ignora.
- **Chips de subcategoría** bajo la fila de Navidad («⭐ Clásicos · ✨
  Actuales · …», sin la palabra que comparten): un toque abre la lista ya
  filtrada (`SongsList` con `sub`). La lista usa los mismos chips
  (`components/ui/FilterChip.tsx`: 36 pt que se tocan como 44, texto de 14;
  antes eran de 12 y sin área mínima).
- El punto de «en directo» con halo es una pieza (`components/live/LiveDot.tsx`)
  y la banda del directo pasa su segunda línea a 13 (el mínimo para leer).

## 2026-12-05 01:36 — Barra del Atril que se desliza y banda del directo nueva

- **Barra de la canción** (`components/ui/BottomBar.tsx`): si los botones no
  caben, **se desliza de lado**; el botón que asoma por el borde se desvanece
  y el hueco se reparte para que siempre asome uno por la mitad (si no, no se
  notaba que había más). El «⋯» y la consola del directo se quedan quietos al
  final (`pin`). Con un botón `grow` (iPad) la barra es la de siempre.
- **Tono y cejilla sin palabras**: icono con una insignia («+5», o «C2» si
  solo cambia la cejilla); antes «Tono y cejilla · +5 · C2» se comía media
  barra y empujaba fuera el resto. Insignias nuevas (`badge`) también en
  Apuntes (cuántos hay).
- **A la barra lo frecuente**: acordes (mostrar/ocultar), apuntes y pantalla
  completa salen del menú «⋯», que se queda con lo de vez en cuando (plegar
  estribillos, arreglos, notación, copiar, solo la letra, imprimir, editar,
  reportar) y con los colores de la casa (antes blanco y azul de MCM App).
- **Quien dirige en el móvil** ya no tiene ‹ › dos veces (fila del directo a
  56 pt y barra); la consola del directo cambia el 📣 (que es el de los
  avisos de un toque) por su propio icono.
- **Banda del directo** (`components/live/LiveBanner.tsx`, sustituye a
  `ChoirSessionBanner`): en el repertorio, discreta y con el idioma del
  directo: «● Diriges · Ensayos 2026 / Ahora: Feliz Navidad · 12 te siguen»
  o «Sigues a David». Fuera la clave del directo (`ensayos-2026`), el «Tono:
  original», el QR y compartir (a un directo se entra eligiendo el coro o el
  evento). Tocarla lleva a la canción que suena; ✕ termina (con
  confirmación) o deja de seguir. Token nuevo `liveSoft` (halo del punto).
- Tests: `bottomBar.test.tsx` (deslizar, desvanecer, `peekGap`, `pin`,
  insignia del tono) y `liveBanner.test.ts`.

## 2026-12-04 18:15 — Versiones al día para la build (Expo 58.1)

- **Dependencias** a lo que pide el SDK 58 (`expo install --fix`): `expo`
  58.1.1, `expo-router`, `expo-updates`, `expo-splash-screen`,
  `expo-dev-client`, `expo-file-system`, `expo-glass-effect`, `expo-network`,
  `expo-sharing`, `@sentry/react-native` 8.28.1 y `jest-expo`. Solo parches
  dentro del SDK, pero tocan código nativo: necesita build.
- **Semilla del catálogo** regenerada (275 canciones).
- La versión de la app sigue en `1.0.0` (primera de la tienda; el número de
  build lo sube EAS solo, `appVersionSource: remote`) y la `runtimeVersion`
  en `1.0.0`.
- `prebuild` de iOS y Android comprobado sin errores; `expo-doctor` 18/20
  (queda `react-native-tcp-socket`, sin marcar para la arquitectura nueva en
  el directorio de RN, que ya iba así).

## 2026-12-04 17:09 — Icono definitivo: la C de seis cuerdas en ámbar sobre tinta

- **Icono nuevo** (D-06): una C de Cantoral hecha de seis cuerdas, del ámbar
  oscuro de los acordes a la crema del texto, sobre la tinta de la app
  (`#0D0C0A`, paleta «Ámbar 1»). Versiones iOS clara, oscura y tintada
  (`ios.icon`), adaptativo de Android con fondo, primer plano y monocromo,
  iconos web y PWA (con `maskable`) y favicon con un corte de tres cuerdas
  para tamaños pequeños.
- **Splash** con el símbolo sobre la misma tinta, igual en claro y oscuro
  (fuera `splash-icon-light.png` y `splash-icon-dark.png`).
- Sustituye al Azul 3 que estuvo unas horas en `main` y no llegó a ninguna
  build; se rehace con `python3 docs/icono/final/src/kit.py azul3`.
- Maestros, generador (con las dos paletas) y lámina de pruebas en
  `docs/icono/final/`; las otras ideas (A Coro, B Fogata, D Pájaro y todas las
  paletas) en `docs/icono/libre/`, con cómo recuperarlas
  (`docs/icono/README.md`).
- **Nativo**: necesita build (el icono y el splash no viajan por OTA).

## 2026-12-04 16:03 — Repaso del día: arreglos del directo y de las partituras

- Si la letra de la canción cambia mientras suena (una partitura que llega),
  quien dirige ya **no vuelve al tono original** (y con él todo el coro):
  se conservan el tono y la cejilla. Solo se reinician al cambiar de canción.
- Dirigir un evento la primera vez en iPhone (con la nota de «Red local»):
  se espera unos segundos a encontrar el directo de la wifi del coro antes de
  decidir; antes se abría un segundo directo en vez de unirse al que sonaba.
- Quien sigue con una partitura abierta en grande: si quien dirige pasa a
  otra canción, se cierra sola.
- «Grabar» en la partitura: el micrófono no se queda encendido con dos
  toques seguidos ni al cerrar la hoja mientras se abre (y se puede cancelar).
- Un cantoral de la nube rechazado (vacío o a medias) no se vuelve a bajar
  en cada aviso.
- Quien dirige con la hoja en páginas: tocar un apunte vuelve a abrirlo (el
  doble toque de «estamos aquí» se lo comía).
- «Si diriges, pasa de sección» también en pantalla completa y con los
  pedales que mandan teclas (web).
- Partituras: lo abierto o plegado a mano se recuerda por partitura (antes
  por posición: al meter una nueva delante, se movía a otra).
- «Grabar»: una nota repetida con un respiro corto salen dos notas (antes
  una larga); en menor, la sensible va con sostenido (Do♯ en Re menor, no
  Re♭); se entiende «Re menor», «Sol#» o «Dmix» como tono de la canción.

## 2026-12-04 15:47 — Lo que alguien guarda en el cantoral llega a todos al momento

- Con la app abierta, se escucha la versión del cantoral (`songs/updatedAt`,
  un número): en cuanto se publica algo nuevo (p. ej. la partitura que ha
  añadido una trompeta) se baja ya, sin esperar a los 15 min.
- Una canción abierta desde una lista (categoría, repertorio) se pone al día
  sola con la letra nueva; antes seguía con la copia de cuando se abrió.
- En un directo, si la letra de la canción que suena cambia (lo que el
  líder acaba de guardar, o lo que llega de otro), el líder la vuelve a
  mandar y quien sigue la ve sin tocar nada (`hooks/useLiveSongPublish.ts`).
  De paso: en pantalla completa, volver a la canción con la que se entró
  también avisa a quien sigue (antes no).

## 2026-12-04 15:40 — Partituras desde el editor: teclado de piano y «Grabar»

- En el editor de canciones (pestaña Texto) hay un ayudante nuevo,
  «Partitura»: se elige instrumento (violín, trompeta, flauta…) y si va de
  intro o de final, y se escribe con un **teclado de piano** (duración +
  tecla, silencio, compás, borrar) o se **graba** tocando o tarareando (el
  micrófono del afinador; se pasa a notas cuadradas al tempo elegido).
- «Poner en la canción» mete el bloque `{start_of_abc: …}` en su sitio del
  `.cho`; al guardar, todos lo ven en la hoja.

## 2026-12-04 15:33 — Partitura en grande: cabe entera; acordes ES también en el PDF

- La partitura en grande se salía por la derecha (en horizontal se cortaba
  el último compás). Ahora se pinta a la medida de la pantalla, con notas
  más grandes, y se vuelve a pintar al girar.
- En el PDF, con notación ES, los acordes de la partitura salen como los de
  la letra («SOL», no «G»). El conversor (`ABC_CHORDS_JS`) pasa a
  `utils/songSheetAbc.ts` (zona espejo, DIV-011) para que lo usen la hoja y
  el PDF.

## 2026-12-04 15:31 — Partituras: ahora sí se pliegan (y horas del registro corregidas)

- **Arreglo**: las partituras de otros instrumentos no se plegaban en el
  móvil. abcjs pone `display: inline-block` en línea al pentagrama y la regla
  de plegar no lo podía; ahora va con `!important`. Visto en Chromium con la
  hoja de verdad (test nuevo `abcFoldRender.dom.test.ts`).
- Los acordes de la partitura en notación ES llevan `#` y `b` como los de la
  letra («FA#7», no «FA♯7»).
- Las entradas de hoy de este registro llevaban horas inventadas; corregidas
  con la hora de cada commit.

## 2026-12-04 11:44 — Marcas de empieza/solo: más palabras del cantoral real

- `utils/songLeads.ts` reconoce lo que de verdad se escribe en los
  comentarios del cantoral (repasados los 939 `.cho`): «GUIT», «trompetero»,
  «trompetista», «pianista», «violón», los emojis 🎺 🎻 🎹 🎸 🥁 🎷, y
  «Final» con instrumento cuenta como **cierra** (como la etiqueta «Violín ·
  Final» de las partituras del admin).

## 2026-12-04 11:42 — Tararear → ABC (el motor)

- `utils/abcFromPitch.ts`: de las lecturas de tono del afinador (una voz:
  trompeta, flauta, alguien tarareando) a una partitura ABC para revisar.
  Quita picos y rozamientos, junta lecturas en notas, las cuadra a
  semicorcheas del tempo y escribe con la armadura de la canción, las
  alteraciones de cada compás, barras según `M:` y ligaduras; solo figuras
  que existen (lo demás, en trozos ligados). Un test comprueba con abcjs que
  cualquier ritmo sale sin avisos. Aún sin botón en la app: falta decidir
  dónde (editor o apuntes; `TODO.md`, cola 4d).
- En el admin del cantoral (repo `mcmapp-cantoral`), pestaña 🎼 Partitura:
  **teclado de piano** para escribir la partitura tocando.

## 2026-12-04 11:36 — Directo: pasar de sección con el pedal

- Ajustes → Pedal → **«Si diriges, pasa de sección»** (apagado de serie):
  en directo, quien dirige marca «estamos aquí» en la sección siguiente o
  anterior con el pedal, igual que con el doble toque. Sin ninguna marcada,
  «siguiente» marca la primera; en la última, el pedal vuelve a pasar página
  (y de canción). `stepCue` en `utils/liveSections.ts`, `onStep` en
  `hooks/useSongPedal.ts`.

## 2026-12-04 11:33 — Partituras en el PDF

- El PDF de la playlist (y el de imprimir una canción) lleva las partituras
  ABC de cada canción, pintadas con abcjs en línea al cargar y en el tono de
  la canción (`data-tr`). abcjs solo entra si alguna canción trae partitura.
  Zona espejo (`utils/playlistPdfHtml.ts`), apuntado en DIV-011: vale igual
  para MCM App cuando pinte ABC.

## 2026-12-04 11:32 — Partituras: acordes en notación española

- Los acordes de las partituras (`"Am"` en el ABC) salen como los de la
  letra cuando la app está en notación ES («lam», «FA♯7/DO♯»), en la hoja,
  en la pantalla completa y en la partitura en grande; al volver a EN,
  vuelven. Se cambian en el dibujo ya hecho, sin tocar la hoja (zona espejo):
  `abcChordsScript` en `utils/abcParts.ts`.

## 2026-12-04 11:30 — Partituras: ▶ Escuchar

- En la partitura en grande, **▶ Escuchar** toca la parte (en el tono que
  se está viendo, transporte incluido) y **Despacio** la pone más lenta para
  aprenderla. Sin red y sin soundfont: un sintetizador sencillo con WebAudio
  sobre las notas que da abcjs (`ABC_PLAY_JS` en `utils/abcParts.ts`). Si el
  ABC no trae `Q:`, va a negra = 90.

## 2026-12-04 11:26 — Partituras por instrumento: la tuya abierta, las demás plegadas y en grande

- Las partituras ABC de la canción (`{start_of_abc: Violín · Intro}`, que ya
  se pintaban) se ven **por instrumento**: con «¿Qué tocas?» dicho, la de tu
  instrumento sale desplegada y las de los demás **plegadas** en una línea
  («🎻 Violín · Intro ▸»); un toque en la etiqueta las abre o cierra (y se
  respeta al transportar). Sin instrumento dicho, todas abiertas, como antes.
- **Tocar el pentagrama** lo abre **en grande** a pantalla entera (gira a
  horizontal), con **transportar ±** en la cabecera. Sin red (abcjs en
  línea). `components/song-sheet/AbcViewer.tsx`.
- La etiqueta de una partitura cuenta como marca de la canción («Violín ·
  Intro» antes de la letra = 🎻 empieza) y la consola de quien dirige dice
  «partitura» en ese instrumento.
- Las partituras llegan del cantoral en `contentMarkup` (`mcmapp-cantoral`,
  pestaña 🎼 Partitura del admin) sin esperar a MCM App.
- Todo fuera de la zona espejo: `utils/abcParts.ts`,
  `components/song-sheet/useAbcParts.tsx`, `useSheetExtras.tsx`.

## 2026-12-04 11:16 — Directo: «estamos aquí» con doble toque y parpadeo

- Quien **dirige**, en la canción que suena: **doble toque** en una sección
  de su hoja = «estamos aquí» (lo mismo que «Ahora hacemos…» de la consola,
  con el nombre de la sección o «Aquí»). Otro doble toque en la misma la
  quita. Un toque sigue siendo lo de siempre y el toque largo, un apunte. Con
  la hoja en páginas, el toque de pasar página espera 0,3 s por si es doble
  (solo a quien dirige). `hooks/useLiveCueTap.ts`, `liveCueTapScript`.
- La sección marcada **parpadea dos veces** al cambiar, en todos y en el
  propio maestro (confirmación de que ha salido), y se queda recuadrada como
  antes. `utils/liveSections.ts`; la hoja (zona espejo) no se toca.

## 2026-12-04 11:13 — Consola: qué instrumentos tienen parte propia en esta canción

- Arriba en la consola de quien dirige, **«En esta canción»**: una línea por
  instrumento con parte propia o con marca en la canción que suena
  («🎹 Teclados · DO · 2 siguen», «🎻 Cuerda · empieza · cierra»). Junta la
  parte (tono y cejilla de ese instrumento, ⚠ si suena distinto que
  «todos»), las marcas de empieza / solo / cierra (del `.cho` y los apuntes)
  y cuántos siguen ahora con ese instrumento. Solo lectura, sin botones
  nuevos; si la canción no tiene nada, no sale. Lógica pura en
  `utils/liveConsoleParts.ts`.

## 2026-12-04 11:11 — Nota antes del permiso de «Red local» de iOS

- **iOS, la primera vez**: antes de que salga el aviso de «Red local», una
  nota propia explica para qué es («seguir al maestro por la wifi del coro,
  aunque no haya internet; dale a Permitir»). En «Unirme» es una tarjeta con
  **Continuar** y hasta tocarla no se busca por la wifi; al dirigir («Dirigir»
  y el directo del evento) la nota está a la vista y vale con empezar. Se
  recuerda para siempre (`hooks/useLocalNetworkPrimer.ts`,
  `components/live/LocalNetworkPrimer.tsx`). Android y web, sin cambios.
- Si en «Cerca de ti» no aparece nada al rato, en iOS sale «¿No sale nada?
  Mira que MCM Cantoral tenga permiso de Red local» con **Abrir Ajustes**.

## 2026-12-04 10:20 — Canal alpha, páginas que vuelven al principio y OTA solo a production

- **Canal alpha** (como el Laboratorio Alpha de MCM App): Ajustes → mantener
  pulsada la versión del pie → «Recibir las versiones de prueba». Suscribe
  el dispositivo al canal `preview` de EAS Update en caliente
  (`setUpdateRequestHeadersOverride`), descarga lo último y ofrece
  «Reiniciar». Sin build nueva si el binario declara `expo-channel-name`.
  `services/previewChannel.ts`, `contexts/PreviewChannelContext.tsx`,
  `components/PreviewChannelSettings.tsx`.
- **Páginas en el Atril**: en la última página, tocar la insignia «6 / 6»
  vuelve a la primera (antes solo avanzaba).
- **OTA hasta la v1.0: solo a `production`** (`docs/desarrollo/OTA.md`).

## 2026-12-04 10:10 — Atril: cada uno ve su tono, segunda línea de la Lista y navegación en el móvil

- **Cada uno ve lo suyo** (`utils/songVoicing.ts`). Manda «para todos» (el
  tono y la cejilla del repertorio o de quien dirige) y cada aparato lo ve
  en lo suyo, en todas las canciones sin tocar nada: los instrumentos que no
  usan cejilla, en **tono real** (SOL C/5 → DO); el que **transporta**
  (Si♭ +2, Mi♭ −3, Fa +7), ya transportado. Ajustes → Directo: «Cejilla:
  Automático / Con cejilla / Tono real» y «Mi instrumento está en».
- **Lo de un instrumento en una canción** («el piano, en DO»): en «Tono y
  cejilla» sale **«¿Para quién?»** (Todos · los tuyos primero, marcados
  «tú» · el resto) y «Como todos» para quitarlo. Se guarda en el repertorio
  (`items[].parts`) y viaja en el directo. Si suena en otro tono que todos,
  ⚠ «revisa».
- **Cabecera de la canción**: lo cambiado para todos, **tachado** (Cejilla
  ~~3~~ 2, ~~SOL~~ LA); si lo tuyo es otra cosa, «Para todos: SOL C/5».
- **Lista del Atril y repertorio: todo en la segunda línea**. Quien empieza
  al principio, el tono en español y mayúsculas (`SOL · C/3 · +5`), y los
  solos y quien cierra (nuevo: **outro**) al final. Colores y fondos, sin
  tachados. Fuera la columna de tono a la derecha del repertorio.
- **Móvil**: ‹ y ⏭ en la barra (además de deslizar); el panel de la Lista
  ya no queda debajo de la cabecera en iOS.
- **Directo**: los avisos de un toque de quien dirige, **plegados** de
  serie (📣 los abre abajo; siguen en la consola de la derecha).
- Quien sigue usa también la cejilla de quien dirige (antes, la suya).

## 2026-12-04 08:55 — Atril: empieza y solos, de la canción y sin ocupar sitio

Sustituye a las marcas por repertorio de la entrada anterior (con su hoja y
sus botones):

- **Son de la canción** (como un arreglo) y no se teclean aparte: salen de
  sus `{arr: Intro: solo guitarra}` y comentarios (`{c: Solo de trompeta}`)
  y de sus **apuntes** — la marca nueva **«intro»** o «solo» con un
  instrumento en «¿Quién toca?», o un texto como «solo de bajo». Lo que va
  antes de la primera línea de letra es la entrada.
- **Sin ocupar sitio**: emoji pegado al título, sin palabras. Quien empieza,
  delante («🎺 Feliz Navidad»); los solos, detrás («Noche de paz 🎸»). En
  la Lista del Atril (también quien sigue), el repertorio y «Siguiente · …».
  Fuera: la línea «empieza · solo» de cada fila, la columna ♪ del
  repertorio y la hoja «Empieza y solos».
- «Guardar como repertorio nuevo» se queda igual (solo sale al ordenar).

## 2026-12-04 08:45 — Atril: guardar la lista cambiada como repertorio nuevo y marcas de «empieza» / «solo»

- **Guardar como repertorio nuevo** (o «nueva playlist» en Navidad): al
  ordenar la Lista (⇅), abajo. Hace una **copia** con el orden de ahora, las
  canciones quitadas o metidas en marcha, y lo del original (fecha, coro,
  pausas, tono, notas). El original no cambia. Sin repertorio de origen (una
  categoría), se llama «Lista · vie 4 dic».
- **Empieza y solos** (`utils/songLeads.ts`): lo que se apuntaba con un 🎺
  o un 🎸 en la hoja de papel. Por canción del repertorio: quién toca la
  melodía del principio y quién tiene solo (voces, guitarras, bajos,
  percusión, teclados, viento, cuerda). Se marca en el repertorio (botón ♪
  al lado de cada canción) o en el Atril al ordenar (tocar el título).
  Se ve en la Lista del Atril (también **quien sigue** un directo, que ya
  veía la lista entera), en el repertorio y en «Siguiente · Feliz Navidad
  🎺». Viaja al directo y en lo compartido (`intro` / `solo`, aditivo: MCM
  App lo ignora).
- Arreglo: la lista del Atril no cambiaba si solo cambiaban sus marcas (se
  reutilizaba por fichero y contenido).

## 2026-12-04 00:58 — Atril: la lista se cambia en marcha (saltar, ordenar, añadir, tocar una suelta)

Lo que pasa de verdad en un ensayo o en directo, sin salir de la canción:

- **Saltar**: tocar cualquier canción de la Lista va a ella (y, si diriges,
  la manda a todos).
- **Tocar una suelta, sin meterla**: «Otra canción» (al final de la Lista)
  busca en todo el cantoral, sin red. Tocar una la abre **fuera de la
  lista**: sale arriba en ámbar, la lista se queda con su sitio y
  «Siguiente» vuelve por donde se iba (`utils/atrilList.ts`, parámetro
  `anchor` de la ruta).
- **Añadir**: en el mismo buscador, «Siguiente» (justo detrás de la de
  ahora) o «Al final».
- **Ordenar**: botón ⇅ de la Lista → ↑ ↓ ✕ en cada canción (con un dedo y
  la guitarra colgada; sin arrastrar). La que suena no se quita; mientras se
  ordena, el panel se ensancha para leer los títulos.
- **En directo**: si diriges y la lista es la del directo, cada cambio va a
  todos (`LiveContext.editRepertorio`, y la playlist del coro para MCM App).
  Quien sigue ve el orden nuevo y, si suena una suelta, «Fuera de la lista».
- El repertorio guardado **no** cambia: al acabar el directo, el resumen
  deja guardar lo que se tocó.

## 2026-12-04 00:41 — Directo sencillo: un código para dirigir y apuntes que llegan solos

Implementa `docs/planes/fork-cantoral/09-directo-sencillo.md`.

- **Un solo «código para dirigir»** (fuera la palabra PIN en pantalla). En el
  evento es el mismo para todos los que dirigen y se comprueba contra
  `event.leadPinHash` de MCM Panel (`services/live/eventLead.ts`).
- **Tarjeta del evento**: «Unirme al directo» espera y entra solo en cuanto
  quien dirige lo abre (nube y wifi del coro); «Dirigir» discreto con el
  código del evento: entra a dirigir si ya hay directo y, si no, lo abre con
  el bloque (o con una lista propia si el evento no tiene bloques).
- **Directos para ti**: quien abre un directo por internet lo anuncia en
  `choirs/<coro>/live`; Inicio y la hoja de unirse enseñan primero el tuyo,
  luego el de tu coro y luego el del evento, sin repetir y solo si sigue vivo
  (menos de 12 h).
- **Hoja «Unirme a un directo»** reordenada: Para ti, Cerca de ti, Con la
  clave, QR y, plegado, «¿Vas a dirigir con alguien?». Quien dirige ve en el
  menú de directo la clave, el código para dirigir y el QR.
- **Apuntes en directo, solos**: los compartibles de quien dirige se publican
  al abrir y cada cambio o borrado se manda (por la nube y por la wifi, con
  foto inicial para quien llega tarde). Quien sigue los guarda y borra solo
  los que llegaron por el directo. Fuera el chip «Mandarlo también al
  directo».
- Texto nuevo en la hoja de apuntes: viven en cada aparato.
- Solo JS. Nodos escritos: `choirs` y `choirSessions` (ya permitidos).

## 2026-12-04 00:30 — El Atril para tocar: lista, consola del directo, columnas y «Solo la letra»

Pensado para quien toca (teclado o guitarra) con un iPad o un iPad Pro en el
atril: ver qué viene, pasar uno mismo y abrir y cerrar todo de un toque sin
quitarle sitio a la letra (`08-pendiente-vs-maqueta.md` §1).

- **Paneles según el ancho** (`utils/songWorkspace.ts`): con ≥ 1000 pt
  (iPad en horizontal) la **Lista** va a la izquierda y la **Consola del
  directo** a la derecha, acopladas, y la letra se reparte en el resto; con
  menos (iPad en vertical, Split View, móvil) **flotan** encima y se cierran
  al elegir. Lo que se abre o cierra a mano se recuerda. Si no caben los dos,
  manda la consola. La letra nunca baja de 480 pt.
- **Lista** (`SetlistPanel`): la playlist, el repertorio o el bloque con la
  de **ahora** en ámbar y la **siguiente** marcada; tocar una va a ella (y,
  si diriges, la manda a todos). Quien sigue la ve, pero la lleva quien
  dirige. Filas de 56 pt.
- **Consola del directo** (`LiveConsolePanel`, solo quien dirige): «● Diriges
  · PIN», avisos a todos en rejilla de 56 pt, «Ahora hacemos…» con las
  secciones de la canción, cuenta atrás de bloque (1/2/5 min), conectados
  («N por la wifi del coro · M por la nube») y reacciones. Lo de menos uso
  sigue en «Aviso libre, compartir…».
- **Barra de abajo en iPad**: ‹ y **«Siguiente · Título»** grande (56 pt si
  diriges), Lista y Consola como interruptores, y «Solo la letra».
- **Columnas**: en «Aa → Pantalla», **Auto / Una / Dos / Tres**. En Auto, en
  pantallas anchas, si la canción no cabe se reparte en columnas y, si aun
  así no cabe, **se pagina** («1 / 2»; tocar la hoja, las flechas o el pedal
  pasan de página).
- **«Solo la letra»** (botón de arriba, tecla `m`, o desde «Más»): sin
  cabecera, barra ni paneles; queda una píldora pequeña con ‹, «mostrar
  menús» y › (con el título de la siguiente). La pantalla completa sigue en
  «Más → Pantalla completa (atril)».
- Hoja (zona espejo, aditivo): preferencia de columnas (`cols-N`), reparto
  automático (`flow`), aviso `sheet-pages` y la pulsación larga ya no pasa
  página (`DIVERGENCIAS.md` DIV-023).

## 2026-12-04 00:10 — La 2ª voz del cantoral llega a la hoja (`contentMarkup`)

- El repo del cantoral publica ahora, en las canciones con marcado
  (`<i>` 2ª voz, `<u>`, `<b>`, `[*CLAP]`), un campo `contentMarkup` con la
  letra sin limpiar; `content` sigue limpio para MCM App.
- El fork usa `contentMarkup` cuando existe (`preferMarkup` en
  `utils/filterSongsData.ts`, aplicado en `useCatalogSongs`), así que la hoja
  ya pinta la cursiva/subrayado/negrita que `applyMarkup` sabía dibujar.
- Tests: `filterSongsData.test` (`preferMarkup`).

## 2026-12-03 21:00 — El conmutador ya no se aplasta en iOS ni Android

- **Tema (Ajustes), «Por dónde va» (Dirigir) y los demás conmutadores**: en
  el iPhone salían como una raya con la píldora ámbar encima del texto de
  debajo y sin etiquetas. La pista llevaba `flex: 1`, que dentro de una
  columna (una hoja, un bloque con su etiqueta) es `flexBasis: 0` y la
  aplastaba a alto 0; en web no se notaba y en Android habría pasado igual.
  Ahora ocupa el ancho con `alignSelf: 'stretch'` y cada segmento tiene alto
  mínimo propio. Afinador y editor ya no lo meten en una fila
  (`segmentedControlLayout.test`).

## 2026-12-03 19:45 — Arreglos de iPhone, bienvenida y «Playlist»

- **Barra inferior en iOS y Android**: salía pegada al borde, recortada y
  desde la izquierda. El vidrio (`GlassSurface`, que pinta con
  `absoluteFill`) hacía de contenedor de los botones; ahora es el fondo de la
  cápsula (`bottomBar.test`).
- **Fila seleccionada de la lista**: su fondo ámbar era translúcido y dejaba
  ver el rojo de «Quitar» que hay debajo. Nuevo rol opaco `accentSoftSolid`.
- **Bienvenida** antes del onboarding (la primera vez): saludo según la hora
  (y guiño a los Villancicos Solidarios en Navidad), tres cosas que hace la
  app y dos caminos: «Personalizar mi cantoral» o «Así me vale, ¡vamos
  allá!». Desde el menú se va directo a las preguntas.
- **Playlist / Repertorio**: fuera de Navidad, la interfaz dice «Playlist»;
  en Navidad, «Repertorio» (`utils/vocab.ts`, `useListVocab`). Título web de
  `/playlist`: «Playlist · MCM Cantoral».
- **«Multimedia y ficha»** solo aparece si hay algo que ver o leer (vídeo,
  audio, enlaces, comentario, ritmo, tiempo litúrgico o una fuente que se
  abre); un álbum o unas etiquetas solas ya no lo sacan.
- **Instalar (web)**: tarjeta con el icono, para qué sirve y botón ámbar;
  abajo a la derecha en escritorio y por encima de la barra en el móvil.

## 2026-12-03 19:19 — Pantalla de actualizar: frasecitas y notas que bailan

- **Rediseño de la pantalla de la OTA** (`OTAUpdatingOverlay`): fuera el
  icono, los puntos en órbita, la barra y los textos de siempre. Solo una
  frasecita musical en grande («Afinando las cuerdas…», «Un compás de
  espera…») que rota cada pocos segundos, y doce notas (♪ ♫ ♬ ♩) que suben
  bailando por detrás, de distinto tamaño, color y velocidad.
- Las frases (`utils/otaPhrases.ts`) son 12, y en modo Navidad se alternan con
  7 villancicos («Afinando la zambomba…»). Sustituyen a las ~160 anteriores
  (`constants/updatePhrases.ts`, borrado).
- Las notas (`components/OTADancingNotes.tsx`, `utils/otaNotes.ts`) van con
  Reanimated en el hilo de UI (solo `transform` y `opacity`). Con «reducir
  movimiento» se quedan quietas y más tenues, y la frase cambia con un fundido.
- La salida «Cerrar y hacer más tarde» (a los 5 s) no cambia.

## 2026-11-25 00:45 — Build de iOS: sin subida a Sentry

- La build de iOS fallaba en «Bundle React Native code and images»: el paso
  de Sentry intentaba subir los source maps con un `SENTRY_AUTH_TOKEN` del
  entorno de EAS pero sin organización ni proyecto. Sentry está apagado hasta
  la Fase 5 (D-15), así que todos los perfiles de `eas.json` llevan
  `SENTRY_DISABLE_AUTO_UPLOAD=true`. Al encenderlo: quitarlo y poner
  `SENTRY_ORG`, `SENTRY_PROJECT` y `SENTRY_AUTH_TOKEN` en EAS.

## 2026-11-25 00:30 — Proyecto EAS creado

- `eas init` creó el proyecto **nuevo** `mcmespana/mcmcantoral` (slug
  `mcmcantoral`); su id vive en `app.json` y `app.config.ts` lo lee de ahí.
  El secreto `EAS_PROJECT_ID` ya no hace falta (los workflows no lo piden).
- Web y enlaces universales en **`mcmcantoral.expo.app`** (como decía D-13;
  antes ponía `mcm-cantoral`).
- Fuera de `app.json` las claves de Firebase que `eas init` copió de
  `.env.local` y de `app.config.ts` los `extra.firebase*`: nadie los leía (la
  app usa `EXPO_PUBLIC_FIREBASE_*` al empaquetar) y el repo es público.

## 2026-11-24 23:55 — Versiones al día y limpieza

- **Expo SDK 58.0.26** (el último): todos los `expo-*`,
  `react-native-safe-area-context` 5.11 y `react-native-screens` 4.30.1
  alineados con lo que pide el SDK (`npx expo install --check` limpio).
- Al día dentro de su major: `firebase` 13.4, `uniwind` 1.14, `tailwindcss`
  4.3.5, `react-native-audio-api` 1.0.1, `react-native-qrcode-svg`,
  `react-native-reorderable-list`, `prettier`, `lint-staged` 17 y tipos.
  `abcjs` 6.7.3 con `utils/songSheetAbcjs.ts` regenerado.
- **`heroui-native` se queda en 1.0.11**: la 1.1.1 lee
  `Platform.constants.reactNativeVersion` sin comprobarlo y rompe el render
  estático de la web (`expo export -p web`).
- Sin subir a propósito (majors que piden migración): ESLint 10,
  TypeScript 7, Babel 8, `@react-native-async-storage/async-storage` 3 (la
  fija Expo en 2.2.0), `esbuild` 0.28 y `@react-native-community/cli` 21.
- CI: `actions/checkout` y `actions/setup-node` v7 (las v4 corrían en Node
  20, deprecado) y `eas-cli` fijado a 27.11.0.
- Fuera: `sharp` (era de los generadores de iconos de MCM App), las
  constantes de la barra de pestañas (`TAB_BAR_*`, `TabHeaderColors`), el
  hook `useCatalogVersion` sin uso y la plantilla duplicada
  `docs/planes/fork-cantoral/DIVERGENCIAS.md` (el vivo es
  `docs/DIVERGENCIAS.md`).

## 2026-11-22 10:05 — Fase 5: apuntes por capas y partituras ABC

- **Apuntes** en el Atril: toque largo en una línea → texto, marca (p, f,
  a capela, x2…) o acorde alternativo, para **Solo yo**, **Todos** o un
  **instrumento**. Se pintan debajo de su línea sin tocar el ChordPro, se
  **recolocan solos** si la canción cambia (y si no, «¿Dónde iba esto?»).
  «⋯ → Apuntes» elige qué capas se ven.
- Los de Todos e instrumento **viajan dentro del repertorio** al subirlo y
  llegan al importarlo; quien dirige puede mandar uno **al directo**.
- **Partituras**: los bloques `{start_of_abc: Etiqueta}` … `{end_of_abc}` del `.cho` se
  pintan como pentagrama dentro de la hoja con **abcjs 6.7.2** (en línea, sin
  red) y **siguen el tono** de la canción (`visualTranspose`), también al
  transportar sin recargar. Siguen el tema (claro, oscuro, escenario, sol).
- Zona espejo (`utils/songSheet.ts`, `utils/songDocument.ts`, nuevos
  `utils/songSheetAbc.ts` y `utils/songSheetAbcjs.ts`): una canción sin ABC
  da el mismo HTML que antes; abcjs (~445 KB) solo entra en el HTML de las
  que lo traen.
- Nueva dependencia de desarrollo `abcjs` (exacta): `npm run build:abcjs`
  regenera el módulo en línea. Escuchar el riff (▶) queda para luego.

## 2026-11-22 09:55 — Fase 4: administrador por código

- Al arrancar, la app entra **en silencio** con Firebase Auth anónimo (un
  `uid` por instalación, sin pantalla ni correo).
- Ajustes → **«Soy administrador»**: el código lo comprueba la función
  `claimCantoralAdmin` (`functions/`, codebase `cantoral`, 5 intentos por
  hora) contra su huella en `/_config/cantoral`, y deja
  `users/<uid>/isAdmin`, que es lo que ya mira el NAS del editor.
- Nueva dependencia de servidor: `functions/` (firebase-admin,
  firebase-functions). Hay que activarlo fuera del código (`TODO.md`).

## 2026-11-22 09:40 — Fase 3: el directo

- **Protocolo propio** (`services/live/protocol.ts`): un estado del maestro
  que manda por `seq` más avisos, reacciones y «fin»; un reductor puro junta
  lo que llega por los dos caminos sin duplicar.
- **Por internet** (aditivo en `/choirSessions/<clave>`: `state`, `masters`,
  `masterPinHash`, `presence`, `avisos`, `reacciones`). Se sigue escribiendo
  `current`, así que MCM App sigue a un maestro de aquí canción a canción.
- **Por la wifi del coro** (TCP + Bonjour, `services/live/local/`): servidor
  en quien abre el directo (o en el maestro que toma el relevo), clientes con
  reconexión, el cantoral más nuevo repartido por trozos con sha256, y
  directos **solo por wifi** (sin internet). Prueba de carga:
  `node scripts/live-load-test.mjs` (1 base + 3 maestros + 40 seguidores).
- **Dirigir** desde un repertorio: por dónde va (Los dos / Wifi del coro /
  Internet, marcado según la conexión), clave (la del evento en sus bloques)
  y **PIN de 4 cifras** para los demás maestros. **Unirme**: los de cerca por
  la wifi, con la clave o el QR; con PIN, a dirigir.
- En el Atril: **cintas** de aviso que empujan la letra (no la tapan),
  **destello** en el borde, cuenta atrás de bloque, «Ahora: Puente»,
  reacciones agregadas, píldora de quien sigue (por dónde le llega, **ir por
  libre / volver**, tono del maestro) y barra de quien dirige a **56 pt**
  (‹ ›, avisos de 1 toque, «Avisos» para dirigirlos a un instrumento).
- **Equipo base** (monitor del servidor), **resumen al cerrar** (guardable
  como repertorio) y Ajustes → Directo (qué tocas, reacciones, cantoral sin
  preguntar) y → **Pedal** (pedal Bluetooth/teclado y botones de volumen,
  con el interruptor remoto `cantoralConfig.volumeButtons`).
- Dependencias nativas: `react-native-tcp-socket`, `react-native-zeroconf`,
  `expo-key-event`, `react-native-volume-manager`, `expo-brightness`.

## 2026-11-22 00:05 — Fase 2: dirección «Escenario» (tinta y ámbar)

- Tokens nuevos en `constants/theme.ts` (oscuro primero, claro «papel») y
  `design.md` prescriptivo. Temas de la hoja: Sistema, **Escenario** (negro)
  y **Sol** (blanco y negro), en «Aa → Pantalla».
- Inicio con el directo, el evento de Navidad con sus bloques y los
  repertorios; pantallas **Repertorios** y **Repertorio**; barras inferiores
  de vidrio en lugar del FAB.

## 2026-11-21 23:40 — Fase 1: catálogo sin red, repertorios y Navidad

- **Catálogo en ficheros** con semilla empaquetada (`npm run
  snapshot:cantoral`), escritura atómica y comparación numérica de
  `updatedAt`: las pantallas leen del catálogo, nunca de Firebase.
- **Varios repertorios** (con fecha, evento, pausas y notas) y los **bloques**
  de villancicos (`songs/packs`) como repertorios de solo lectura. Compartir
  v3 compatible con MCM App.
- Subcategorías, «también en», marcado del cantoral (`<i>`, `<u>`, `<b>`,
  `[*CLAP]`) y duración de cada canción y de cada repertorio.
- **Modo Navidad** por `songs/cantoralConfig` (fechas, evento, bloques).

## 2026-11-21 23:20 — Fase 0: la app a la raíz, documentos y CI del fork

- La app vive en la **raíz** del repo (commit que solo mueve: la historia de
  cada fichero se conserva). Fuera las carpetas de MCM App
  (`_para-borrar`, medallas, piezas, portadas, scraper, `firebase-seed`) y lo
  de Firebase que es de `mcmapp` (reglas, `firebase.json`).
- `CLAUDE.md` único y corto, `README.md`, `docs/README.md`, `TODO.md` nuevos;
  `docs/` solo con el plan, `DIVERGENCIAS.md` y las funcionalidades del
  cantoral.
- Workflows sin `working-directory: mcm-app`, sin Comunica ni Google, y
  exigiendo `EAS_PROJECT_ID` (proyecto EAS nuevo) antes de publicar.

## 2026-11-21 23:00 — Fase 0: identidad y poda

- **Nace MCM Cantoral desde `mcmapp@d4338986`.** Nombre, identificadores
  (`com.familiaconsolacion.mcmcantoral`, `com.mcmespana.mcmcantoral`,
  `mcmcantoral://`), web `mcm-cantoral.expo.app`, versión 1.0.0.
- Una sola pila **sin pestañas ni FAB**: `/` entra directo en el cantoral.
- Fuera todo lo que no es el cantoral (Comunica, Contigo, Pañuelo, eventos,
  calendario, fotos, encuestas, notificaciones, perfiles, login,
  Carismochito, Wordle, Laboratorio Alpha) con sus dependencias nativas.
- Mantenimiento y versión mínima propios en `songs/cantoralConfig`
  (los de `/profileConfig` son de MCM App y bloquearían la 1.0).
- Nombre local opcional («¿Cómo te llamas en el coro?») en lugar del perfil.
- Los QR y enlaces de MCM App siguen valiendo, y los de aquí valen en MCM App.
