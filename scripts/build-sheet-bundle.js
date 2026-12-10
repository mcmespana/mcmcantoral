#!/usr/bin/env node
/**
 * Empaqueta la hoja de canción de la app (`utils/songDocumentBundle.ts`) en un
 * solo fichero para la vista previa del admin del cantoral.
 *
 *   npm run build:sheet-bundle                 # → ../mcmapp-cantoral/scripts/admin/static/mcm-sheet.js
 *   npm run build:sheet-bundle -- --out x.js   # a otro sitio
 *
 * Después, commitear `mcm-sheet.js` en el repo del cantoral. Ver
 * `docs/funcionalidades/HOJA_CANCION.md` («El admin del cantoral»).
 */
const path = require('path');
const fs = require('fs');
const { execSync } = require('child_process');
const esbuild = require('esbuild');

const root = path.join(__dirname, '..');
const args = process.argv.slice(2);
const outArg = args.indexOf('--out');
// El cantoral, al lado del repo. Aquí la app está en la raíz; en MCM App, en
// `mcm-app/` (de ahí el `../..` heredado, que aquí no encontraba nada).
const SHEET_IN_CANTORAL = 'mcmapp-cantoral/scripts/admin/static/mcm-sheet.js';
const sibling =
  ['..', '../..']
    .map((up) => path.join(root, up, SHEET_IN_CANTORAL))
    .find((p) => fs.existsSync(path.dirname(p))) ||
  path.join(root, '..', SHEET_IN_CANTORAL);
const out = outArg >= 0 ? path.resolve(args[outArg + 1]) : sibling;

let commit = 'desconocido';
try {
  commit = execSync('git rev-parse --short HEAD', { cwd: root })
    .toString()
    .trim();
} catch {
  /* sin git: da igual */
}

if (!fs.existsSync(path.dirname(out))) {
  process.stderr.write(
    `No existe ${path.dirname(out)}. ¿Está el repo del cantoral al lado? Usa --out.\n`,
  );
  process.exit(1);
}

esbuild
  .build({
    entryPoints: [path.join(root, 'utils/songDocumentBundle.ts')],
    bundle: true,
    minify: true,
    format: 'iife',
    target: ['es2019'],
    platform: 'browser',
    outfile: out,
    tsconfig: path.join(root, 'tsconfig.json'),
    define: { __DEV__: 'false', 'process.env.NODE_ENV': '"production"' },
    banner: {
      js:
        `/* mcm-sheet.js — GENERADO, no editar. Hoja de canción de la app MCM ` +
        `(utils/songDocument*.ts de MCM App o MCM Cantoral, commit ${commit}). ` +
        `Regenerar con «npm run build:sheet-bundle» . */`,
    },
    logLevel: 'warning',
  })
  .then(() => {
    const kb = Math.round(fs.statSync(out).size / 1024);
    process.stdout.write(`✅ ${out} (${kb} KB, commit ${commit})\n`);
  })
  .catch(() => process.exit(1));
