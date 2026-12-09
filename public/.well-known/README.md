# Universal Links / App Links

Estos dos archivos hacen que iOS y Android abran
`https://mcmcantoral.expo.app/{playlist,coro,cancion}?…` directamente en la
app instalada, en vez de en el navegador. Los vigila
`__tests__/wellKnownLinks.test.ts`.

## `apple-app-site-association`

- **Sin extensión** (Apple lo exige), servido desde
  `https://mcmcantoral.expo.app/.well-known/apple-app-site-association`.
- App ID: `5P53S6QB23.com.familiaconsolacion.mcmcantoral` (Team ID +
  `ios.bundleIdentifier` de `app.json`).
- Apple lo cachea con ganas: tras un cambio, la primera apertura puede tardar.

## `assetlinks.json`

- Servido desde `https://mcmcantoral.expo.app/.well-known/assetlinks.json`.
- Paquete `com.mcmespana.mcmcantoral` (`android.package` de `app.json`).
- Huellas SHA-256 (9/12/2026), de Play Console → Integridad de la aplicación:
  - las tres primeras, de Google (firma de aplicaciones de Play);
  - `DE:F1:6C:…:F2:44`, la **clave de subida** de EAS (comprobada en el
    certificado del `.aab` de producción), para builds firmadas fuera de Play.
    Si Play rota la clave de firma, añadir la nueva aquí.

## Despliegue

Están en `public/`, así que `expo export -p web` los copia a
`dist/.well-known/`. La web se publica al subir a la rama `production`
(`deploy-web.yml`). Tras desplegar, comprobar:

- iOS: https://app-site-association.cdn-apple.com/a/v1/mcmcantoral.expo.app
- Android: Play Console → Crecimiento → Enlaces profundos.
