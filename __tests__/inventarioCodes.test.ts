import { setIn } from '@/services/montaje/model';
import {
  buildIndex,
  cleanScan,
  etiquetarFicha,
  etiquetarPieza,
  parseInventario,
  porCodigo,
  ponerQR,
  qrNumber,
  siguientesQR,
  sinEtiqueta,
  type Change,
  type Ctx,
  type Index,
} from '@/services/inventario';

function applyAll(raw: unknown, changes: Change[]): unknown {
  return changes.reduce((acc, c) => setIn(acc, c.path, c.value), raw);
}
const ixOf = (tecnica: unknown): Index =>
  buildIndex(
    parseInventario((tecnica as { inventario?: unknown })?.inventario ?? null),
  );
function ctx(): Ctx {
  let i = 0;
  return { now: 1000, by: 'DP', makeId: () => `id${++i}` };
}

/** Un lote de 3 XLR, dos SM58 (uno con etiqueta) y Ricky con su QR. */
const BASE = {
  inventario: {
    lugares: { igl: { name: 'Iglesia', color: 'azul', order: 1 } },
    fichas: {
      xlr: { name: 'XLR 10 m', cat: 'cables', tipo: 'xlr' },
      sm: { name: 'Shure SM58', cat: 'micros', tipo: 'dinamico' },
      fc: { name: 'Flight case', cat: 'cajas', tipo: 'flight' },
    },
    piezas: {
      lote: { f: 'xlr', qty: 3, st: 'bien', lugar: 'igl' },
      s1: { f: 'sm', qty: 1, n: 1, st: 'bien', code: 'ABC-1' },
      s2: { f: 'sm', qty: 1, n: 2, st: 'bien' },
      r: { f: 'fc', qty: 1, alias: 'Ricky', st: 'bien', code: 'MCM-0007' },
    },
  },
};

describe('códigos', () => {
  it('los QR propios siguen al más alto', () => {
    const ix = ixOf(BASE);
    expect(qrNumber('mcm-0007 ')).toBe(7);
    expect(qrNumber('ABC-1')).toBeNull();
    expect(siguientesQR(ix, 2)).toEqual(['MCM-0008', 'MCM-0009']);
    expect(siguientesQR(ixOf({}), 1)).toEqual(['MCM-0001']);
  });

  it('se busca sin mirar mayúsculas ni saltos', () => {
    const ix = ixOf(BASE);
    expect(cleanScan(' abc-1\r\n')).toBe('abc-1');
    expect(porCodigo(ix, ' abc-1\n')?.id).toBe('s1');
    expect(porCodigo(ix, 'nada')).toBeUndefined();
  });
});

describe('etiquetar', () => {
  it('un lote se etiqueta escaneando: cada código separa una unidad', () => {
    let raw: unknown = BASE;
    let ix = ixOf(raw);
    expect(sinEtiqueta(ix, 'xlr')).toBe(3);
    const c = ctx();
    for (const code of ['C1', 'C2', 'C3']) {
      const r = etiquetarFicha(ix, 'xlr', code, c);
      expect(r.piezaId).toBeTruthy();
      raw = applyAll(raw, r.changes);
      ix = ixOf(raw);
    }
    const xs = ix.deFicha.get('xlr') ?? [];
    expect(xs.map((p) => [p.qty, p.code, p.lugar])).toEqual(
      expect.arrayContaining([
        [1, 'C1', 'igl'],
        [1, 'C2', 'igl'],
        [1, 'C3', 'igl'],
      ]),
    );
    expect(xs).toHaveLength(3);
    expect(sinEtiqueta(ix, 'xlr')).toBe(0);
    expect(etiquetarFicha(ix, 'xlr', 'C4', ctx()).done).toBe(true);
  });

  it('primero la suelta sin etiqueta; un código repetido no hace nada', () => {
    const ix = ixOf(BASE);
    const r = etiquetarFicha(ix, 'sm', 'NEW', ctx());
    expect(r.piezaId).toBe('s2');
    const dup = etiquetarFicha(ix, 'sm', 'abc-1', ctx());
    expect(dup.taken?.id).toBe('s1');
    expect(dup.changes).toEqual([]);
    expect(etiquetarPieza(ix, 's2', 'MCM-0007', ctx()).taken?.id).toBe('r');
  });
});

describe('pegatinas QR', () => {
  it('da QR nuevos a lo que no tiene, reimprime lo que sí, y salta los lotes', () => {
    const ix = ixOf(BASE);
    const { changes, pegatinas, lotes } = ponerQR(
      ix,
      ['s2', 'r', 'lote', 's1'],
      ctx(),
    );
    expect(lotes).toBe(1);
    expect(pegatinas.map((p) => [p.code, p.title, p.sub])).toEqual([
      ['MCM-0008', 'Shure SM58 #2', undefined],
      ['MCM-0007', 'Ricky', 'Flight case'],
      ['ABC-1', 'Shure SM58 #1', undefined],
    ]);
    const after = ixOf(applyAll(BASE, changes));
    expect(after.pieza.get('s2')?.code).toBe('MCM-0008');
    // Con su entrada de historial.
    expect(changes.some((c) => c.path[0] === 'historial')).toBe(true);
  });
});
