# Revisión de Apple · 2.1 «Information Needed» (envío del 9/12/2026)

> Apple pide (ID de envío `787d1fb6-3de2-41e4-a3e6-dbc03cfbdb0c`) un vídeo
> en un dispositivo físico y 6 respuestas, **en la respuesta del Resolution
> Center y también en «Notas» de «Información de revisión de la app»**.
> Este documento tiene la checklist y los textos en inglés listos para pegar.
> Sirve también para los próximos envíos.

## 1. Checklist

### Antes de grabar

- [ ] iPhone **físico** con la **última versión de iOS** (Ajustes → General →
      Actualización de software). Apple lo pide así, literal.
- [ ] Instalar **la misma build enviada** (TestFlight), no la de desarrollo.
- [ ] **Borrar la app y reinstalarla**, para que en el vídeo salgan los avisos
      de permisos (red local, cámara, micrófono): Apple quiere verlos.
- [ ] Wifi encendida. No hay que iniciar sesión en nada.
- [ ] Opcional pero recomendable: un 2.º dispositivo (iPad u otro iPhone) para
      enseñar que el directo llega a quien sigue. Basta con grabar la pantalla
      del que sigue un momento, o grabar con otro móvil las dos pantallas.
- [ ] Ajustes → Centro de control → añadir «Grabación de pantalla». Mantener
      pulsado el botón para **activar el micrófono** si quieres narrar (en
      inglés o castellano; vale también sin voz).
- [ ] No enseñar el código de administrador en pantalla.

### Guion del vídeo (3–5 min, **empieza con la app cerrada**)

1. Pantalla de inicio de iOS → **tocar el icono de MCM Cantoral** (Apple exige
   que empiece así).
2. Inicio (modo Navidad, tarjeta de Villancicos Solidarios). Decir/enseñar que
   no hay registro ni cuenta.
3. **Cancionero** → una categoría → una canción: acordes, **cambiar tono**,
   cejilla, tamaño de letra → **pantalla completa** (atril).
4. **Cantos del domingo**.
5. **Repertorios**: crear uno, añadir 3–4 canciones, reordenar → compartir
   (QR / enlace).
6. **Coros**: elegir o crear un coro («Nuevo coro»), subir el repertorio.
7. **Directo**: empezar a dirigir (poner un PIN de 4 cifras) → aparece el
   aviso de **red local** de iOS → Permitir → pasar canciones, mandar un aviso.
   Si tienes 2.º dispositivo: en él «Unirme al directo» y ver que la canción
   cambia sola.
8. **Escanear un QR** (aviso de cámara → Permitir).
9. **Afinador**: en una canción, menú «⋯» → Afinador (aviso de micrófono →
   Permitir), tocar una nota.
10. En una canción: **«Reportar error»** / «Avisar de un fallo en esta línea»
    (es el mecanismo de reportar contenido).
11. Opcional: modo avión → abrir una canción → sigue funcionando (offline).

No hace falta enseñar: registro/login/borrado de cuenta (no existen), compras
(no hay), «Soy administrador» (herramienta interna, ver §3).

### Subir y responder

- [ ] Recortar el vídeo si sobra (Fotos → Editar). Si pesa mucho, subirlo a
      YouTube **oculto** o a Drive con «cualquiera con el enlace» y poner el
      enlace; si cabe, **adjuntarlo** directamente en la respuesta.
- [ ] App Store Connect → la app → **App Review** (mensajes / Resolution
      Center) → responder con el texto de §2 + el vídeo/enlace.
- [ ] App Store Connect → versión 1.0 → **Información de revisión de la app →
      Notas**: pegar el texto de §2b (corto: el campo tiene 4000 caracteres) +
      el enlace al vídeo. Guardar.
- [ ] Si la versión sale como «Rechazada», tras responder pulsar **«Volver a
      enviar a revisión»** / «Añadir para revisión». Si solo pide información,
      basta con la respuesta.
- [ ] **Pedir revisión urgente** (el evento es el 19/12):
      developer.apple.com/contact/app-store/?topic=expedite → «Request an
      expedited app review», motivo: evento solidario con fecha fija.
