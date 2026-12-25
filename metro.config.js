// metro.config.js
// `getSentryExpoConfig` = el `getDefaultConfig` de Expo + un debug ID en cada
// bundle (como en MCM App). Con él, Sentry casa cada error con el source map
// de SU bundle (el de la build o el de cada OTA). Ver `docs/desarrollo/SENTRY.md`.
const { getSentryExpoConfig } = require('@sentry/react-native/metro');
const { withUniwindConfig } = require('uniwind/metro');
const path = require('path');

/** Bloquea una carpeta de ESTE proyecto (no la de una copia de dentro). */
const ownDirOnly = (dir) =>
  new RegExp(
    '^' +
      path.resolve(__dirname, dir).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') +
      '[\\\\/]',
  );

// metro.config.js
module.exports = (() => {
  const config = getSentryExpoConfig(__dirname);

  // Añadimos 'cho' al listado de asset extensions
  config.resolver.assetExts.push('cho');

  // `store-assets/` es el editor de capturas de las tiendas (Next.js): no es
  // parte de la app y Metro no tiene que vigilarlo ni resolver nada de ahí.
  config.resolver.blockList = [
    ...[].concat(config.resolver.blockList ?? []),
    /[\\/]store-assets[\\/].*/,
    // Las copias de trabajo de los agentes (`.claude/worktrees/…`, fuera de
    // git): son otras copias del repo y Metro no tiene que vigilarlas.
    ownDirOnly('.claude'),
  ];

  // `inlineRequires`: cada módulo se ejecuta la primera vez que se USA, no al
  // cargar el bundle (así viene de serie en React Native; en Expo, apagado).
  // Lo que tenga que correr al arrancar se importa sin nombre en
  // `utils/arranque.ts`: esos no se retrasan. Lo vigila
  // `__tests__/arranqueImports.test.ts`.
  const baseTransformOptions = config.transformer.getTransformOptions;
  config.transformer.getTransformOptions = async (...args) => {
    const base = await baseTransformOptions(...args);
    return { ...base, transform: { ...base.transform, inlineRequires: true } };
  };

  // Interceptar jspdf y html2canvas para que resuelvan a nuestro mock y no rompan Expo
  config.resolver.resolveRequest = (context, moduleName, platform) => {
    if (moduleName === 'jspdf' || moduleName === 'html2canvas') {
      return {
        type: 'sourceFile',
        filePath: require('path').resolve(__dirname, 'mock-jspdf.js'),
      };
    }
    // Opcionalmente hacer que context maneje la lógica por defecto si no es jsPDF
    return context.resolveRequest(context, moduleName, platform);
  };

  return withUniwindConfig(config, {
    cssEntryFile: './global.css',
  });
})();
