import { setIn } from '@/services/montaje/model';
import {
  alta,
  autoName,
  borrarPiezas,
  buildIndex,
  colorLibre,
  cabeEn,
  colorDe,
  contenido,
  deshacerAlta,
  dondeLabel,
  duplicar,
  juntar,
  lugarDe,
  mover,
  parseInventario,
  removeLugar,
  separar,
  setCode,
  setEstado,
  specsLine,
  type Change,
  type Ctx,
  type Index,
} from '@/services/inventario';

/** Aplica cambios a un documento crudo de `tecnica/` y rehace el índice. */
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

/** Iglesia (azul) › Coro; Salón (amarillo) › Almacén; Ricky en el almacén. */
const BASE = {
  inventario: {
    lugares: {
      igl: { name: 'Iglesia', color: 'azul', order: 1 },
      coro: { name: 'Coro', parent: 'igl', order: 1 },
      sal: { name: 'Salón de actos', color: 'amarillo', order: 2 },
      alm: { name: 'Almacén técnico', parent: 'sal', order: 1 },
    },
    fichas: {
      fc: { name: 'Ricky', cat: 'cajas', tipo: 'flight' },
      bolsa: { name: 'Bolsa de regletas', cat: 'cajas', tipo: 'bolsa' },
      xlr: {
        name: 'XLR 10 m',
        cat: 'cables',
        tipo: 'xlr',
        specs: { a: 'xlr-m', b: 'xlr-h', len: 10 },
      },
      sm58: { name: 'Shure SM58', cat: 'micros', tipo: 'dinamico' },
    },
    piezas: {
      ricky: { f: 'fc', caja: true, lugar: 'alm' },
      bolsa: { f: 'bolsa', caja: true, dentro: 'ricky' },
      xlrs: { f: 'xlr', qty: 20, dentro: 'ricky' },
      m1: { f: 'sm58', n: 1, lugar: 'coro', code: 'MCM-0001' },
    },
  },
};

describe('autoName', () => {
  it('cables: tipo, conectores si no son los de siempre y largo', () => {
    expect(
      autoName({
        cat: 'cables',
        tipo: 'xlr',
        specs: { a: 'xlr-m', b: 'xlr-h', len: 10 },
      }),
    ).toBe('XLR 10 m');
    expect(
      autoName({
        cat: 'cables',
        tipo: 'xlr',
        specs: { a: 'xlr-m', b: 'xlr-m', len: 3 },
      }),
    ).toBe('XLR M-M 3 m');
    expect(autoName({ cat: 'cables', tipo: 'jack', specs: { len: 2.5 } })).toBe(
      'Jack 2,5 m',
    );
    expect(
      autoName({
        cat: 'cables',
        tipo: 'jack-xlr',
        specs: { a: 'jack', b: 'xlr-h', len: 5 },
      }),
    ).toBe('Jack-XLR Jack → XLR H 5 m');
  });

  it('adaptadores y regletas', () => {
    expect(
      autoName({
        cat: 'adaptadores',
        tipo: 'adaptador',
        specs: { a: 'jack', b: 'xlr-h' },
      }),
    ).toBe('Adaptador Jack → XLR H');
    expect(
      autoName({
        cat: 'corriente',
        tipo: 'regleta',
        specs: { tomas: 6, len: 3 },
      }),
    ).toBe('Regleta 6 tomas 3 m');
    expect(
      autoName({
        cat: 'corriente',
        tipo: 'alargador',
        specs: { tomas: 1, len: 25 },
      }),
    ).toBe('Alargador 25 m');
  });

  it('lo demás: marca y modelo, o el tipo con su medida', () => {
    expect(
      autoName({
        cat: 'micros',
        tipo: 'dinamico',
        marca: 'Shure',
        modelo: 'SM58',
      }),
    ).toBe('Shure SM58');
    expect(
      autoName({ cat: 'altavoces', tipo: 'activo', specs: { pulg: 12 } }),
    ).toBe('Altavoz activo 12"');
    expect(
      autoName({
        cat: 'soportes',
        tipo: 'pie-micro',
        specs: { talla: 'Pequeño' },
      }),
    ).toBe('Pie de micro pequeño');
    expect(autoName({ cat: 'otros' })).toBe('Otros');
  });

  it('specsLine enseña los campos en una línea', () => {
    expect(
      specsLine('cables', 'xlr', { a: 'xlr-m', b: 'xlr-h', len: 10 }),
    ).toBe('XLR M → XLR H · 10 m');
    expect(specsLine('corriente', 'regleta', { tomas: 6, len: 3 })).toBe(
      '6 tomas · 3 m',
    );
  });
});

