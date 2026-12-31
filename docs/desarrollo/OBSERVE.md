# Expo Observe en el Cantoral

> Rendimiento real en los móviles de la gente. Código: `utils/observe.ts`.
> MCM App lleva lo mismo sin medir pantalla por pantalla (`docs/desarrollo/OBSERVE.md` de `mcmapp`).

## Dónde se mira

expo.dev → cuenta `mcmespana` → proyecto **`mcmcantoral`** → pestaña **Observe**. O en
la terminal: `eas observe:metrics-summary` y `eas observe:routes`.

## Qué manda

- **Arranque**: primer pintado, cuándo se puede usar, carga del bundle y
  descarga de cada OTA. **Crashes nativos.**
- **Cada pantalla**: cuánto tarda en pintarse. En categorías, lista, canción,
  repertorio y evento, también cuándo se puede usar
  (`<ObserveInteractiveMarker />` al final de lo que se pinta con los datos ya).

- **Los errores de JS no**, mientras Sentry esté encendido: `utils/sentryFilter.ts`
  quita de cada mensaje las URLs con datos de personas, y Observe no tiene un
  filtro así. Sin DSN de Sentry, sí los recoge Observe.
- Nada en web ni desde builds de desarrollo. Para probarlo en una,
  `dispatchInDebug: true` en `utils/observe.ts`, y quitarlo después.
- El plan gratis son 100.000 eventos al mes. Si se queda corto, `sampleRate`
  en `Observe.configure()`.

## Reglas

- **Una sola llamada a `Observe.configure()`**, en `utils/observe.ts`: cada una
  sustituye a la anterior entera.
- **Ningún param de ruta sale del móvil** (claves de directo, códigos, ids): una
  pantalla con un param nuevo lo apunta en `HIDDEN_ROUTE_PARAMS`. Lo vigila
  `__tests__/observeParamsGuard.test.ts`.
- `uploadSourceMaps` y `ios.uploadDebugSymbols` (`eas.json`, perfil
  `production`) suben lo que hace falta para leer los fallos con nombres.
- **`android.uploadDebugSymbols` no se pone**: lo admite EAS CLI desde la 28.3,
  pero al lanzar la 1.2 el 31/12/2026 Expo rechazó con él todo el `eas.json`
  («is not allowed», igual que la 28.2). Los fallos de Java y Kotlin se leen
  con nombres en Play Console, que recibe el mapa dentro del `.aab`.
- Al publicar, las fichas de privacidad de App Store y Play tienen que
  declarar **datos de rendimiento y de fallos**, no vinculados a la persona.
