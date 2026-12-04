/**
 * Las frases de la pantalla de actualización (`utils/otaPhrases.ts`): texto
 * libre, así que el test no juzga el cariño; vigila lo que se rompe sin que se
 * note (largas, repetidas, técnicas, gritonas) y que la mezcla no pierda nada.
 */
import {
  OTA_CHRISTMAS_PHRASES,
  OTA_PHRASES,
  orderPhrases,
  phraseAt,
  phrasesFor,
  shufflePhrases,
} from '@/utils/otaPhrases';

const ALL = [...OTA_PHRASES, ...OTA_CHRISTMAS_PHRASES];

const seq = (seed: number) => {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
};

describe('frases', () => {
  it('hay entre 8 y 12 de siempre y alguna de Navidad', () => {
    expect(OTA_PHRASES.length).toBeGreaterThanOrEqual(8);
    expect(OTA_PHRASES.length).toBeLessThanOrEqual(12);
    expect(OTA_CHRISTMAS_PHRASES.length).toBeGreaterThanOrEqual(3);
  });

  it('cortas, limpias y sin repetir', () => {
    for (const p of ALL) {
      expect(p.trim()).toBe(p);
      expect(p.length).toBeGreaterThan(5);
      expect(p.length).toBeLessThanOrEqual(35);
      expect(p).not.toMatch(/[!¡]/);
    }
    const lower = ALL.map((p) => p.toLowerCase());
    expect(new Set(lower).size).toBe(lower.length);
  });

  it('nada técnico', () => {
    const tech = /\b(ota|descarg|versi[oó]n|actualiz|servidor|app)\w*/i;
    expect(ALL.filter((p) => tech.test(p))).toEqual([]);
  });
});

describe('phrasesFor / orderPhrases', () => {
  it('fuera de Navidad, solo las de siempre', () => {
    expect(phrasesFor('normal')).toEqual(OTA_PHRASES);
    expect([...orderPhrases('normal', seq(3))].sort()).toEqual(
      [...OTA_PHRASES].sort(),
    );
  });

  it('en Navidad entran todas y empieza por un villancico', () => {
    const order = orderPhrases('navidad', seq(5));
    expect([...order].sort()).toEqual([...ALL].sort());
    expect(OTA_CHRISTMAS_PHRASES).toContain(order[0]);
    // Alternadas: la segunda es de las de siempre.
    expect(OTA_PHRASES).toContain(order[1]);
  });
});

describe('shufflePhrases', () => {
  it('no pierde ni inventa y no toca el original', () => {
    const before = [...OTA_PHRASES];
    expect([...shufflePhrases(OTA_PHRASES)].sort()).toEqual([...before].sort());
    expect([...OTA_PHRASES]).toEqual(before);
  });

  it('es determinista con el mismo azar y cambia con otro', () => {
    expect(shufflePhrases(OTA_PHRASES, seq(7))).toEqual(
      shufflePhrases(OTA_PHRASES, seq(7)),
    );
    expect(shufflePhrases(OTA_PHRASES, seq(7))).not.toEqual(
      shufflePhrases(OTA_PHRASES, seq(11)),
    );
  });
});

describe('phraseAt', () => {
  it('da la vuelta al llegar al final', () => {
    const order = ['a', 'b', 'c'];
    expect(phraseAt(order, 0)).toBe('a');
    expect(phraseAt(order, 4)).toBe('b');
    expect(phraseAt(order, -1)).toBe('c');
  });
});
