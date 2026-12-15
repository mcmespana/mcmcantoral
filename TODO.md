# TODO — MCM Cantoral

> Solo lo que **falta**. Lo hecho vive en `CHANGELOG.md` y en el historial de
> git; aquí no se guarda. El plan y su orden están en
> `docs/planes/fork-cantoral/README.md` §5.
>
> **★ Lo que falta frente a la maqueta —y sobre todo la consola del maestro en
> iPad— está en [`docs/planes/fork-cantoral/08-pendiente-vs-maqueta.md`](docs/planes/fork-cantoral/08-pendiente-vs-maqueta.md).**
>
> Limpieza del 15/12/2026 (usuario): se quitó lo ya hecho o dado por bueno
> (EXPO_TOKEN, `EXPO_PUBLIC_FIREBASE_*`, Play Console, inicio anónimo de
> Firebase, Izan, probar el modo mando con dos aparatos, ensayo con el router,
> probar lo del 13/12 en el móvil). Crear el evento en `songs/cantoralConfig`
> y los bloques de 2026 en `songs/packs` los hace el usuario cuando toque.

## Para el usuario, cuando esté delante del ordenador

- [ ] **`assetlinks.json` (huella de firma de Android).** El fichero
      `public/.well-known/assetlinks.json` ya lleva 4 huellas SHA-256 para
      `com.mcmespana.mcmcantoral`; hay que comprobar que **la que firma lo
      que Google Play distribuye** está entre ellas. Sin ella, los enlaces
      (`mcm…/cancion`, `coro`, `playlist`) no abren la app en Android. 1. Play Console → la app → **Configuración → Integridad de la app →
      Firma de apps** → «Certificado de clave de firma de la app» →
      copiar el **SHA-256**. (La «clave de subida» es otra: no es esa.) 2. Mirar si esa huella ya está en el array `sha256_cert_fingerprints`
      del fichero (mismo formato, con `:` y en mayúsculas). Si no está,
      añadirla; no quites las que hay (son las de EAS y las de pruebas). 3. Las huellas que usa EAS: `npx eas-cli credentials -p android`. 4. Desplegar la web y comprobar que
      `https://<dominio de la web>/.well-known/assetlinks.json` responde
      el JSON. 5. En un móvil Android con la app de Play instalada, abrir un enlace
      `…/cancion?…` y ver que abre la app, no el navegador.
- [ ] **Comprobar que los dos prompts de otros repos se ejecutaron** (en
      principio sí). Si alguno no, pegarlo tal cual: - `mcmespana/mcmapp-cantoral`: eventos con estructura en 🎼 Packs
      (evento → año, coro, orden), publicados con cada pack →
      [`docs/prompts/PROMPT_CANTORAL_EVENTOS.md`](docs/prompts/PROMPT_CANTORAL_EVENTOS.md). - `mcmespana/mcmpanel`: elegir evento, año y coro en
      `cantoralConfig.event`, repertorios opcionales →
      [`docs/prompts/PROMPT_MCM_PANEL_EVENTOS.md`](docs/prompts/PROMPT_MCM_PANEL_EVENTOS.md). - Comprobar también en MCM Panel la pantalla de contraseñas del
      Cantoral (escribe en `/_config/cantoral/adminCodes` y
      `adminCodeHashes`; prompt en `functions/README.md`) y que
      `functions:cantoral` está desplegado. - Algún día, cuando el usuario añada al agente los repos que faltan
      (`mcmapp`, `mcmapp-cantoral`, `mcmpanel`), **el agente hace esta
      comprobación él mismo**.
- [ ] **Probar un pedal real** en iPad y en Android (`04` §8.6) y los
      botones de volumen como pedal (iOS: norma 2.5.9; si Apple se queja,
      `cantoralConfig.volumeButtons.ios = false`). «Algún día».
- [ ] Spike de wifi local en dos móviles reales (`01` §2.10), si sigue
      interesando.
- [ ] Probar la consola del maestro y la cabecera de la Lista en el
      **simulador de iPad** (11″ y Pro 13″, horizontal y vertical,
      Split View): solo se han visto en código y tests.

## A pensar más adelante (nada se toca sin hablarlo)

- [ ] **Unificar «Solo la letra» y «Pantalla completa».** Al usuario le gusta
      «Solo la letra»; lo hablamos otro día. Propuesta guardada: un solo modo
      dentro del Atril, «Solo la letra», con la píldora que se esconde sola
      (`useImmersiveChrome`), ▶ desplazamiento automático con su velocidad y
      «Páginas»; en la web, al entrar pide además la pantalla completa del
      navegador y la F alterna. «Pantalla completa» sale del «⋯» y
      `/cancionero/pantalla-completa` queda solo como puente de enlaces que
      abre la canción en «Solo la letra». El ▶ no sale si no hay nada que
      desplazar. Relacionado: al unirse a un directo, si no ha dicho qué toca,
      preguntar; si **canta**, letra en grande y acordes ocultos por defecto.
