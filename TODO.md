# TODO — MCM Cantoral

> Tareas sueltas. El plan y su orden están en
> `docs/planes/fork-cantoral/README.md` §5; aquí solo lo que no cabe allí.
>
> **★ Lo que falta frente a la maqueta —y sobre todo la consola del maestro en
> iPad— está en [`docs/planes/fork-cantoral/08-pendiente-vs-maqueta.md`](docs/planes/fork-cantoral/08-pendiente-vs-maqueta.md).**

## Diseño (siguiente pasada)

- [ ] Pasar las **skills de diseño** externas que ya se usaron en otros
      repositorios (las del autor de skills de diseño) por el Atril, la
      consola del directo y el Inicio. En esta sesión no había ninguna para
      React Native: el Atril del 4/12 se hizo a mano con `design.md`.
- [ ] Repensar **«Pantalla completa (atril)»** ahora que existe «Solo la
      letra» (¿se funden en una?, ¿controles flotantes iguales?).
- [x] ~~¿Guardar en el repertorio el orden cambiado en marcha?~~ Decidido
      (4/12): **«Guardar como repertorio nuevo»** (una copia; el original no
      cambia). Las marcas de empieza / solo sí van al repertorio de origen.
- [x] ~~«Veníamos de la N» en el protocolo del directo~~: el usuario no lo
      necesita (4/12). Quien sigue ya ve la lista entera.
- [x] ~~Marcas de empieza / solo por canción~~ (4/12): salen de la canción
      (`{arr:}`, comentarios y apuntes), no del repertorio.
- [ ] Si en el cantoral real hay muchos `{c: Intro …}` con instrumentos que
      no reconoce `utils/songLeads.ts` (`WORDS`), añadirlos (mirar la semilla
      de verdad tras `npm run snapshot:cantoral`).
- [ ] Probar el Atril en el **simulador de iPad** (11″ y Pro 13″, horizontal
      y vertical, Split View) y con un directo real dirigiendo: la consola
      solo se ha visto en código y tests, no en pantalla.

- [ ] Tono por instrumento: probar en un ensayo real que quien sigue en
      piano/violín ve el tono real y que «¿Para quién?» se entiende a la
      primera. Pendiente: que quien dirige vea en la consola qué instrumentos
      tienen parte propia en la canción de ahora.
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
- [ ] Icono definitivo en Canva (D-06); hoy va el provisional.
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
      sesión **anónimo** en Firebase Auth, guardar la huella del código en
      `/_config/cantoral/adminCodeHashes`, añadir las reglas en `mcmapp`
      (`/_config/cantoral` cerrado; `users/$uid/isAdmin` legible solo por su
      `uid`) y desplegar `functions:cantoral`. Luego, probar el editor contra
      el NAS con un admin anónimo (`06` 6.4).

## Directo: lo que falta en el código

- [ ] «Estamos aquí» tocando la sección en la hoja del maestro o pasándola
      con el pedal (`04` §10.1); hoy se elige en «Avisos → Ahora hacemos…».
- [ ] QR del directo con `ip:puerto` para entrar por la wifi cuando Bonjour
      no funciona (`04` §5.1).
- [ ] Pantalla propia antes del permiso de **red local** de iOS y el
      «Probar la conexión del coro» del onboarding de Navidad (`04` §5.4).
      Android 17: `ACCESS_LOCAL_NETWORK` en tiempo de ejecución cuando el
      targetSdk llegue a 37.
- [ ] Que un maestro le suba su cantoral más nuevo al equipo base por la
      wifi (hoy el base reparte el suyo).
- [ ] Revisar en dispositivo lo que solo está comprobado por tipos en
      `services/live/local/native.ts` (puerto tras `listen`, `setEncoding`).

## Apuntes y partituras: lo que falta (`05`)

- [ ] ▶ Escuchar el riff ABC con el sintetizador de abcjs y una soundfont
      empaquetada (sin red).
- [ ] Teclado de piano → ABC y tararear/tocar → ABC (con el seguidor de tono
      del afinador) para riffs personales en los apuntes (5.6, 5.8).
- [ ] Bloque «🎺 Riff / melodía» en el admin del cantoral y `APP_ABC` en el
      generador (5.5b, repo `mcmapp-cantoral`), **solo cuando MCM App también
      pinte el ABC** (zona espejo).
- [ ] Partituras ABC: nombres de acordes en notación ES, enarmónicos (abcjs
      elige sostenidos), tamaño con la letra y en el PDF de la playlist.
- [ ] Exportar los apuntes también en el `.mcm` (hoy viajan al subir el
      repertorio a la nube o al coro; `SelectedSongsScreen` está por encima
      del límite de líneas y hay que partirla antes de tocarla).
