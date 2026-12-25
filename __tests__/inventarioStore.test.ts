import { memoryFiles } from '@/services/catalog/filesTypes';
import { setIn } from '@/services/montaje/model';
import {
  InventarioStore,
  alta,
  putPieza,
  type Ctx,
  type TecnicaRemote,
} from '@/services/inventario';

/** Un Firebase de mentira bajo `tecnica/`: datos en memoria, red a mano. */
function fakeRemote() {
  let data: unknown = {};
  let connected = false;
  let fail = false;
  const watchers = new Map<string, Set<(raw: unknown) => void>>();
  let connCb: ((c: boolean) => void) | null = null;
  const writes: Record<string, unknown>[] = [];
  const at = (p: string) =>
    p
      .split('/')
      .reduce<unknown>(
        (acc, k) =>
          acc && typeof acc === 'object'
            ? (acc as Record<string, unknown>)[k]
            : undefined,
        data,
      );
  const emit = () => {
    for (const [p, cbs] of watchers) cbs.forEach((cb) => cb(at(p) ?? null));
  };
  const remote: TecnicaRemote = {
    watch(path, cb) {
      const set = watchers.get(path) ?? new Set();
      set.add(cb);
      watchers.set(path, set);
      cb(at(path) ?? null);
      return () => set.delete(cb);
    },
    watchConnected(cb) {
      connCb = cb;
      cb(connected);
      return () => {
        connCb = null;
      };
    },
    async write(updates) {
      if (fail) throw new Error('sin red');
      writes.push(updates);
      for (const [k, v] of Object.entries(updates)) {
        data = setIn(data, k.split('/'), v);
      }
      emit();
    },
  };
  return {
    remote,
    writes,
    get data() {
      return data;
    },
    set data(d: unknown) {
      data = d;
      emit();
    },
    connect(c: boolean) {
      connected = c;
      connCb?.(c);
    },
    failWrites(f: boolean) {
      fail = f;
    },
  };
}

const flushAll = () => new Promise((r) => setTimeout(r, 0));

function makeStore(files = memoryFiles()) {
  const fb = fakeRemote();
  let t = 1000;
  const store = new InventarioStore({
    files,
    remote: fb.remote,
    now: () => t++,
    retryMs: 5,
  });
  return { store, fb, files };
}

const ctx = (now = 2000): Ctx => {
  let i = 0;
  return { now, by: 'DP', makeId: () => `n${now}-${++i}` };
};

const XLR = {
  cat: 'cables' as const,
  tipo: 'xlr',
  specs: { len: 10 },
  qty: 12,
  individual: false,
  destino: null,
};

it('sin red: el alta se ve al momento y espera en la cola (también en disco)', async () => {
  const { store, fb, files } = makeStore();
  await store.init();
  const r = alta(store.index(), XLR, ctx());
  store.apply(r.changes);
  expect(store.inventario().fichas.map((f) => f.name)).toEqual(['XLR 10 m']);
  expect(store.index().deFicha.get(r.fichaId)?.[0].qty).toBe(12);
  expect(store.getState().pending).toBe(r.changes.length);
  expect(fb.writes).toEqual([]);
  await store.settled();
  expect(JSON.parse(files.files.get('cola.json') ?? '[]')).toHaveLength(
    r.changes.length,
  );
});

it('al volver la red manda todo en una escritura (historial incluido)', async () => {
  const { store, fb } = makeStore();
  await store.init();
  const r = alta(store.index(), XLR, ctx());
  store.apply(r.changes);
  fb.connect(true);
  await flushAll();
  expect(fb.writes).toHaveLength(1);
  const keys = Object.keys(fb.writes[0]).sort();
  expect(keys.some((k) => k.startsWith('inventario/fichas/'))).toBe(true);
  expect(keys.some((k) => k.startsWith('historial/'))).toBe(true);
  expect(store.getState().pending).toBe(0);
  expect(store.inventario().piezas).toHaveLength(1);
});