- [ ] Repasar de paso: capturas que muestren la app de verdad (2.3.3),
      categoría Música, sin IAP configuradas, «Distribución: pública».

## 2. Respuesta para Apple (Resolution Center)

> Revisa las frases marcadas con ⚠️ antes de pegar: son afirmaciones que solo
> MCM puede confirmar.

```text
Hello,

Thank you for your review. Please find below the information requested.

1. SCREEN RECORDING
A screen recording captured on a physical iPhone running the latest iOS is
attached / available here: [VIDEO LINK]
It starts by launching the app from the Home Screen and shows the typical
flow: songbook, song sheet with chords and transposition, setlists, choirs,
the live mode (leading and following), QR scanning, the tuner and the
"Report error" option on songs.
The app has no account registration or login, no in-app purchases and no
paid content, so there are no such flows to show.

2. PURPOSE AND TARGET AUDIENCE
MCM Cantoral is the songbook of Movimiento Consolación para el Mundo (MCM),
a Catholic youth and community movement in Spain. It is a free tool for
choirs, musicians and singers in parishes, schools and groups to study the
songs (lyrics and chords), prepare setlists for celebrations, rehearse and
perform live.
The problem it solves: during a celebration or a street concert, choir
members usually juggle printed sheets in the wrong key. In live mode, one
person (the "leader") chooses the song and every member's screen follows
automatically, over the internet or over the choir's local Wi-Fi when there
is no internet. Our first large use is "Villancicos Solidarios", a charity
Christmas carol event on 19 December 2026, with ~8 hours of singing in the
street and dozens of participants following the leaders on their phones.
Anyone can download and use the app; it is not restricted to members.

3. HOW TO ACCESS THE MAIN FEATURES
No login, account or credentials are needed. Everything is available on
first launch, and the songbook works offline.
- Songbook: Home > Cancionero > a category > a song. Use the controls to
  transpose, set the capo, change the font size or open full screen.
- Setlists (Repertorios): create one from the Home screen and add songs;
  share it with a QR code or link.
- Choirs: choose or create a choir ("Nuevo coro") to share setlists with its
  members.
- Live mode: start a live session as leader and set any 4-digit PIN of your
  choice (the PIN only lets other leaders join that session). On a second
  device, tap "Unirme al directo" (Join) or scan the QR code: the song
  changes automatically when the leader changes it.
- Tuner: on any song, "..." menu > Afinador (uses the microphone; audio is
  analysed on the device and never recorded or sent).
- Report content: on any song, "Reportar error" / "Avisar de un fallo en
  esta línea".
The "Soy administrador" option is an internal tool for MCM's songbook
editors (to correct songs). It is not needed to use the app and is not
part of the customer-facing features.

Permissions: Local Network (to follow the leader over the choir's Wi-Fi
without internet), Camera (to scan setlist and live-session QR codes, and,
for editors, to photograph lyrics), Microphone (tuner only), Photos (editors
only, to read lyrics from a picture).

4. EXTERNAL SERVICES
- Google Firebase (Realtime Database, Anonymous Authentication, Cloud
  Functions): song catalogue updates, live sessions, shared setlists and
  choirs. Anonymous authentication gives each installation a random
  identifier; no personal data is requested.
- Expo (EAS Update): delivery of app updates.
- YouTube and Google Drive: some songs link to a reference recording or a
  file; they open the public page or an embedded player.
- MCM's own server: used only by the internal songbook editor.
No payment processors, advertising, tracking or AI services are used.

5. REGIONAL DIFFERENCES
The app works the same in all regions. Its interface and content are in
Spanish.

6. THIRD-PARTY MATERIAL
⚠️ [Describe the songs' rights here, see note below.]

7. IN-APP PURCHASES
None. The app is completely free, with no in-app purchases, subscriptions,
ads or paid content.

Thank you,
David Soler Balado
Movimiento Consolación para el Mundo
```

### 2b. Versión corta para el campo «Notas» (≤ 4000 caracteres)

