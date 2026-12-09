/**
 * Lo que Google Play pide al binario de Android (usuario 09/12/2026): R8 con
 * reducción de recursos y `expo-system-ui` para que el modo claro/oscuro
 * automático (`userInterfaceStyle`) llegue a Android. Si alguien quita una de
 * las dos, Play vuelve a avisar en la siguiente build sin que nadie se entere.
 */
import fs from 'fs';
import path from 'path';

const root = path.join(__dirname, '..');
const read = (f: string) =>
  JSON.parse(fs.readFileSync(path.join(root, f), 'utf8'));

const app = read('app.json').expo;
const pkg = read('package.json');

function buildProperties(): Record<string, unknown> {
  const entry = (app.plugins as unknown[]).find(
    (p) => Array.isArray(p) && p[0] === 'expo-build-properties',
  ) as [string, { android?: Record<string, unknown> }] | undefined;
  return entry?.[1]?.android ?? {};
}

describe('build de Android para Play', () => {
  it('R8 activo con reducción de recursos', () => {
    const android = buildProperties();
    expect(android.enableMinifyInReleaseBuilds).toBe(true);
    expect(android.enableShrinkResourcesInReleaseBuilds).toBe(true);
  });

  it('expo-system-ui instalado si el estilo es automático', () => {
    expect(app.userInterfaceStyle).toBe('automatic');
    expect(pkg.dependencies['expo-system-ui']).toBeDefined();
  });
});
