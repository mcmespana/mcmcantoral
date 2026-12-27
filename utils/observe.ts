// Expo Observe: cuánto tardan la app y cada pantalla en abrirse, y los crashes
// nativos, en expo.dev → proyecto → Observe. Lo carga `@/utils/arranque` y no
// hace nada en web. Las builds de desarrollo no mandan datos.
//
// Los errores de JS NO van aquí si Sentry está encendido: Sentry quita antes
// los datos de personas (`utils/sentryFilter.ts`) y Observe los mandaría tal
// cual. Ver `docs/desarrollo/OBSERVE.md`.

import { Observe } from 'expo-observe';

import { isSentryEnabled, resolveEnvironment } from '@/utils/sentry';

/**
 * Params de ruta que no salen del móvil: claves de directo, códigos de lista,
 * ids… Son TODOS los de la app, porque para medir basta con el nombre de la
 * pantalla. Si una pantalla estrena uno, se apunta aquí (lo vigila
 * `__tests__/observeParamsGuard.test.ts`).
 */
export const HIDDEN_ROUTE_PARAMS = [
  'anchor',
  'asignar',
  'c',
  'capoOverride',
  'cat',
  'categoryId',
  'categoryName',
  'code',
  'coro',
  'currentIndex',
  'd',
  'dentro',
  'f',
  'fecha',
  'ficha',
  'filename',
  'firebaseCategory',
  'focus',
  'hoja',
  'id',
  'line',
  'list',
  'listCategory',
  'lista',
  'lugar',
  'modo',
  'not-found',
  'nueva',
  'p',
  'params',
  'pieza',
  'screen',
  'source',
  'sub',
  'suelta',
  'transpose',
  'vista',
];

Observe.configure({
  environment: resolveEnvironment(),
  errorHandlingEnabled: !isSentryEnabled,
  integrations: { 'expo-router': { filteredParams: HIDDEN_ROUTE_PARAMS } },
});
