/**
 * Las notas que bailan (`utils/otaNotes.ts`): la tabla es decoración, pero un
 * bucle que da tirones o una nota fuera de pantalla se nota; esto lo vigila.
 */
import { NOTE_SPECS, noteFrame } from '@/utils/otaNotes';

const HEIGHT = 800;

describe('NOTE_SPECS', () => {
  it('entre 8 y 14 notas, con balanceos enteros y dentro de la pantalla', () => {
    expect(NOTE_SPECS.length).toBeGreaterThanOrEqual(8);
    expect(NOTE_SPECS.length).toBeLessThanOrEqual(14);
    for (const s of NOTE_SPECS) {
      expect(Number.isInteger(s.turns)).toBe(true);
      expect(s.x).toBeGreaterThan(0);
      expect(s.x).toBeLessThan(1);
      expect(s.phase).toBeGreaterThanOrEqual(0);
      expect(s.phase).toBeLessThan(1);
    }
  });

  it('varían de tamaño y de velocidad', () => {
    expect(new Set(NOTE_SPECS.map((s) => s.size)).size).toBeGreaterThan(5);
    expect(new Set(NOTE_SPECS.map((s) => s.riseMs)).size).toBeGreaterThan(5);
  });
});

describe('noteFrame', () => {
  const spec = NOTE_SPECS[0];

  it('entra y sale con fundido: el salto del bucle no se ve', () => {
    expect(noteFrame(spec, 0, HEIGHT).opacity).toBe(0);
    expect(noteFrame(spec, 1, HEIGHT).opacity).toBe(0);
    expect(noteFrame(spec, 0.5, HEIGHT).opacity).toBe(spec.opacity);
  });

  it('sube: de abajo del todo a por encima del borde', () => {
    expect(noteFrame(spec, 0, HEIGHT).translateY).toBe(HEIGHT);
    expect(noteFrame(spec, 1, HEIGHT).translateY).toBeLessThan(0);
    expect(noteFrame(spec, 0.6, HEIGHT).translateY).toBeLessThan(
      noteFrame(spec, 0.3, HEIGHT).translateY,
    );
  });

  it('el balanceo cierra el ciclo (q=0 y q=1 coinciden)', () => {
    const a = noteFrame(spec, 0, HEIGHT);
    const b = noteFrame(spec, 1, HEIGHT);
    expect(b.translateX).toBeCloseTo(a.translateX, 6);
    expect(b.rotate).toBeCloseTo(a.rotate, 6);
  });

  it('la versión quieta (reducir movimiento) no desaparece y es más tenue', () => {
    const f = noteFrame(spec, spec.phase, HEIGHT, true);
    expect(f.opacity).toBeGreaterThan(0);
    expect(f.opacity).toBeLessThan(spec.opacity);
  });
});
