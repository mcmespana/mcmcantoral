import {
  buildIndex,
  dondeAhora,
  fueraDeFicha,
  parseInventario,
  salidaCambia,
  salidaDeMontaje,
  unidadesFuera,
  type Index,
} from '@/services/inventario';
import { parseMontaje, type Montaje } from '@/services/montaje/model';

const INV = {
  lugares: {
    igl: { name: 'Iglesia', color: 'azul', order: 1 },
    coro: { name: 'Coro', parent: 'igl', order: 1 },
    alm: { name: 'Almacén', order: 2 },
  },
  fichas: {
    sm: { name: 'Shure SM58', cat: 'micros', tipo: 'dinamico' },
    xlr: { name: 'XLR 10 m', cat: 'cables', tipo: 'xlr' },
    fc: { name: 'Flight case', cat: 'cajas', tipo: 'flight' },
  },
  piezas: {
    s1: { f: 'sm', qty: 1, n: 1, lugar: 'alm' },
    s2: { f: 'sm', qty: 1, n: 2, lugar: 'alm' },
    s3: { f: 'sm', qty: 1, n: 3, lugar: 'alm' },
    x: { f: 'xlr', qty: 10, dentro: 'r' },
    r: { f: 'fc', qty: 1, alias: 'Ricky', caja: true, lugar: 'alm' },
  },
};

const ixWith = (salidas: unknown = {}): Index =>
  buildIndex(parseInventario({ ...INV, salidas }));

function montaje(items: Record<string, unknown>, marks: unknown): Montaje {
  return parseMontaje('m1', { items, marks });
}

const ITEMS = {
  a: { name: 'SM58', units: 2, site: 'Almacén', ref: { f: 'sm' } },
  b: { name: 'Ricky', units: 1, site: 'Almacén', ref: { f: 'fc', p: 'r' } },
  c: { name: 'Foco alquilado', units: 1, origen: { k: 'alquilado', de: 'X' } },
};

describe('salidas de un montaje', () => {
  it('sale lo cogido a la ida y vuelve lo recogido', () => {
    const ida = montaje(ITEMS, {
      ida: {
        a: { s: 'ok', at: 1 },
        b: { s: 'ok', at: 1 },
        c: { s: 'ok', at: 1 },
      },
    });
    const ix = ixWith();
    const s = salidaDeMontaje(ix, { id: 'm1', title: 'Villancicos' }, ida, 5);
    expect(s?.piezas).toEqual({ s1: 1, s2: 1, r: 1 });
    expect(s?.k).toBe('evento');

    // A la vuelta: un SM58 vuelve, el otro no aparece; Ricky vuelve.
    const vuelta = montaje(ITEMS, {
      ida: { a: { s: 'ok', at: 1 }, b: { s: 'ok', at: 1 } },
      vuelta: { a: { s: 'ok', n: 1, at: 2 }, b: { s: 'ok', at: 2 } },
    });
    expect(
      unidadesFuera(
        vuelta,
        vuelta.items.find((i) => i.id === 'a')!,
      ),
    ).toBe(1);
    const ix2 = ixWith({ m1: s });
    const s2 = salidaDeMontaje(
      ix2,
      { id: 'm1', title: 'Villancicos' },
      vuelta,
      6,
    );
    // Se queda la que ya llevaba (no baila a otra).
    expect(s2?.piezas).toEqual({ s1: 1 });
    expect(salidaCambia(s ?? undefined, s2)).toBe(true);
  });

  it('no coge lo que tiene otro montaje', () => {
    const ix = ixWith({
      otro: { t: 'Misa', k: 'evento', piezas: { s1: 1 }, u: 1 },
    });
    const m = montaje(ITEMS, { ida: { a: { s: 'ok', at: 1 } } });
    const s = salidaDeMontaje(ix, { id: 'm1', title: 'V' }, m, 5);
    expect(s?.piezas).toEqual({ s2: 1, s3: 1 });
    expect(
      fueraDeFicha(ixWith({ m1: s, otro: ix.inv.salidas.otro }), 'sm'),
    ).toEqual([
      { uso: 'm1', t: 'V', k: 'evento', qty: 2 },
      { uso: 'otro', t: 'Misa', k: 'evento', qty: 1 },
    ]);
  });

  it('nada cogido = sin salida', () => {
    const m = montaje(ITEMS, {});
    expect(
      salidaDeMontaje(ixWith(), { id: 'm1', title: 'V' }, m, 5),
    ).toBeNull();
  });
});

describe('dónde está ahora', () => {
  it('una instalación lleva su material (y lo de dentro de las cajas) a su lugar', () => {
    const m = montaje(ITEMS, { ida: { b: { s: 'ok', at: 1 } } });
    const s = salidaDeMontaje(
      ixWith(),
      {
        id: 'm1',
        title: 'Coro de octubre a junio',
        kind: 'fija',
        lugar: 'coro',
      },
      m,
      5,
    );
    const ix = ixWith({ m1: s });
    expect(dondeAhora(ix, ix.pieza.get('r')!)).toBe(
      'Iglesia › Coro · Coro de octubre a junio',
    );
    // Los XLR van dentro de Ricky.
    expect(dondeAhora(ix, ix.pieza.get('x')!)).toBe(
      'Iglesia › Coro · Coro de octubre a junio',
    );
    expect(dondeAhora(ix, ix.pieza.get('s1')!)).toBe('Almacén');
  });

  it('archivar: la instalación suelta lo suyo; el evento no', () => {
    const m = montaje(ITEMS, { ida: { b: { s: 'ok', at: 1 } } });
    const base = { id: 'm1', title: 'X', archived: true };
    expect(
      salidaDeMontaje(ixWith(), { ...base, kind: 'fija', lugar: 'coro' }, m, 5),
    ).toBeNull();
    expect(salidaDeMontaje(ixWith(), base, m, 5)?.piezas).toEqual({ r: 1 });
  });

  it('un evento: «En …»', () => {
    const ix = ixWith({
      m1: { t: 'Villancicos', k: 'evento', piezas: { s1: 1 }, u: 1 },
    });
    expect(dondeAhora(ix, ix.pieza.get('s1')!)).toBe('En Villancicos');
  });
});