describe('leer el inventario', () => {
  it('descarta lo roto y da valores por defecto', () => {
    const inv = parseInventario({
      fichas: { a: { name: 'X', cat: 'raro' }, b: { cat: 'micros' } },
      piezas: {
        p1: { f: 'a', qty: 0, st: 'raro', lugar: 'l', dentro: 'p2' },
        p2: { f: 'nada' },
        p3: { f: 'a', dentro: 'p3' },
      },
      lugares: { l: { name: 'L', color: 'fucsia' } },
    });
    expect(inv.fichas.map((f) => [f.id, f.cat])).toEqual([['a', 'otros']]);
    expect(inv.piezas.map((p) => p.id)).toEqual(['p1', 'p3']);
    const p1 = inv.piezas[0];
    expect(p1).toMatchObject({ qty: 1, st: 'bien', dentro: 'p2' });
    expect(p1.lugar).toBeUndefined();
    expect(inv.piezas[1].dentro).toBeUndefined(); // dentro de sí misma, no
    expect(inv.lugares[0].color).toBeUndefined();
  });
});

describe('dónde está', () => {
  const ix = ixOf(BASE);

  it('lo de dentro de una caja vive donde la caja', () => {
    const p = ix.pieza.get('xlrs')!;
    expect(lugarDe(ix, p)?.id).toBe('alm');
    expect(dondeLabel(ix, p)).toBe('Salón de actos › Almacén técnico › Ricky');
    expect(dondeLabel(ix, ix.pieza.get('bolsa')!)).toBe(
      'Salón de actos › Almacén técnico › Ricky',
    );
  });

  it('el color se hereda de la zona', () => {
    expect(colorDe(ix, 'coro')).toBe('azul');
    expect(colorDe(ix, 'alm')).toBe('amarillo');
  });

  it('el contenido de una caja incluye el de sus cajas', () => {
    const t = applyAll(BASE, [
      {
        path: ['inventario', 'piezas', 'reg'],
        value: { f: 'xlr', qty: 3, dentro: 'bolsa' },
      },
    ]);
    const ix2 = ixOf(t);
    expect(
      contenido(ix2, 'ricky')
        .map((p) => p.id)
        .sort(),
    ).toEqual(['bolsa', 'reg', 'xlrs']);
  });

  it('una caja no cabe dentro de lo que lleva', () => {
    expect(cabeEn(ix, 'ricky', 'bolsa')).toBe(false);
    expect(cabeEn(ix, 'bolsa', 'ricky')).toBe(true);
    expect(cabeEn(ix, 'm1', 'xlrs')).toBe(false); // no es caja
  });
});

