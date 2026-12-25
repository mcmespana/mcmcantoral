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

/** Como Firebase de verdad: sin conexión no llega nada, y al volver, primero
 *  avisa de que hay conexión y lo que cambiaron otros llega después. */
function remotoConCortes(inicial: unknown) {
  let data = inicial;
  let connCb: ((c: boolean) => void) | null = null;
  let online = false;
  const docs = new Set<{ id: string; cb: (raw: unknown) => void }>();
  let indexCb: ((raw: unknown) => void) | null = null;
  const de = (k: string, id?: string) => {
    const nodo = (data as Record<string, Record<string, unknown>>)[k];
    return (id ? nodo?.[id] : nodo) ?? null;
  };
  const luego = (f: () => void) =>
    setTimeout(() => {
      if (online) f();
    }, 0);
  const emitir = () => {
    indexCb?.(de('lista'));
    docs.forEach((d) => d.cb(de('datos', d.id)));
  };
  const remote: MontajeRemote = {
    watchIndex(cb) {
      indexCb = cb;
      luego(() => cb(de('lista')));
      return () => {};
    },
    watchDoc(id, cb) {
      const d = { id, cb };
      docs.add(d);
      luego(() => docs.has(d) && cb(de('datos', id)));
      return () => docs.delete(d);
    },
    watchConnected(cb) {
      connCb = cb;
      cb(online);
      return () => {};
    },
    async write(updates) {
      for (const [k, v] of Object.entries(updates)) {
        data = setIn(data, k.split('/'), v);
      }
      emitir();
    },
  };
  return {
    remote,
    get data() {
      return data as {
        lista: Record<string, { pct?: { mat?: number } }>;
        datos: Record<
          string,
          { marks?: { ida?: Record<string, { s: string }> } }
        >;
      };
    },
    /** Otro móvil cambia algo (aquí llega solo si hay conexión). */
    otro(path: string[], v: unknown) {
      data = setIn(data, path, v);
      if (online) emitir();
    },
    conectar(c: boolean) {
      online = c;
      connCb?.(c);
      if (c) luego(emitir);
    },
  };
}

const DOS_COSAS = {
  lista: {
    vs26: { title: 'V', createdAt: 1, updatedAt: 1, pct: { mat: 0.5 } },
  },
  datos: {
    vs26: {
      items: { a: { name: 'Micro', order: 1 }, b: { name: 'Pie', order: 2 } },
      marks: { ida: { b: { s: 'ok', at: 1 } } },
    },
  },
};
const espera = () => new Promise((r) => setTimeout(r, 15));

describe.each(['abierto', 'cerrado'])(
  'al volver la red con el montaje %s',
  (como) => {
    it('no pisa lo que otro marcó después durante el corte', async () => {
      const fb = remotoConCortes(DOS_COSAS);
      const store = new MontajeStore({
        files: memoryFiles(),
        remote: fb.remote,
      });
      await store.init();
      fb.conectar(true);
      const cerrar = store.open('vs26');
      await espera();
      fb.conectar(false);
      store.apply([setMark('vs26', 'ida', 'a', { s: 'ok', at: 5 })]);
      if (como === 'cerrado') cerrar();
      fb.otro(['datos', 'vs26', 'marks', 'ida', 'a'], { s: 'lost', at: 50 });
      fb.conectar(true);
      await espera();
      expect(fb.data.datos.vs26.marks?.ida?.a.s).toBe('lost');
      expect(store.getState().pending).toBe(0);
    });
  },
);

it('tras reiniciar la app, la cola no deja la lista con el material a cero', async () => {
  const fb = remotoConCortes(DOS_COSAS);
  const files = memoryFiles({
    'cola.json': JSON.stringify([
      { ...setMark('vs26', 'ida', 'a', { s: 'ok', at: 9 }), op: 'x', at: 9 },
    ]),
  });
  const store = new MontajeStore({ files, remote: fb.remote });
  await store.init();
  fb.conectar(true);
  await espera();
  expect(store.getState().pending).toBe(0);
  expect(fb.data.lista.vs26.pct).toEqual({ mat: 1 });
});

it('lo mandado con el montaje cerrado sigue marcado al abrirlo sin red', async () => {
  const fb = remotoConCortes(DOS_COSAS);
  const files = memoryFiles();
  const store = new MontajeStore({ files, remote: fb.remote });
  await store.init();
  fb.conectar(true);
  const cerrar = store.open('vs26');
  await espera();
  fb.conectar(false);
  store.apply([setMark('vs26', 'ida', 'a', { s: 'ok', at: 5 })]);
  cerrar();
  fb.conectar(true);
  await espera();
  fb.conectar(false);
  store.open('vs26');
  expect(store.montaje('vs26')?.marks.ida.a?.s).toBe('ok');
  // Y con la app reiniciada, desde el disco.
  await store.settled();
  const otra = new MontajeStore({ files, remote: fb.remote });
  await otra.init();
  otra.open('vs26');
  await flushAll();
  expect(otra.montaje('vs26')?.marks.ida.a?.s).toBe('ok');
});
