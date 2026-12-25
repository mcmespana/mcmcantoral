import {
  agrupar,
  buildIndex,
  filtrar,
  NO_FILTER,
  parseInventario,
  type Index,
} from '@/services/inventario';
import { parseMontaje, siteGroups } from '@/services/montaje/model';
import {
  catMontaje,
  conSitiosVivos,
  estadoInstalacion,
  libresDeFila,
  lineaDeFila,
  lineaInstalacion,
  planAnadir,
  sitioDeRef,
} from '@/services/montaje/inventario';

const INV = {
  lugares: {
    igl: { name: 'Iglesia', color: 'azul', order: 1 },
    coro: { name: 'Coro', parent: 'igl', order: 1 },
    sal: { name: 'Salón de actos', color: 'rojo', order: 2 },
    alm: { name: 'Almacén técnico', parent: 'sal', order: 1 },
    est: { name: 'Estante 2', parent: 'alm', order: 1 },
  },
  fichas: {
    sm: { name: 'Shure SM58', cat: 'micros', tipo: 'dinamico' },
    xlr: { name: 'XLR 10 m', cat: 'cables', tipo: 'xlr' },
    fc: { name: 'Flight case', cat: 'cajas', tipo: 'flight' },
  },
  piezas: {
    s1: { f: 'sm', qty: 1, n: 1, lugar: 'coro' },
    s2: { f: 'sm', qty: 1, n: 2, lugar: 'est' },
    s3: { f: 'sm', qty: 1, n: 3, lugar: 'est' },
    x: { f: 'xlr', qty: 10, dentro: 'r' },
    r: { f: 'fc', qty: 1, alias: 'Ricky', caja: true, lugar: 'est' },
  },
};

const ixWith = (salidas: unknown = {}): Index =>
  buildIndex(parseInventario({ ...INV, salidas }));

describe('montaje con el inventario', () => {
  it('la categoría del inventario pasa a la de la lista', () => {
    expect(catMontaje('micros')).toBe('audio');
    expect(catMontaje('corriente')).toBe('cables');
    expect(catMontaje('soportes')).toBe('escenario');
    expect(catMontaje('raro')).toBe('otros');
  });

  it('el sitio de coger: zona › estancia, la caja, o donde hay más', () => {
    const ix = ixWith();
    // Dos de tres SM58 en el almacén (en un estante: se corta a dos niveles).
    expect(sitioDeRef(ix, { f: 'sm' })).toBe(
      'Salón de actos › Almacén técnico',
    );
    expect(sitioDeRef(ix, { f: 'sm', p: 's1' })).toBe('Iglesia › Coro');
    // Los XLR van dentro de Ricky.
    expect(sitioDeRef(ix, { f: 'xlr' })).toBe(
      'Salón de actos › Almacén técnico › Ricky',
    );
    expect(sitioDeRef(ix, { f: 'nada' })).toBeUndefined();
  });

  it('lo que tiene otro montaje se va a buscar allí; lo de este no salta', () => {
    const ix = ixWith({
      misa: { t: 'Misa del Gallo', k: 'evento', piezas: { r: 1 }, u: 1 },
      coro: {
        t: 'Coro',
        k: 'fija',
        lugar: 'coro',
        piezas: { s2: 1, s3: 1 },
        u: 1,
      },
    });
    expect(sitioDeRef(ix, { f: 'fc', p: 'r' })).toBe('En Misa del Gallo');
    expect(sitioDeRef(ix, { f: 'xlr' })).toBe('En Misa del Gallo');
    expect(sitioDeRef(ix, { f: 'fc', p: 'r' }, 'misa')).toBe(
      'Salón de actos › Almacén técnico',
    );
    expect(sitioDeRef(ix, { f: 'sm' })).toBe('Iglesia › Coro');
  });

  it('agrupa por el sitio de ahora antes de coger', () => {
    const ix = ixWith();
    const m = parseMontaje('m1', {
      items: {
        a: {
          name: 'SM58',
          units: 2,
          site: 'Lo que escribí',
          ref: { f: 'sm' },
          order: 1,
        },
        b: { name: 'Atril', units: 1, site: 'Escenario', order: 2 },
      },
    });
    const groups = siteGroups(conSitiosVivos(m, ix, 'm1'), 'ida');
    expect(groups.map((g) => g.site)).toEqual([
      'Salón de actos › Almacén técnico',
      'Escenario',
    ]);
  });

  it('añadir lo mismo otra vez suma unidades', () => {
    const ix = ixWith();
    const filas = agrupar(ix, filtrar(ix, NO_FILTER), 'nada').flatMap(
      (g) => g.filas,
    );
    const ricky = filas.find((f) => f.title === 'Ricky')!;
    const sm = filas.find((f) => f.ficha.id === 'sm')!;
    expect(lineaDeFila(ix, ricky, 1).ref).toEqual({ f: 'fc', p: 'r' });
    const linea = lineaDeFila(ix, sm, 2);
    expect(linea).toMatchObject({ name: 'Shure SM58', cat: 'audio', units: 2 });
    expect(libresDeFila(ix, sm)).toEqual({ total: 3, libres: 3 });

    const m = parseMontaje('m1', {
      items: { a: { name: 'SM58', units: 1, site: 'x', ref: { f: 'sm' } } },
    });
    const plan = planAnadir(m, [linea, lineaDeFila(ix, ricky, 1), linea]);
    expect(plan.suben.map((i) => [i.id, i.units])).toEqual([['a', 5]]);
    expect(plan.nuevas.map((n) => n.name)).toEqual(['Ricky']);
  });

  it('libres: no cuenta lo que tiene otro montaje', () => {
    const ix = ixWith({
      misa: { t: 'Misa', k: 'evento', piezas: { s1: 1 }, u: 1 },
    });
    const sm = agrupar(ix, filtrar(ix, NO_FILTER), 'nada')
      .flatMap((g) => g.filas)
      .find((f) => f.ficha.id === 'sm')!;
    expect(libresDeFila(ix, sm)).toEqual({ total: 3, libres: 2 });
    expect(libresDeFila(ix, sm, 'misa')).toEqual({ total: 3, libres: 3 });
  });
});

