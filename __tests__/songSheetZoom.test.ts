/**
 * Zoom hacia arriba de la hoja (`utils/songSheetZoom.ts`): si la canción
 * cabe con sitio de sobra, la letra crece, pero nunca más allá de
 * `MAX_UP_PX` ni por debajo del tamaño elegido. Se evalúa el script tal
 * cual, sin DOM.
 */
import { SHEET_LAYOUT_JS } from '@/utils/songSheetLayout';

interface Zoom {
  upScales: (base: number, maxScale: number) => number[];
  largestFitting: (scales: number[], test: (s: number) => boolean) => number;
}

function load(): Zoom {
  const win: { __SONG_LAYOUT__?: Zoom } = {};
  new Function('window', 'document', SHEET_LAYOUT_JS)(win, undefined);
  return win.__SONG_LAYOUT__!;
}

const Z = load();

describe('upScales', () => {
  it('solo sube: todas por encima de 1, de menor a mayor', () => {
    const s = Z.upScales(16, Infinity);
    expect(s.length).toBeGreaterThan(3);
    expect(s.every((x) => x > 1)).toBe(true);
    expect([...s].sort((a, b) => a - b)).toEqual(s);
  });

  it('nunca pasa de 44 px de letra', () => {
    for (const base of [16, 20, 25.6, 32]) {
      for (const s of Z.upScales(base, Infinity)) {
        expect(base * s).toBeLessThanOrEqual(44);
      }
    }
    // Pantalla completa con letra grande: ya no hay sitio para subir.
    expect(Z.upScales(44, Infinity)).toEqual([]);
  });

  it('respeta el tope de la regla de tres', () => {
    expect(Z.upScales(16, 1.25).every((x) => x <= 1.25)).toBe(true);
    expect(Z.upScales(16, 1.03)).toEqual([]);
  });
});

describe('largestFitting', () => {
  const scales = [1.06, 1.12, 1.2, 1.3, 1.4, 1.5, 1.65, 1.8];

  it('da la mayor que cabe, con pocas pruebas', () => {
    for (const limit of [1.06, 1.2, 1.4, 1.8]) {
      let tries = 0;
      const got = Z.largestFitting(scales, (s) => {
        tries++;
        return s <= limit;
      });
      expect(got).toBe(limit);
      expect(tries).toBeLessThanOrEqual(4);
    }
  });

  it('0 si no cabe ninguna (se queda a su tamaño)', () => {
    expect(Z.largestFitting(scales, () => false)).toBe(0);
    expect(Z.largestFitting([], () => true)).toBe(0);
  });
});