it('se abre con la copia del disco, sin red', async () => {
  const files = memoryFiles({
    'inventario.json': JSON.stringify({
      fichas: { a: { name: 'Cajón', cat: 'instrumentos' } },
      piezas: { p: { f: 'a' } },
    }),
  });
  // Firebase no contesta (sin cobertura en el almacén).
  const store = new InventarioStore({
    files,
    remote: {
      watch: () => () => {},
      watchConnected: () => () => {},
      write: async () => {},
    },
  });
  await store.init();
  expect(store.getState().loaded).toBe(true);
  expect(store.inventario().fichas.map((f) => f.name)).toEqual(['Cajón']);
});

it('gana la última: no se manda lo de la cola si Firebase tiene algo más nuevo', async () => {
  const { store, fb } = makeStore();
  fb.data = {
    inventario: {
      fichas: { a: { name: 'Micro', cat: 'micros', u: 1 } },
      piezas: { p: { f: 'a', st: 'averiado', u: 9000 } },
    },
  };
  await store.init();
  const p = store.index().pieza.get('p')!;
  store.apply([putPieza({ ...p, st: 'bien', u: 5000 })]);
  fb.connect(true);
  await flushAll();
  expect(fb.writes).toEqual([]);
  expect(store.getState().pending).toBe(0);
  expect(store.index().pieza.get('p')!.st).toBe('averiado');
});

it('si falla el envío, reintenta y no pierde nada', async () => {
  const { store, fb } = makeStore();
  await store.init();
  fb.failWrites(true);
  fb.connect(true);
  store.apply(alta(store.index(), XLR, ctx()).changes);
  await flushAll();
  expect(store.getState().pending).toBeGreaterThan(0);
  fb.failWrites(false);
  await new Promise((r) => setTimeout(r, 20));
  expect(store.getState().pending).toBe(0);
  expect(fb.writes).toHaveLength(1);
});

it('el historial de la cola se ve antes de llegar a Firebase', async () => {
  const { store } = makeStore();
  await store.init();
  const r = alta(store.index(), XLR, ctx());
  store.apply(r.changes);
  expect(store.pendingLog(r.piezaIds[0]).map((e) => e.k)).toEqual(['alta']);
});

it('al volver la red, no pisa lo que otra persona cambió después durante el corte', async () => {
  const { store, fb } = makeStore();
  // Como Firebase: sin conexión no llega nada, y al volver llega más tarde.
  let online = false;
  const cbs = new Set<(raw: unknown) => void>();
  const avisar = (cb: (raw: unknown) => void) =>
    setTimeout(() => {
      const d = fb.data as { inventario?: unknown };
      if (online && cbs.has(cb)) cb(d.inventario ?? null);
    }, 0);
  fb.remote.watch = (_path, cb) => {
    cbs.add(cb);
    avisar(cb);
    return () => cbs.delete(cb);
  };
  const conectar = (c: boolean) => {
    online = c;
    fb.connect(c);
    if (c) cbs.forEach(avisar);
  };
  await store.init();
  conectar(true);
  store.apply(alta(store.index(), XLR, ctx()).changes);
  await new Promise((r) => setTimeout(r, 20));
  const pieza = Object.keys(
    (fb.data as { inventario: { piezas: object } }).inventario.piezas,
  )[0];
  cbs.forEach(avisar);
  await flushAll();
  expect(store.index().pieza.get(pieza)?.qty).toBe(12);
  conectar(false);
  const p = store.index().pieza.get(pieza)!;
  store.apply([putPieza({ ...p, qty: 5, u: 5000 })]);
  // Otro móvil, más tarde.
  fb.data = setIn(fb.data, ['inventario', 'piezas', pieza], {
    ...(fb.data as { inventario: { piezas: Record<string, object> } })
      .inventario.piezas[pieza],
    qty: 9,
    u: 9000,
  });
  conectar(true);
  await new Promise((r) => setTimeout(r, 20));
  expect(store.getState().pending).toBe(0);
  expect(store.index().pieza.get(pieza)?.qty).toBe(9);
});