- [ ] **La carga de canciones con IA no funciona** (no es prioritaria):
      «Canción nueva» → foto / PDF / otra web
      (`components/song-editor/NewSongStart.tsx`,
      `services/songEditorService.ts`: `songs/editor/url` → NAS). Sin
      diagnosticar: mirar si el NAS responde y si `ping` dice que tiene la IA
      activada; luego el trabajo en segundo plano.
- [ ] **Directo: mejoras pensadas, no hechas**: (1) tira «Sin conexión ·
      sigues donde ibas» para quien sigue; (2) que «Por libre» se vea siempre
      mientras lo estás; (3) cabecera de la consola del maestro en iPad con la
      siguiente canción y el contador de gente siguiendo.
- [ ] **Editor de los avisos rápidos del directo.** Los botones del maestro
      («¡Hucha!», «Entran todos», «Solo voces», «Cambio de bloque») hoy son
      fijos (`DEFAULT_LIVE_PRESETS`); con un editor, cada evento tendría los
      suyos (`livePresets` en `songs/cantoralConfig`), desde el área de admin
      del Cantoral. Explicárselo al usuario y esperar respuesta.
- [ ] **Que un maestro suba su cantoral más nuevo al equipo base.** Hablarlo
      antes de empezar (hoy el base reparte el suyo por la wifi).
- [ ] Un punto del 10/12 quedó sin terminar («un drama gordo sobre el que
      pensar»): preguntar al usuario cuál era.
- [ ] **Repaso a fondo de Alta y Revisar** (área técnica) en otra sesión.
- [ ] Ideas sueltas: `SwipeColors` a los roles del tema; en la Lista, alto de
      fila fijo de 56 que corta con letra grande del sistema; ‹ › entre
      canciones de la categoría en iPad; QR con `ip:puerto` para entrar por la
      wifi cuando Bonjour falla (`04` §5.1); fotos del material técnico
      (Storage + regla en `mcmapp`); portar a MCM App las filas 🟢 de
      `docs/DIVERGENCIAS.md`; pasar las skills de diseño externas por el
      Atril, la consola y el Inicio.

## Preparado, a la espera de build nativa

> Al sacar la build, el commit lleva `[skip-ota]`.

- [ ] **Descargar OTA con la app cerrada** (`expo-background-task`,
      `expo-task-manager`; `services/backgroundOta.ts`). Ya en `main`. Mejor
      esfuerzo: iOS decide cuándo despierta, Android mínimo ~15 min; no corre
      con cierre forzado ni ahorro de batería. Probar antes en un build de
      desarrollo.
- [ ] **Barra de estado clara desde el arranque en iOS**
      (`ios.infoPlist.UIStatusBarStyle: UIStatusBarStyleLightContent` en
      `app.json`). En JS ya sigue el tema; la pantalla de carga la decide el
      Info.plist.
- [ ] **Girar el iPhone** (`expo-screen-orientation`, `utils/orientation.ts`):
      en la build de preview, probar que gira en la canción, su pantalla
      completa y el mando, y que todo lo demás sigue en vertical (también al
      volver atrás estando girado).

## Cola de código (en orden; detalle en `11-ensayos-tiempos-y-estadisticas.md`)

> Cada paso = código + tests + CHANGELOG + OTA a `preview` por tandas;
> `production` no se toca (`CLAUDE.md` regla 7). Datos nuevos en un solo nodo
> `cantoralStats/` (añadirlo a `__tests__/firebaseNodesGuard.test.ts` y a la
> regla 1 de `CLAUDE.md`; su regla va en `mcmapp`, sin desplegar). Lo de
> administrar va **en el área de admin de la propia app**, no en MCM Panel.

### A. Tiempos de las canciones (`11` §2)

- [ ] **A2. Medición real**: al cerrar el directo (quien dirige), subir la
      pasada a `cantoralStats/runs/<id>`: `{ repId, repTitle, mode:
      'directo'|'ensayo', startedAt, endedAt, songs: [{ file, seconds,
      order }], gaps: [...] }`. Descartar < 20 s. Ensayo marcado aparte (no
      entra en medias). Sin red: cola local y se sube al volver.
- [ ] **A3. Medias**: `services/stats/` lee `cantoralStats/runs` (con caché
      offline) y da por canción «cantada N veces · media 3:40»; la media real
      sustituye a la estimación con ≥ 2 pasadas. Se ve en la ficha de la
      canción y en la fila del repertorio.

### B. Escaleta en los repertorios (`11` §3)

- [ ] **B1. Huecos de escaleta** entre canciones («Presentación», «Habla X»,
      «Sorteo») con duración opcional. Tipo de item nuevo en
      `services/repertorios/`, retrocompatible con los repertorios guardados
      y con el protocolo del directo (quien no lo entienda lo salta). Se ven
      en la Lista (`SetlistPanel`), el repertorio y la consola; cuentan en el
      total del bloque, no en las medias.