describe('alta', () => {
  it('lote: suma al lote igual del mismo sitio', () => {
    const ix = ixOf(BASE);
    const r = alta(
      ix,
      {
        cat: 'cables',
        tipo: 'xlr',
        specs: { a: 'xlr-m', b: 'xlr-h', len: 10 },
        qty: 4,
        individual: false,
        destino: { dentro: 'ricky' },
      },
      ctx(),
    );
    expect(r.nueva).toBe(false);
    expect(r.fichaId).toBe('xlr');
    const ix2 = ixOf(applyAll(BASE, r.changes));
    expect(ix2.pieza.get('xlrs')!.qty).toBe(24);
    expect(ix2.inv.piezas.length).toBe(4);
  });

  it('lote en otro sitio: un lote nuevo', () => {
    const r = alta(
      ixOf(BASE),
      {
        cat: 'cables',
        tipo: 'xlr',
        specs: { a: 'xlr-m', b: 'xlr-h', len: 10 },
        qty: 4,
        individual: false,
        destino: { lugar: 'coro' },
      },
      ctx(),
    );
    const ix2 = ixOf(applyAll(BASE, r.changes));
    expect(
      ix2.deFicha
        .get('xlr')!
        .map((p) => p.qty)
        .sort(),
    ).toEqual([20, 4]);
  });

  it('uno a uno: numeradas a continuación y con su código', () => {
    const r = alta(
      ixOf(BASE),
      {
        cat: 'micros',
        tipo: 'dinamico',
        marca: 'Shure',
        modelo: 'SM58',
        qty: 1,
        individual: true,
        destino: { lugar: 'coro' },
        codes: ['A2', 'A3'],
      },
      ctx(),
    );
    expect(r.fichaId).toBe('sm58');
    const ix2 = ixOf(applyAll(BASE, r.changes));
    expect(ix2.deFicha.get('sm58')!.map((p) => [p.n, p.code])).toEqual([
      [1, 'MCM-0001'],
      [2, 'A2'],
      [3, 'A3'],
    ]);
  });

  it('una caja nueva nace como caja; deshacer la quita', () => {
    const ix = ixOf(BASE);
    const r = alta(
      ix,
      {
        cat: 'cajas',
        tipo: 'flight',
        name: 'Hannah',
        qty: 1,
        individual: true,
        destino: { lugar: 'alm' },
      },
      ctx(),
    );
    expect(r.nueva).toBe(true);
    const t = applyAll(BASE, r.changes);
    const ix2 = ixOf(t);
    expect(ix2.pieza.get(r.piezaIds[0])!.caja).toBe(true);
    const back = ixOf(applyAll(t, deshacerAlta(ix, r, ctx())));
    expect(back.inv.fichas.length).toBe(4);
    expect(back.inv.piezas.length).toBe(4);
  });

  it('deshacer un lote sumado lo deja como estaba', () => {
    const ix = ixOf(BASE);
    const r = alta(
      ix,
      {
        cat: 'cables',
        tipo: 'xlr',
        specs: { a: 'xlr-m', b: 'xlr-h', len: 10 },
        qty: 4,
        individual: false,
        destino: { dentro: 'ricky' },
      },
      ctx(),
    );
    const back = ixOf(
      applyAll(applyAll(BASE, r.changes), deshacerAlta(ix, r, ctx())),
    );
    expect(back.pieza.get('xlrs')!.qty).toBe(20);
  });
});