describe('instalaciones', () => {
  const items = {
    a: { name: 'SM58', units: 1, site: 'x', ref: { f: 'sm' } },
    b: { name: 'Pie', units: 1, site: 'x' },
  };
  const meta = { date: '2026-10-01', hasta: '2027-06-30', lugar: 'coro' };

  it('sin montar, montada y recogida', () => {
    const ix = ixWith();
    const sin = parseMontaje('i', { items });
    expect(estadoInstalacion(sin)).toBe('sin-montar');
    expect(lineaInstalacion('sin-montar', meta, ix)).toBe(
      'Sin montar · Iglesia › Coro, del 1 oct 2026 al 30 jun 2027',
    );
    const montada = parseMontaje('i', {
      items,
      marks: { ida: { a: { s: 'ok', at: 1 }, b: { s: 'ok', at: 1 } } },
    });
    expect(estadoInstalacion(montada)).toBe('montada');
    expect(lineaInstalacion('montada', { ...meta, hasta: undefined }, ix)).toBe(
      'Montada en Iglesia › Coro desde el 1 oct 2026',
    );
    const recogida = parseMontaje('i', {
      items,
      marks: {
        ida: { a: { s: 'ok', at: 1 }, b: { s: 'ok', at: 1 } },
        vuelta: { a: { s: 'ok', at: 2 }, b: { s: 'skip', at: 2 } },
      },
    });
    expect(estadoInstalacion(recogida)).toBe('recogida');
    // Una nota en algo sin recoger («está en la furgo») no es recogerlo.
    const conNota = parseMontaje('i', {
      items,
      marks: {
        ida: { a: { s: 'ok', at: 1 } },
        vuelta: { a: { s: 'pending', note: 'en la furgo', at: 2 } },
      },
    });
    expect(estadoInstalacion(conNota)).toBe('montada');
  });
});
