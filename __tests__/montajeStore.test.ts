import { memoryFiles } from '@/services/catalog/filesTypes';
import { MontajeStore, type MontajeRemote } from '@/services/montaje/store';
import { createMontaje, setMark, setIn } from '@/services/montaje/model';

/** Un Firebase de mentira: datos en memoria, conexión a mano. */
function fakeRemote() {
  let data: unknown = {};
  let connected = false;
  const docCbs = new Map<string, (raw: unknown) => void>();
  let indexCb: ((raw: unknown) => void) | null = null;
  let connCb: ((c: boolean) => void) | null = null;
  const writes: Record<string, unknown>[] = [];
  let fail = false;
  const at = (p: string[]) =>
    p.reduce<unknown>(
      (acc, k) =>
        acc && typeof acc === 'object'
          ? (acc as Record<string, unknown>)[k]
          : undefined,
      data,
    );
  const emit = () => {
    indexCb?.(at(['lista']) ?? null);
    for (const [id, cb] of docCbs) cb(at(['datos', id]) ?? null);
  };
  const remote: MontajeRemote = {
    watchIndex(cb) {
      indexCb = cb;
      cb(at(['lista']) ?? null);
      return () => {
        indexCb = null;
      };
    },
    watchDoc(id, cb) {
      docCbs.set(id, cb);
      cb(at(['datos', id]) ?? null);
      return () => docCbs.delete(id);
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
  const store = new MontajeStore({
    files,
    remote: fb.remote,
    now: () => t++,
    retryMs: 5,
  });
  return { store, fb, files };
}

const META = {
  id: 'vs26',
  title: 'Villancicos 2026',
  archived: false,
  createdAt: 1,
  updatedAt: 1,
};

it('sin red: el cambio se ve al momento y espera en la cola (también en el disco)', async () => {
  const { store, fb, files } = makeStore();
  await store.init();
  store.apply(createMontaje(META));
  const off = store.open('vs26');
  store.apply([setMark('vs26', 'ida', 'a', { s: 'ok', at: 5 })]);
  expect(store.index().active.map((m) => m.title)).toEqual([
    'Villancicos 2026',
  ]);
  expect(store.montaje('vs26')?.marks.ida.a?.s).toBe('ok');
  expect(store.getState().pending).toBe(3);
  expect(fb.writes).toEqual([]);
  await store.settled();
  expect(JSON.parse(files.files.get('cola.json') ?? '[]')).toHaveLength(3);
  off();
});

it('al volver la red manda la cola en una escritura y la vacía', async () => {
  const { store, fb } = makeStore();
  await store.init();
  store.apply(createMontaje(META));
  store.open('vs26');
  store.apply([setMark('vs26', 'ida', 'a', { s: 'ok', at: 5 })]);
  fb.connect(true);
  await flushAll();
  expect(fb.writes).toHaveLength(1);
  const keys = Object.keys(fb.writes[0]).sort();
  // La marca va dentro de los datos recién creados (una ruta no puede
  // colgar de otra en la misma escritura).
  expect(keys).toEqual(['datos/vs26', 'lista/vs26']);
  expect(
    (fb.writes[0]['datos/vs26'] as { marks: { ida: { a: { s: string } } } })
      .marks.ida.a.s,
  ).toBe('ok');
  expect(store.getState().pending).toBe(0);
  expect(store.montaje('vs26')?.marks.ida.a?.s).toBe('ok');
});

it('apunta cuándo y cuánto lleva hecho en el índice', async () => {
  const { store, fb } = makeStore();
  fb.data = {
    lista: { vs26: { title: 'V', createdAt: 1, updatedAt: 1 } },
    datos: {
      vs26: { phase: 'montaje', items: { a: { name: 'Micro', order: 1 } } },
    },
  };
  await store.init();
  store.open('vs26');
  fb.connect(true);
  store.apply([setMark('vs26', 'ida', 'a', { s: 'ok', at: 5 })]);
  await flushAll();
  expect(fb.writes[0]).toMatchObject({
    'datos/vs26/marks/ida/a': { s: 'ok', at: 5 },
    'lista/vs26/pct': { mat: 1 },
  });
  expect(typeof fb.writes[0]['lista/vs26/updatedAt']).toBe('number');
});

it('si dos chocan gana el último: no pisa una marca más nueva de otro móvil', async () => {
  const { store, fb } = makeStore();
  fb.data = {
    lista: { vs26: { title: 'V' } },
    datos: { vs26: { items: { a: { name: 'Micro' } } } },
  };
  await store.init();
  store.open('vs26');
  // Yo, sin red, a las 5.
  store.apply([setMark('vs26', 'ida', 'a', { s: 'ok', at: 5 })]);
  // Otro móvil, con red, a las 50.
  fb.data = setIn(fb.data, ['datos', 'vs26', 'marks', 'ida', 'a'], {
    s: 'lost',
    at: 50,
  });
  fb.connect(true);
  await flushAll();
  expect(store.montaje('vs26')?.marks.ida.a?.s).toBe('lost');
  expect(store.getState().pending).toBe(0);
});

it('si falla al mandar, lo guarda y lo reintenta', async () => {
  const { store, fb } = makeStore();
  await store.init();
  store.apply(createMontaje(META));
  fb.failWrites(true);
  fb.connect(true);
  await flushAll();
  expect(store.getState().pending).toBe(2);
  fb.failWrites(false);
  await new Promise((r) => setTimeout(r, 20));
  expect(store.getState().pending).toBe(0);
  expect(fb.writes).toHaveLength(1);
});

it('arranca de la copia del disco (y con la cola que quedó)', async () => {
  const files = memoryFiles({
    'indice.json': JSON.stringify({ vs26: { title: 'Del disco' } }),
    'vs26.json': JSON.stringify({ items: { a: { name: 'Micro' } } }),
    'cola.json': JSON.stringify([
      {
        scope: 'datos',
        id: 'vs26',
        path: ['marks', 'ida', 'a'],
        value: { s: 'ok', at: 3 },
        op: 'x-1',
        at: 3,
      },
    ]),
  });
  const fb = fakeRemote();
  // Firebase aún no ha contestado: el índice llega vacío hasta que conecte.
  const store = new MontajeStore({
    files,
    remote: {
      ...fb.remote,
      watchIndex: () => () => {},
      watchDoc: () => () => {},
    },
  });
  await store.init();
  expect(store.index().active[0].title).toBe('Del disco');
  store.open('vs26');
  await flushAll();
  expect(store.montaje('vs26')?.items[0].name).toBe('Micro');
  expect(store.montaje('vs26')?.marks.ida.a?.s).toBe('ok');
  expect(store.getState().pending).toBe(1);
});