describe('cambios', () => {
  it('mover a una caja; no se mete una caja en lo suyo', () => {
    const ix = ixOf(BASE);
    const ch = mover(ix, ['m1', 'ricky'], { dentro: 'bolsa' }, ctx());
    const ix2 = ixOf(applyAll(BASE, ch));
    expect(ix2.pieza.get('m1')!.dentro).toBe('bolsa');
    expect(ix2.pieza.get('m1')!.lugar).toBeUndefined();
    expect(ix2.pieza.get('ricky')!.lugar).toBe('alm');
    // Cada movimiento deja su línea de historial.
    expect(ch.filter((c) => c.path[0] === 'historial').length).toBe(1);
  });

  it('borrar un lugar sube lo suyo al de arriba', () => {
    const ix = ixOf(BASE);
    const ix2 = ixOf(applyAll(BASE, removeLugar(ix, 'coro', ctx())));
    expect(ix2.lugar.has('coro')).toBe(false);
    expect(ix2.pieza.get('m1')!.lugar).toBe('igl');
  });

  it('borrar una caja deja su contenido donde estaba', () => {
    const ix = ixOf(BASE);
    const ix2 = ixOf(applyAll(BASE, borrarPiezas(ix, ['ricky'], ctx())));
    expect(ix2.pieza.get('xlrs')!.lugar).toBe('alm');
    expect(ix2.pieza.get('bolsa')!.lugar).toBe('alm');
    expect(ix2.ficha.has('fc')).toBe(false); // se quedó sin piezas
  });

  it('separar un lote para etiquetar, y juntarlo otra vez', () => {
    const ix = ixOf(BASE);
    const s = separar(ix, 'xlrs', 2, ctx(), ['C1', 'C2']);
    const t = applyAll(BASE, s.changes);
    const ix2 = ixOf(t);
    expect(ix2.pieza.get('xlrs')!.qty).toBe(18);
    expect(s.ids.map((id) => ix2.pieza.get(id)!.code)).toEqual(['C1', 'C2']);
    expect(s.ids.map((id) => ix2.pieza.get(id)!.dentro)).toEqual([
      'ricky',
      'ricky',
    ]);
    const ix3 = ixOf(applyAll(t, juntar(ix2, ['xlrs', ...s.ids], ctx())));
    expect(ix3.deFicha.get('xlr')!.map((p) => p.qty)).toEqual([20]);
  });

  it('separar el lote entero reutiliza el propio lote', () => {
    const t = applyAll(BASE, [
      { path: ['inventario', 'piezas', 'xlrs', 'qty'], value: 2 },
    ]);
    const s = separar(ixOf(t), 'xlrs', 5, ctx());
    expect(s.ids.length).toBe(2);
    expect(s.ids[0]).toBe('xlrs');
    const ix2 = ixOf(applyAll(t, s.changes));
    expect(ix2.deFicha.get('xlr')!.every((p) => p.qty === 1)).toBe(true);
  });

  it('duplicar numera la original y las copias, sin código', () => {
    const t = applyAll(BASE, [
      { path: ['inventario', 'piezas', 'm1', 'n'], value: null },
    ]);
    const d = duplicar(ixOf(t), 'm1', 2, ctx());
    const ix2 = ixOf(applyAll(t, d.changes));
    expect(ix2.deFicha.get('sm58')!.map((p) => [p.n, p.code ?? null])).toEqual([
      [1, 'MCM-0001'],
      [2, null],
      [3, null],
    ]);
  });

  it('un código repetido no se pone', () => {
    const t = applyAll(BASE, [
      { path: ['inventario', 'piezas', 'm2'], value: { f: 'sm58', n: 2 } },
    ]);
    const r = setCode(ixOf(t), 'm2', ' mcm-0001 ', ctx());
    expect(r.changes).toEqual([]);
    expect(r.taken?.id).toBe('m1');
  });

  it('estado: solo cambia lo que cambia y lo apunta', () => {
    const ix = ixOf(BASE);
    const ch = setEstado(ix, ['m1', 'xlrs'], 'averiado', ctx(), 'no suena');
    const ix2 = ixOf(applyAll(BASE, ch));
    expect(ix2.pieza.get('m1')!.st).toBe('averiado');
    expect(ch.find((c) => c.path[0] === 'historial')!.value).toMatchObject({
      k: 'estado',
      txt: 'Averiado: no suena',
      by: 'DP',
    });
    expect(setEstado(ix2, ['m1'], 'averiado', ctx())).toEqual([]);
  });
});

describe('colorLibre', () => {
  it('da a cada zona nueva un color que no lleva otra', () => {
    const ix = buildIndex(
      parseInventario({
        lugares: {
          a: { name: 'Iglesia', order: 1, color: 'rojo', u: 1 },
          b: { name: 'Salón', order: 2, u: 1 },
          c: { name: 'Coro', parent: 'a', order: 1, color: 'naranja', u: 1 },
        },
      }),
    );
    // Solo cuentan las zonas de arriba: el naranja del coro no lo gasta.
    expect(colorLibre(ix)).toBe('naranja');
    expect(colorLibre(buildIndex(parseInventario({})))).toBe('rojo');
  });
});
