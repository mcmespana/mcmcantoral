import {
  agrupar,
  avisos,
  buildIndex,
  facetas,
  filtrar,
  NO_FILTER,
  parseInventario,
  porZona,
  totales,
  type Filtro,
} from '@/services/inventario';

const ix = buildIndex(
  parseInventario({
    lugares: {
      igl: { name: 'Iglesia', color: 'azul', order: 1 },
      coro: { name: 'Coro', parent: 'igl', order: 1 },
      sal: { name: 'Salón de actos', color: 'amarillo', order: 2 },
      alm: { name: 'Almacén técnico', parent: 'sal', order: 1 },
    },
    duenos: { pepe: { name: 'Pepe', kind: 'persona' } },
    fichas: {
      fc: { name: 'Ricky', cat: 'cajas', tipo: 'flight' },
      xlr: {
        name: 'XLR 10 m',
        cat: 'cables',
        tipo: 'xlr',
        specs: { a: 'xlr-m', b: 'xlr-h', len: 10 },
      },
      sm58: {
        name: 'Shure SM58',
        cat: 'micros',
        marca: 'Shure',
        modelo: 'SM58',
      },
      cajon: { name: 'Cajón flamenco', cat: 'instrumentos', tipo: 'cajon' },
    },
    piezas: {
      ricky: { f: 'fc', caja: true, lugar: 'alm' },
      xlrs: { f: 'xlr', qty: 20, dentro: 'ricky' },
      xlrc: { f: 'xlr', qty: 4, lugar: 'coro' },
      m1: { f: 'sm58', n: 1, lugar: 'coro', code: 'MCM-0001' },
      m2: { f: 'sm58', n: 2, lugar: 'coro', st: 'averiado' },
      m3: { f: 'sm58', n: 3, lugar: 'alm', dueno: 'pepe' },
      m4: { f: 'sm58', n: 4, st: 'baja' },
      caj: { f: 'cajon', visto: { at: 5, ok: false } },
    },
    salidas: {
      villancicos: { t: 'Villancicos', k: 'evento', piezas: { xlrc: 3 }, u: 1 },
    },
  }),
);

const f = (p: Partial<Filtro>): Filtro => ({ ...NO_FILTER, ...p });
const ids = (fl: Filtro) =>
  filtrar(ix, fl)
    .map((p) => p.id)
    .sort();

describe('filtrar', () => {
  it('sin filtros: todo menos lo retirado', () => {
    expect(ids(NO_FILTER)).toEqual(
      ['caj', 'm1', 'm2', 'm3', 'ricky', 'xlrc', 'xlrs'].sort(),
    );
  });

  it('texto sin tildes y por palabras', () => {
    expect(ids(f({ q: 'cajon' }))).toEqual(['caj']);
    expect(ids(f({ q: 'xlr coro' }))).toEqual(['xlrc']);
    expect(ids(f({ q: 'ricky' }))).toEqual(['ricky', 'xlrs']); // por dónde está
    expect(ids(f({ q: 'mcm-0001' }))).toEqual(['m1']);
    expect(ids(f({ q: 'pepe' }))).toEqual(['m3']);
    expect(ids(f({ q: 'averiado' }))).toEqual(['m2']);
  });

  it('un lugar incluye lo de debajo y lo de sus cajas', () => {
    expect(ids(f({ lugares: ['sal'] }))).toEqual(['m3', 'ricky', 'xlrs']);
    expect(ids(f({ cajas: ['ricky'] }))).toEqual(['ricky', 'xlrs']);
  });

  it('facetas combinadas: Y entre ellas, O dentro', () => {
    expect(ids(f({ cats: ['micros', 'cables'], lugares: ['coro'] }))).toEqual([
      'm1',
      'm2',
      'xlrc',
    ]);
    expect(ids(f({ duenos: ['org'], cats: ['micros'] }))).toEqual(['m1', 'm2']);
    expect(ids(f({ estados: ['baja'] }))).toEqual(['m4']);
  });

  it('marcas: sin código, fuera, no aparece, sin sitio', () => {
    expect(ids(f({ flags: ['fuera'] }))).toEqual(['xlrc']);
    expect(ids(f({ flags: ['noAparece'] }))).toEqual(['caj']);
    expect(ids(f({ flags: ['sinSitio'] }))).toEqual(['caj']);
    expect(ids(f({ flags: ['sinCodigo'], cats: ['micros'] }))).toEqual([
      'm2',
      'm3',
    ]);
  });
});

describe('facetas', () => {
  it('cada faceta cuenta sin su propio filtro (unidades)', () => {
    const fc = facetas(ix, f({ cats: ['micros'] }));
    expect(fc.cats.find((c) => c.id === 'cables')!.n).toBe(24);
    expect(fc.cats.find((c) => c.id === 'micros')!.n).toBe(3);
    // Los estados ya filtran por micros (y cuentan también los retirados).
    expect(fc.estados.find((e) => e.id === 'averiado')!.n).toBe(1);
    expect(fc.estados.find((e) => e.id === 'baja')!.n).toBe(1);
    expect(fc.lugares.find((l) => l.id === 'igl')!.n).toBe(2);
  });
});

