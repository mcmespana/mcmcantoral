import {
  STICKERS,
  apuntar,
  applyAciertitoUpdates,
  borrar,
  corregir,
  moverDeAño,
  ofYear,
  parseAciertitos,
  pickSticker,
  yearsOf,
} from '@/services/aciertitos/model';

const NOW = Date.UTC(2026, 11, 20, 20);
const RAW = {
  a: { y: 2026, t: 'La iglesia, revisada', e: '🥳', at: 1, o: 1 },
  b: { y: 2026, t: 'Cero cables de menos', e: '🦄', at: 1, o: 2, by: 'DP' },
  c: { y: 2026, t: 'Sin pegatina', at: 1, o: 3 },
  v: { y: 2025, t: 'Uno viejo', e: '🍕', at: 1, o: 1 },
  mal: { y: 2026, t: '   ' },
  peor: 'basura',
};

describe('aciertitos', () => {
  it('lee lo bueno, tira lo que no se entiende y no deja ninguno sin pegatina', () => {
    const l = parseAciertitos(RAW);
    expect(l.map((a) => a.id).sort()).toEqual(['a', 'b', 'c', 'v']);
    expect(l.find((a) => a.id === 'b')).toMatchObject({
      sticker: '🦄',
      by: 'DP',
    });
    expect(l.find((a) => a.id === 'c')?.sticker).toBe(STICKERS[0]);
    expect(parseAciertitos(null)).toEqual([]);
  });

  it('años: los que hay y el de ahora, el más nuevo primero', () => {
    const l = parseAciertitos(RAW);
    expect(yearsOf(l, NOW)).toEqual([2026, 2025]);
    expect(yearsOf([], Date.UTC(2027, 5, 1))).toEqual([2027]);
  });

  it('por año: el último que se apuntó, arriba', () => {
    const l = parseAciertitos(RAW);
    expect(ofYear(l, 2026).map((a) => a.id)).toEqual(['c', 'b', 'a']);
    expect(ofYear(l, 2030)).toEqual([]);
  });

  it('la pegatina sale de la lista, con cualquier número del azar', () => {
    expect(STICKERS).toContain(pickSticker());
    expect(pickSticker(() => 0)).toBe(STICKERS[0]);
    // 0,9999… no se sale de la lista.
    expect(pickSticker(() => 0.999999)).toBe(STICKERS[STICKERS.length - 1]);
    expect(new Set(STICKERS).size).toBe(STICKERS.length);
  });

  it('apuntar varios de golpe (uno por línea), cada uno con su pegatina y quién', () => {
    let n = 0;
    const u = apuntar(parseAciertitos(RAW), 2026, '- Uno\n\n• Dos ', {
      by: 'IR',
      now: NOW,
      rand: () => (n++ % 10) / 10,
    });
    const vals = Object.values(u) as {
      t: string;
      e: string;
      o: number;
      by: string;
    }[];
    expect(vals.map((v) => v.t)).toEqual(['Uno', 'Dos']);
    expect(vals.every((v) => v.by === 'IR')).toBe(true);
    expect(vals.every((v) => STICKERS.includes(v.e))).toBe(true);
    const l = parseAciertitos(applyAciertitoUpdates(RAW, u));
    // El último que se apuntó, el primero de la lista.
    expect(
      ofYear(l, 2026)
        .map((a) => a.text)
        .slice(0, 2),
    ).toEqual(['Dos', 'Uno']);
  });

  it('apuntar sin texto no escribe nada', () => {
    expect(apuntar([], 2026, '  \n - \n', { now: NOW })).toEqual({});
  });

  it('corregir, pasar de año y borrar', () => {
    let raw: unknown = RAW;
    raw = applyAciertitoUpdates(raw, corregir('a', '  La iglesia, perfecta '));
    raw = applyAciertitoUpdates(raw, corregir('b', '   '));
    raw = applyAciertitoUpdates(raw, moverDeAño('v', 2026));
    raw = applyAciertitoUpdates(raw, borrar('c'));
    const l = parseAciertitos(raw);
    expect(l.find((a) => a.id === 'a')?.text).toBe('La iglesia, perfecta');
    expect(l.find((a) => a.id === 'b')?.text).toBe('Cero cables de menos');
    expect(l.find((a) => a.id === 'v')?.year).toBe(2026);
    expect(l.find((a) => a.id === 'c')).toBeUndefined();
  });
});
