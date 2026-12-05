/**
 * Las pantallas leen el almacén de montajes por `useMontajeRead`, nunca a
 * pelo en el render: el React Compiler memoriza `montajeStore.montaje(id)`
 * por `id` y la pantalla no se entera de los cambios (pasó el 5/12/2026: el
 * montaje recién creado se quedaba cargando para siempre).
 */
import fs from 'fs';
import path from 'path';

const ROOT = path.join(__dirname, '..');
const READS = /montajeStore\.(montaje|meta|index|cached|people)\(/;

function files(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return files(p);
    return /\.tsx?$/.test(e.name) ? [p] : [];
  });
}

describe('lecturas del almacén de montajes', () => {
  it('en pantallas y componentes, solo dentro de useMontajeRead', () => {
    const bad: string[] = [];
    for (const dir of ['screens', 'components', 'app']) {
      for (const f of files(path.join(ROOT, dir))) {
        const lines = fs.readFileSync(f, 'utf8').split('\n');
        lines.forEach((line, i) => {
          if (!READS.test(line)) return;
          const around = `${lines[i - 1] ?? ''}\n${line}`;
          if (!/useMontajeRead\(/.test(around)) {
            bad.push(`${path.relative(ROOT, f)}:${i + 1}`);
          }
        });
      }
    }
    expect(bad).toEqual([]);
  });
});
