import { setIn } from '@/services/montaje/model';
import {
  abiertaDe,
  abiertas,
  buildIndex,
  cerrar,
  esperado,
  marcar,
  nuevaRevision,
  paraProbar,
  parseInventario,
  probada,
  sitioRevisionLabel,
  ultimaRevision,
  recuento,
  type Change,
  type Ctx,
  type Index,
} from '@/services/inventario';

const applyAll = (raw: unknown, cs: Change[]): unknown =>
  cs.reduce((acc, c) => setIn(acc, c.path, c.value), raw);
const ixOf = (t: unknown): Index =>
  buildIndex(
    parseInventario((t as { inventario?: unknown })?.inventario ?? null),
  );
function ctx(): Ctx {
  let i = 0;
  return { now: 2000, by: 'DP', makeId: () => `rv${++i}` };
}

const BASE = {
  inventario: {
    lugares: {
      igl: { name: 'Iglesia', order: 1 },
      coro: { name: 'Coro', parent: 'igl', order: 1 },
      alm: { name: 'Almacén', order: 2 },
    },
    fichas: {
      sm: { name: 'SM58', cat: 'micros', tipo: 'dinamico' },
      xlr: { name: 'XLR', cat: 'cables', tipo: 'xlr' },
      fc: { name: 'Flight case', cat: 'cajas', tipo: 'flight' },
    },
    piezas: {
      s1: { f: 'sm', qty: 1, n: 1, lugar: 'coro' },
      s2: { f: 'sm', qty: 1, n: 2, lugar: 'coro', st: 'averiado' },
      s3: { f: 'sm', qty: 1, n: 3, lugar: 'alm' },
      r: { f: 'fc', qty: 1, alias: 'Ricky', caja: true, lugar: 'igl' },
      x: { f: 'xlr', qty: 8, dentro: 'r' },
      viejo: { f: 'sm', qty: 1, n: 4, lugar: 'coro', st: 'baja' },
    },
    // Una instalación tiene el SM58 #3 montado en el coro.
    salidas: {
      inst: { t: 'Coro', k: 'fija', lugar: 'coro', piezas: { s3: 1 }, u: 1 },
    },
  },
};

describe('revisar', () => {
  it('lo esperado: el lugar con sus estancias, sin lo de dentro de cajas ni lo retirado, más lo instalado', () => {
    const ix = ixOf(BASE);
    expect(
      esperado(ix, { lugar: 'igl' })
        .map((p) => p.id)
        .sort(),
    ).toEqual(['r', 's1', 's2', 's3']);
    expect(esperado(ix, { lugar: 'alm' })).toEqual([]);
    expect(esperado(ix, { dentro: 'r' }).map((p) => p.id)).toEqual(['x']);
  });

  it('marcar, contar y cerrar', () => {
    const c = ctx();
    const { id, change } = nuevaRevision({ lugar: 'coro' }, c);
    let raw = applyAll(BASE, [change]);
    let ix = ixOf(raw);
    const rev = abiertaDe(ix, { lugar: 'coro' });
    expect(rev?.id).toBe(id);
    raw = applyAll(raw, [
      marcar(id, 's1', { s: 'ok', limpio: true }, c),
      marcar(id, 's2', { s: 'otro', lugar: 'alm' }, c),
      marcar(id, 'x', { s: 'aqui' }, c),
    ]);
    ix = ixOf(raw);
    const r = ix.inv.revisiones[0];
    expect(recuento(ix, r)).toEqual({
      total: 3,
      ok: 1,
      falta: 0,
      otro: 1,
      aqui: 1,
      sinMarcar: 1,
    });

    raw = applyAll(raw, cerrar(ix, r, c, true));
    ix = ixOf(raw);
    expect(ix.pieza.get('s1')?.visto).toMatchObject({ ok: true, limpio: true });
    expect(ix.pieza.get('s2')?.lugar).toBe('alm');
    // Lo no marcado (el instalado) pasa a «no aparece».
    expect(ix.pieza.get('s3')?.visto?.ok).toBe(false);
    // Los XLR estaban en Ricky y aparecieron en el coro: se mueven aquí.
    expect(ix.pieza.get('x')?.lugar).toBe('coro');
    expect(ix.pieza.get('x')?.dentro).toBeUndefined();
    expect(ix.inv.revisiones[0].fin).toBe(2000);
    expect(abiertaDe(ix, { lugar: 'coro' })).toBeUndefined();
  });

  it('día de pruebas: por probar primero, luego lo averiado', () => {
    const raw = setIn(BASE, ['inventario', 'piezas', 's1', 'st'], 'probar');
    expect(paraProbar(ixOf(raw)).map((p) => p.id)).toEqual(['s1', 's2']);
  });
});

