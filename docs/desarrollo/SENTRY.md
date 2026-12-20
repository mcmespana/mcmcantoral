# Sentry en el Cantoral

> **Mismo sistema que MCM App** (decisión del usuario, 20/12/2026: «para ser
> coherentes»). El documento de referencia es el de MCM App
> (`mcmespana/mcmapp` → `docs/desarrollo/SENTRY.md`); aquí solo va lo propio
> del Cantoral. Los ficheros `utils/sentry.ts`, `utils/sentryFilter.ts`,
> `utils/networkErrors.ts`, `utils/logger.ts` y sus tests son **copias** de
> los de MCM App: un cambio en uno se lleva al otro (`docs/DIVERGENCIAS.md`).

## Dónde se mira

Organización `mcm-developers` (región `de.sentry.io`), proyecto **`mcmapp`**:
las dos apps reportan al mismo proyecto. Se distinguen por el `release`:

- Cantoral: `com.familiaconsolacion.mcmcantoral@…` (iOS),
  `com.mcmespana.mcmcantoral@…` (Android).
- MCM App: `com.familiaconsolacion.mcmapp@…`.

Para ver solo el Cantoral: `release:com.familiaconsolacion.mcmcantoral*`.

## La regla (la misma que en MCM App)

| Qué                                                       | Adónde va                                                                 |
| --------------------------------------------------------- | ------------------------------------------------------------------------- |
| Crashes, excepciones sin capturar, `logger.error`         | Issue                                                                     |
| `logger.warn`                                             | Issue (warning), titulado y agrupado por su texto sin ids (`groupingKey`) |
| `logger.observe(mensaje, atributos)`                      | «Logs» de Sentry, sin issue                                               |
| Sin red, plazo agotado (`TimeoutError`), servicios caídos | No se manda (`isNoise` / `filterEvent`)                                   |
| `logger.debug/info/log`                                   | Nada (solo consola en desarrollo)                                         |

- **Los mensajes no llevan pila** (`attachStacktrace: false`): con ella Sentry
  los titulaba «warn» y mezclaba avisos distintos en una issue (pasó con
  MCMAPP-3D en los Villancicos Solidarios, 19/12/2026).
- Lo esperable que no es un fallo (la letra que iOS cierra y se recarga sola)
  va como `logger.info`.
- Si un ruido nuevo llena Sentry, su patrón va en `utils/networkErrors.ts`
  **con un test** con el mensaje real, en las dos apps.

## Source maps de cada OTA

Como en MCM App: `metro.config.js` usa `getSentryExpoConfig` (un debug ID en
cada bundle) y `ota-preview.yml` / `ota-production.yml` exportan con
`expo export --source-maps`, publican esa carpeta (`eas update --skip-bundler
--input-dir dist`) y suben su mapa (`npx sentry-expo-upload-sourcemaps dist`).

Necesita el secret de GitHub **`SENTRY_AUTH_TOKEN`** en `mcmespana/mcmcantoral`
(el mismo tipo de token que el de MCM App). Sin él la OTA sale igual y el run
deja un aviso amarillo «Falta el secret SENTRY_AUTH_TOKEN».

## Revisión tras los Villancicos Solidarios (20/12/2026)

Ningún crash del Cantoral el 19/12. Resueltas: MCMAPP-40 (bucle de apuntes,
arreglado el 17/12), -45 (clave `vs26`, 18/12), -3F/-47/-42 (sin red, la letra
que se recarga, la OTA en segundo plano: ahora no llegan), -3D (mezclaba la
hoja que no se abría —ahora con reintento, `components/sheet/presentWithRetry.ts`—
y el inicio anónimo sin red), -3Z, -3H, -41. Queda abierta **MCMAPP-43**: la
función `mapeoIa` contesta «not-found»; hay que comprobar que está desplegada
(codebase `cantoral`) con el nombre y la región que usa `services/mapeo/ia.ts`.