describe('agrupar', () => {
  it('por sitio: en el orden del árbol, cada caja su grupo', () => {
    const g = agrupar(ix, filtrar(ix, NO_FILTER), 'lugar');
    expect(g.map((x) => [x.title, x.qty, x.color ?? null])).toEqual([
      ['Iglesia › Coro', 6, 'azul'],
      ['Salón de actos › Almacén técnico', 2, 'amarillo'],
      ['Salón de actos › Almacén técnico › Ricky', 20, 'amarillo'],
      ['Sin sitio', 1, null],
    ]);
    const coro = g[0].filas.map((r) => [
      r.ficha.name,
      r.qty,
      r.avisos,
      r.fuera,
    ]);
    expect(coro).toEqual([
      ['XLR 10 m', 4, [], 3],
      ['Shure SM58', 2, ['averiado'], 0],
    ]);
  });

  it('por tipo: una fila por ficha con dónde están', () => {
    const g = agrupar(ix, filtrar(ix, f({ cats: ['cables'] })), 'categoria');
    expect(g).toHaveLength(1);
    expect(g[0].filas[0].sitios.map((s) => [s.label, s.qty])).toEqual([
      ['Salón de actos › Almacén técnico › Ricky', 20],
      ['Iglesia › Coro', 4],
    ]);
  });
});

describe('la entrada', () => {
  it('avisos solo de lo que hay', () => {
    expect(avisos(ix).map((a) => [a.id, a.n])).toEqual([
      ['averiado', 1],
      ['noAparece', 1],
      ['personas', 1],
      ['sinSitio', 1],
    ]);
  });

  it('por zona y totales (sin lo retirado)', () => {
    expect(porZona(ix).map((z) => [z.lugar.name, z.n])).toEqual([
      ['Iglesia', 6],
      ['Salón de actos', 22],
    ]);
    expect(totales(ix)).toEqual({ unidades: 29, fichas: 4 });
  });
});

describe('cajas con nombre', () => {
  it('cada caja va en su fila y se llama por su mote', () => {
    const ix2 = buildIndex(
      parseInventario({
        fichas: { fc: { name: 'Flight case', cat: 'cajas', tipo: 'flight' } },
        piezas: {
          r: { f: 'fc', qty: 1, alias: 'Ricky', st: 'bien' },
          h: { f: 'fc', qty: 1, alias: 'Hannah', st: 'bien' },
        },
      }),
    );
    const [g] = agrupar(ix2, filtrar(ix2, NO_FILTER), 'lugar');
    expect(g.filas.map((f) => [f.title, f.ficha.name, f.qty])).toEqual([
      ['Hannah', 'Flight case', 1],
      ['Ricky', 'Flight case', 1],
    ]);
    expect(new Set(g.filas.map((f) => f.key)).size).toBe(2);
  });
});

describe('dónde está ahora (F4)', () => {
  const ix2 = buildIndex(
    parseInventario({
      lugares: {
        igl: { name: 'Iglesia', color: 'azul', order: 1 },
        coro: { name: 'Coro', parent: 'igl', order: 1 },
      },
      fichas: {
        fc: { name: 'Flight case', cat: 'cajas', tipo: 'flight' },
        sm: { name: 'SM58', cat: 'micros', tipo: 'dinamico' },
      },
      piezas: {
        r: { f: 'fc', qty: 1, alias: 'Ricky', caja: true },
        s: { f: 'sm', qty: 1, lugar: 'igl' },
      },
      salidas: {
        inst: {
          t: 'Coro 26/27',
          k: 'fija',
          lugar: 'coro',
          piezas: { r: 1 },
          u: 1,
        },
        ev: { t: 'Villancicos', k: 'evento', piezas: { s: 1 }, u: 1 },
      },
    }),
  );
  const todo = filtrar(ix2, NO_FILTER);

  it('lo de una instalación cuenta en su lugar; lo de un evento, en su grupo', () => {
    expect(
      agrupar(ix2, todo, 'lugar').map((g) => [g.title, g.color, g.qty]),
    ).toEqual([
      ['Iglesia › Coro · Coro 26/27', 'azul', 1],
      ['En Villancicos', undefined, 1],
    ]);
    expect(
      filtrar(ix2, { ...NO_FILTER, lugares: ['igl'] }).map((p) => p.id),
    ).toEqual(['r']);
    expect(porZona(ix2).map((z) => [z.lugar.name, z.n])).toEqual([
      ['Iglesia', 1],
    ]);
    // Lo instalado no está «fuera»; lo del evento, sí.
    expect(ix2.fuera.get('r')).toBeUndefined();
    expect(ix2.fuera.get('s')).toBe(1);
    // Ni uno ni otro están «sin sitio».
    expect(avisos(ix2).find((a) => a.id === 'sinSitio')).toBeUndefined();
    expect(filtrar(ix2, { ...NO_FILTER, q: 'coro' }).map((p) => p.id)).toEqual([
      'r',
    ]);
  });
});