describe('F5: mover a una caja y probar', () => {
  it('«en otro sitio» puede ser dentro de una caja', () => {
    let raw: unknown = BASE;
    const c = ctx();
    const { id, change } = nuevaRevision({ lugar: 'coro' }, c);
    raw = applyAll(raw, [change]);
    raw = applyAll(raw, [marcar(id, 's1', { s: 'otro', dentro: 'r' }, c)]);
    const ix = ixOf(raw);
    const r = ix.inv.revisiones.find((x) => x.id === id)!;
    expect(r.m.s1).toMatchObject({ s: 'otro', dentro: 'r' });
    const after = ixOf(applyAll(raw, cerrar(ix, r, c, false)));
    expect(after.pieza.get('s1')).toMatchObject({ dentro: 'r' });
    expect(after.pieza.get('s1')?.lugar).toBeUndefined();
  });

  it('probada: estado, visto y una línea aunque no cambie el estado', () => {
    const ix = ixOf(BASE);
    const c = ctx();
    const ok = probada(ix, 's2', 'funciona', c);
    const after = ixOf(applyAll(BASE, ok));
    expect(after.pieza.get('s2')).toMatchObject({
      st: 'bien',
      visto: { ok: true, probado: true, by: 'DP' },
    });
    const mal = probada(ix, 's2', 'mal', c, 'el cable');
    expect(mal).toHaveLength(2);
    expect(mal[1].path[0]).toBe('historial');
    expect(mal[1].value).toMatchObject({ txt: 'Probado: sigue mal. el cable' });
    expect(probada(ix, 'nada', 'mal', c)).toEqual([]);
  });

  it('abiertas y su nombre', () => {
    let raw: unknown = BASE;
    const c = ctx();
    const a = nuevaRevision({ dentro: 'r' }, c);
    raw = applyAll(raw, [a.change]);
    const ix = ixOf(raw);
    expect(abiertas(ix).map((r) => r.id)).toEqual([a.id]);
    expect(sitioRevisionLabel(ix, { dentro: 'r' })).toBe('Ricky');
    expect(sitioRevisionLabel(ix, { lugar: 'coro' })).toBe('Iglesia › Coro');
    expect(sitioRevisionLabel(ix, { lugar: 'zz' })).toBeUndefined();
  });
});

it('la última revisión de un sitio: la última cerrada, no la abierta', () => {
  const ix = ixOf({
    inventario: {
      ...BASE.inventario,
      revisiones: {
        a: { lugar: 'igl', at: 1, fin: 50, u: 50 },
        b: { lugar: 'igl', at: 60, fin: 90, u: 90 },
        c: { lugar: 'igl', at: 100, u: 100 },
        d: { dentro: 'r', at: 1, fin: 200, u: 200 },
      },
    },
  });
  expect(ultimaRevision(ix, { lugar: 'igl' })).toBe(90);
  expect(ultimaRevision(ix, { dentro: 'r' })).toBe(200);
  expect(ultimaRevision(ix, { lugar: 'alm' })).toBeUndefined();
});