```text
Screen recording (physical iPhone, latest iOS): [VIDEO LINK]

PURPOSE: MCM Cantoral is the free songbook of Movimiento Consolación para el
Mundo (Catholic movement, Spain) for choirs and musicians: lyrics and chords,
setlists, rehearsal and a live mode where every member's screen follows the
leader (over the internet or the choir's local Wi-Fi). First big use: the
"Villancicos Solidarios" charity carol event, 19 Dec 2026. Open to anyone.

ACCESS: no login, account or credentials. Everything works on first launch
and offline. Live mode: start a session as leader with any 4-digit PIN of
your choice; on a second device tap "Unirme al directo" or scan the QR.
"Soy administrador" is an internal tool for MCM's song editors, not needed.
Report content: "Reportar error" on any song.

PERMISSIONS: Local Network (follow the leader over Wi-Fi), Camera (QR codes),
Microphone (tuner only, audio never recorded or sent), Photos (editors only).

SERVICES: Google Firebase (Realtime Database, Anonymous Auth, Cloud
Functions), Expo EAS Update, YouTube/Google Drive links. No payments, ads,
tracking or AI.

REGIONS: same in all regions; Spanish only.
THIRD-PARTY MATERIAL: ⚠️ [same text as point 6]
IN-APP PURCHASES: none; the app is completely free.
```

## 3. Puntos con riesgo (leer antes de responder)

### ⚠️ Punto 6: derechos de las canciones

Es lo que más puede tumbar la revisión (letras y acordes de canciones de
terceros: guía 5.2.1). **Tiene que contestarlo MCM con la verdad**; no
afirmar licencias que no se tengan. Lo que suele valer, según el caso:

- Canciones **de autores de MCM** o cedidas: decirlo («written by members of
  the movement, who authorise their use»). Si hay alguna autorización por
  escrito, ofrecer enviarla.
- Canciones **tradicionales / dominio público** (muchos villancicos):
  decirlo.
- Cantos litúrgicos de terceros: es lo delicado. Si la entidad tiene algún
  permiso o licencia (p. ej. de la editorial o una licencia de reproducción
  para culto), citarla. Si no, describir el uso: cancionero interno sin ánimo
  de lucro, gratuito, sin audio, para el culto y la actividad del movimiento.
- Ayuda decir que **la misma colección ya está publicada en la App Store
  dentro de MCM App** (si es así, poner el nombre/enlace).

Plantilla (ajustar a la realidad):

```text
6. THIRD-PARTY MATERIAL
The songbook contains lyrics and chord charts (no audio) used in MCM's
liturgical celebrations and activities. [Most songs are traditional or in
the public domain (e.g. Christmas carols) / written by members of the
movement, who authorise their use / used under permission from ...]. The
same songbook is already available on the App Store inside "MCM App" by the
same organisation. The app is free and non-profit. We are happy to provide
any further documentation you may need.
```

### Contenido creado por usuarios (guía 1.2)

Los **coros** (cualquiera crea uno con un nombre y le sube repertorios) y los
**avisos** del directo son contenido de usuarios que otros ven. Hoy se
modera borrando desde el panel de admin, pero **no hay un botón de
«denunciar» en los coros**. Si Apple lo saca, la respuesta es añadir en la app
«Denunciar este coro» (+ ocultarlo en ese móvil) y un contacto publicado; es
cambio solo JS. Mientras, en la respuesta conviene no esconderlo: los coros
solo tienen un nombre y listas de canciones del catálogo (sin texto libre,
fotos ni mensajes entre usuarios) y MCM puede borrarlos.

### 3.2 «Apps para una organización»

Apple podría pensar que es solo para miembros de MCM (y mandarla a
distribución no listada). Por eso la respuesta insiste en que **cualquiera**
puede usarla y que no hay login.

### Código de administrador

No hace falta dárselo a Apple: no es una cuenta y da permisos de escritura
sobre el cantoral real. Si Apple lo pide expresamente, mejor preparar antes un
código temporal y cambiarlo después de la revisión.