- [ ] **B2. Himnos marcados** («Feliz Navidad» y el de Villancicos
      Solidarios) en color, con «Aquí va la presentación del proyecto».
      Configurable en `songs/cantoralConfig` (`hymns: [filename…]`,
      `utils/cantoralConfig.ts`) con valor por defecto.

### C. Estadísticas (`11` §4-§5), en el área de admin del Cantoral

- [ ] **C1. Por evento**: qué se cantó, cuántas veces, real vs. estimada, lo
      previsto que no se cantó, total por bloque.
- [ ] **C2. A mediodía**: cuánto se desvía cada bloque de la tarde y
      sugerencias («quita 1 canción de ~3 min de Tarde 1»); aplicarlo edita
      el repertorio.
- [ ] **C3. Histórico entre años**: las más cantadas, medias.
- [ ] **C4. Exportar** el resumen (PDF/WhatsApp, como los informes de
      `components/montaje/`).

### D. Coros

- [ ] **D1. Repertorios dentro de cada coro** (`choirs`), sincronizados entre
      sus miembros. Base: cada evento tiene su coro
      (`12-playlists-y-eventos.md` §3). Los repertorios deberían colgar del
      «Coro Consolación Castellón» (hoy, de `/choirs`, que crea cualquiera).
- [ ] **D2. Modo Navidad por coro**: el coro lo activa o desactiva por
      encima del global de `songs/cantoralConfig` (`effectiveMode` en
      `utils/cantoralConfig.ts`).

## Partituras y apuntes (`05`)

- [ ] **4a. Que MCM App también pinte el ABC** (DIV-011). Mientras tanto,
      con `APP_ABC = False` las partituras solo las lee MCM Cantoral. Cuando
      MCM App las pinte: `APP_ABC = True` en
      `mcmapp-cantoral/scripts/chordpro.py` y regenerar `mcm-sheet.js`. Ojo:
      una edición hecha desde MCM App borra las partituras de esa canción.
- [ ] **4e. PDF entero** por instrumento, enlazado desde la canción. Solo si
      hace falta.
- [ ] **4f. IA**: escuchar el violín y sacar el ABC (Basic Pitch o un modelo
      vía el NAS). Siempre se enseña pintado para confirmar.
- [ ] Exportar los apuntes también en el `.mcm` (`SelectedSongsScreen` está
      por encima del límite de líneas: partirla antes de tocarla).
- [ ] Probar en móvil: ▶ de la partitura (en iPhone con el interruptor de
      silencio puesto no suena), el PDF con pentagrama y el ayudante
      «🎤 Grabar» (micrófono).

## Atril del iPad: pulidos pendientes (tanda del 10/12)

- [ ] Tests nuevos (regla 5): ancla de página al remaquetar; `foldAbcInHtml`;
      `markEnvsWithAbc`; quien sigue toca una fila → `setFree(true)`; irse
      por libre conserva tono y cejilla.
- [ ] Fundido al cambiar de canción en el iPad 6: doble WebView (la siguiente
      se maqueta detrás).
- [ ] Partitura en mitad de un estribillo: la sección se parte en tres;
      debería ser una con la partitura dentro.
- [ ] Las cintas («Ahora: …», avisos) aún cambian el relleno de la hoja y la
      remaquetan: que floten como la fila del directo.
- [ ] `design.md` §8 («los avisos empujan, no tapan»): actualizarlo, la fila
      del directo ahora flota sobre la letra.
- [ ] Barra de abajo del atril translúcida, con la letra pasando por debajo.
- [ ] Quien sigue: cinta «Ahora: …» compacta, en la línea de las reacciones.
- [ ] Partitura más alta que la página: escalarla a la altura de la página
      en modo paginado.
- [ ] Probar el Himno (Mediterránea) y El tamborilero en vertical con el
      laboratorio (`node scripts/lab/atril.js`) y decidir.
- [ ] «Veré la estrella»: evitar una última página con una sola sección corta
      («solo de guitarra»).
- [ ] Feliz Navidad: revisar `{soc}`/`{eoc}` de «I wanna wish you» (había una
      versión sin publicar que no se pudo leer).
- [ ] `npm run build:sheet-bundle` tras los cambios de la zona espejo, si el
      admin usa la hoja empaquetada.
- [ ] Tono por instrumento: probar en un ensayo real que quien sigue en
      piano/violín ve el tono real y que «¿Para quién?» se entiende a la
      primera.

## Directo: lo que falta en el código

- [ ] El «Probar la conexión del coro» del onboarding de Navidad (`04` §5.4).
      Android 17: `ACCESS_LOCAL_NETWORK` en tiempo de ejecución cuando el
      targetSdk llegue a 37.
- [ ] Revisar en dispositivo lo que solo está comprobado por tipos en
      `services/live/local/native.ts` (puerto tras `listen`, `setEncoding`).
- [ ] Pedal de «estamos aquí» (Ajustes → Pedal → «Si diriges, pasa de
      sección»): probarlo con la hoja en páginas.
