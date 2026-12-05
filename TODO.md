# TODO — MCM Cantoral

> Tareas sueltas. El plan y su orden están en
> `docs/planes/fork-cantoral/README.md` §5; aquí solo lo que no cabe allí.
>
> **★ Lo que falta frente a la maqueta —y sobre todo la consola del maestro en
> iPad— está en [`docs/planes/fork-cantoral/08-pendiente-vs-maqueta.md`](docs/planes/fork-cantoral/08-pendiente-vs-maqueta.md).**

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
      `cantoralConfig.volumeButtons.ios = false`).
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
