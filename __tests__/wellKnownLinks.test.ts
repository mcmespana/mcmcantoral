/**
 * Los ficheros de Universal Links / App Links tienen que apuntar a ESTA app
 * (el fork heredó los de MCM App y los enlaces dejaban de abrir la app sin
 * que nada fallara).
 */
import fs from 'fs';
import path from 'path';

const root = path.resolve(__dirname, '..');
const read = (p: string) =>
  JSON.parse(fs.readFileSync(path.join(root, p), 'utf8'));
const expo = read('app.json').expo;

describe('public/.well-known', () => {
  it('apple-app-site-association usa el bundle de la app', () => {
    const aasa = read('public/.well-known/apple-app-site-association');
    const ids: string[] = aasa.applinks.details.flatMap(
      (d: { appIDs: string[] }) => d.appIDs,
    );
    expect(ids).toEqual([
      `${expo.ios.appleTeamId}.${expo.ios.bundleIdentifier}`,
    ]);
  });

  it('assetlinks.json usa el paquete de Android y huellas reales', () => {
    const [link] = read('public/.well-known/assetlinks.json');
    expect(link.target.package_name).toBe(expo.android.package);
    expect(link.target.sha256_cert_fingerprints.length).toBeGreaterThan(0);
    for (const fp of link.target.sha256_cert_fingerprints) {
      expect(fp).toMatch(/^([0-9A-F]{2}:){31}[0-9A-F]{2}$/);
    }
  });

  it('los dos cubren las rutas que la app abre por https', () => {
    const hosts = expo.android.intentFilters
      .flatMap(
        (f: { data: { host?: string; pathPrefix?: string }[] }) => f.data,
      )
      .filter((d: { host?: string }) => d.host === 'mcmcantoral.expo.app')
      .map((d: { pathPrefix: string }) => d.pathPrefix);
    const aasa = read('public/.well-known/apple-app-site-association');
    const paths = aasa.applinks.details[0].components.map(
      (c: { '/': string }) => c['/'],
    );
    for (const p of hosts) expect(paths).toContain(p);
  });
});
