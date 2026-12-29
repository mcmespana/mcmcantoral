/**
 * Expo Observe manda los params de cada ruta salvo los que se le nombran
 * (`utils/observe.ts`). Aquí llevan claves de directo y códigos de lista: si
 * una pantalla estrena un param y no se apunta allí, esto se pone en rojo.
 */
import fs from 'fs';
import path from 'path';
import { HIDDEN_ROUTE_PARAMS } from '@/utils/observe';

const ROOT = path.join(__dirname, '..');
const DIRS = ['app', 'components', 'hooks', 'screens', 'services', 'utils'];

function walk(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) return walk(full);
    return /\.tsx?$/.test(e.name) ? [full] : [];
  });
}

const all = (re: RegExp, text: string) =>
  [...text.matchAll(re)].map((m) => m[1]);

/** Params declarados en `useLocalSearchParams<…>`, enlaces y carpetas `[x]`. */
function paramsIn(file: string): string[] {
  const src = fs.readFileSync(file, 'utf8');
  const types = [
    ...all(/use(?:Local|Global)SearchParams<([\s\S]*?)>\(/g, src),
    ...all(/interface SongRouteParams \{([\s\S]*?)\n\}/g, src),
  ];
  return [
    ...types.flatMap((t) => all(/(?:^|[\s{])(\w+)\??:/g, t)),
    ...all(/\/(?:playlist|coro|letra|cancion)\?(\w+)=/g, src),
    ...all(/\[(?:\.\.\.)?([\w-]+)\]/g, path.relative(ROOT, file)),
  ];
}

it('Expo Observe no manda ningún param de ruta', () => {
  const found = new Set(
    DIRS.flatMap((d) => walk(path.join(ROOT, d))).flatMap(paramsIn),
  );
  // Que el rastreo siga encontrando algo (si no, el test no vigila nada).
  expect(found).toContain('c');
  expect(found).toContain('filename');
  const missing = [...found].filter((k) => !HIDDEN_ROUTE_PARAMS.includes(k));
  expect(missing).toEqual([]);
});
