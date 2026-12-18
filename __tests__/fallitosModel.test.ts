import {
  apuntar,
  applyUpdates,
  borrar,
  corregir,
  marcar,
  moverDeAño,
  ofYear,
  parseFallitos,
  summaryOf,
  yearsOf,
} from '@/services/fallitos/model';

const NOW = Date.UTC(2026, 11, 18, 20);
const RAW = {
  a: { y: 2026, t: 'No revisamos la iglesia', at: 1, o: 2 },
  b: { y: 2026, t: 'Faltaron taburetes', at: 1, o: 1, d: true, by: 'DP' },
  c: { y: 2026, t: 'Coche lleno', at: 1, o: 3 },
  v: { y: 2025, t: 'Un fallito viejo', at: 1, o: 1 },
  mal: { y: 2026, t: '   ' },
  peor: 'basura',
};

describe('fallitos', () => {
  it('lee lo bueno y tira lo que no se entiende', () => {
    const l = parseFallitos(RAW);
    expect(l.map((f) => f.id).sort()).toEqual(['a', 'b', 'c', 'v']);
    expect(l.find((f) => f.id === 'b')).toMatchObject({ done: true, by: 'DP' });
    expect(parseFallitos(null)).toEqual([]);
  });

  it('años: los que hay y el de ahora, el más nuevo primero', () => {
    const l = parseFallitos(RAW);
    expect(yearsOf(l, NOW)).toEqual([2026, 2025]);
    expect(yearsOf([], Date.UTC(2027, 5, 1))).toEqual([2027]);
  });

  it('por año: lo pendiente en orden y lo arreglado al final', () => {
    const l = parseFallitos(RAW);
    expect(ofYear(l, 2026).map((f) => f.id)).toEqual(['a', 'c', 'b']);
    expect(summaryOf(ofYear(l, 2026))).toBe('3 fallitos · 1 arreglado');
    expect(summaryOf([])).toBe('Ningún fallito apuntado');
  });

  it('apuntar varios de golpe (uno por línea) al final, con quién', () => {
    let n = 0;
    const u = apuntar(parseFallitos(RAW), 2026, '- Uno\n\n• Dos ', {
      by: 'IR',
      now: NOW,
      rand: () => (n++ % 10) / 10,
    });
    const vals = Object.values(u) as { t: string; o: number; by: string }[];
    expect(vals.map((v) => v.t)).toEqual(['Uno', 'Dos']);
    expect(vals.every((v) => v.by === 'IR')).toBe(true);
    const l = parseFallitos(applyUpdates(RAW, u));
    expect(
      ofYear(l, 2026)
        .map((f) => f.text)
        .slice(-3),
    ).toEqual(['Uno', 'Dos', 'Faltaron taburetes']);
  });

  it('marcar, corregir, cambiar de año y borrar', () => {
    let raw = applyUpdates(RAW, marcar('a', true));
    raw = applyUpdates(raw, corregir('c', '  Vaciar el coche antes  '));
    raw = applyUpdates(raw, moverDeAño('b', 2027));
    raw = applyUpdates(raw, borrar('v'));
    const l = parseFallitos(raw);
    expect(l.find((f) => f.id === 'a')?.done).toBe(true);
    expect(l.find((f) => f.id === 'c')?.text).toBe('Vaciar el coche antes');
    expect(l.find((f) => f.id === 'b')).toMatchObject({
      year: 2027,
      done: false,
    });
    expect(l.find((f) => f.id === 'v')).toBeUndefined();
    expect(corregir('c', '   ')).toEqual({});
    expect(applyUpdates(RAW, marcar('a', false))).toMatchObject({
      a: { t: 'No revisamos la iglesia' },
    });
  });
});
