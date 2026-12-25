/**
 * El catálogo cuando las cosas van mal (`services/catalog/store.ts`): ficheros
 * ilegibles, disco lleno, una nube que contesta a medias. Si algo de esto
 * falla, alguien abre la app en la capilla sin cobertura y no tiene canciones,
 * o pierde las que tenía.
 */
import {
  CatalogStore,
  FILE_CURRENT,
  FILE_PREVIOUS,
  FILE_TMP,
} from '@/services/catalog/store';
import { memoryFiles } from '@/services/catalog/filesTypes';
import type { Catalog } from '@/services/catalog/types';

const T0 = 1_600_000_000_000;
const T1 = 1_700_000_000_000;
const T2 = 1_800_000_000_000;

const songs = (n: number, tag = '') => ({
  entrada: {
    categoryTitle: 'A. Entrada',
    songs: Array.from({ length: n }, (_, i) => ({
      title: `Canción ${i}`,
      filename: `c${i}.cho`,
      content: `[C]letra ${i}${tag}`,
    })),
  },
});
const catalog = (updatedAt: number, n = 10, tag = ''): Catalog => ({
  v: 1,
  songs: { updatedAt, data: songs(n, tag) },
});

type Db = Record<string, unknown>;

function make(opts: {
  files?: ReturnType<typeof memoryFiles>;
  db?: Db;
  seed?: () => Catalog | null;
}) {
  const files = opts.files ?? memoryFiles();
  const db = opts.db ?? {};
  const read = jest.fn(async (path: string) => db[path] ?? null);
  const sleep = jest.fn(async (_ms: number) => undefined);
  const store = new CatalogStore({
    files,
    remote: { read },
    seed: opts.seed ?? (() => null),
    now: () => T2,
    sleep,
    timeoutMs: 50,
  });
  return { store, files, read, sleep };
}
const count = (store: CatalogStore) =>
  store.getState().catalog?.songs?.data.entrada?.songs.length ?? 0;
/** Cerrar la app y volver a abrirla: solo queda el disco. */
const reopen = async (files: ReturnType<typeof memoryFiles>) => {
  const { store } = make({ files });
  await store.init();
  return store;
};

beforeEach(() => {
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(() => {
  jest.restoreAllMocks();
});

describe('arrancar pase lo que pase', () => {
  it('si el disco da error al leer, hay canciones: las de la semilla', async () => {
    const files = memoryFiles();
    files.read = async () => {
      throw new Error('disco');
    };
    const { store } = make({ files, seed: () => catalog(T1) });
    await store.init();
    expect(store.getState().ready).toBe(true);
    expect(count(store)).toBe(10);
  });

  it('si la semilla no se puede leer, lo guardado sigue saliendo', async () => {
    const files = memoryFiles({
      [FILE_CURRENT]: JSON.stringify(catalog(T1, 7)),
    });
    const { store } = make({
      files,
      seed: () => {
        throw new Error('semilla rota');
      },
    });
    await store.init();
    expect(store.getState().ready).toBe(true);
    expect(count(store)).toBe(7);
  });

  it.each([
    ['un JSON a medias', '{"v":1,"songs":{"updatedAt":17'],
    ['vacío', ''],
    ['null', 'null'],
    ['otro formato de fichero', JSON.stringify({ ...catalog(T2), v: 2 })],
    ['sin canciones', JSON.stringify({ v: 1, songs: { updatedAt: T2 } })],
  ])(
    'un fichero guardado que es %s no deja la app sin canciones',
    async (_n, text) => {
      const files = memoryFiles({ [FILE_CURRENT]: text });
      const { store } = make({ files, seed: () => catalog(T0) });
      await store.init();
      expect(count(store)).toBe(10);
    },
  );

  it('si no se puede guardar la semilla, se arranca igual', async () => {
    const files = memoryFiles();
    files.write = async () => {
      throw new Error('disco lleno');
    };
    const { store } = make({ files, seed: () => catalog(T1) });
    await store.init();
    expect(count(store)).toBe(10);
  });

  it('pedir el arranque muchas veces a la vez lo lee una sola', async () => {
    const files = memoryFiles({ [FILE_CURRENT]: JSON.stringify(catalog(T1)) });
    const read = jest.spyOn(files, 'read');
    const { store } = make({ files });
    await Promise.all([store.init(), store.init(), store.init()]);
    expect(read).toHaveBeenCalledTimes(1);
  });
});

describe('lo que baja de la nube no estropea lo bueno', () => {
  it('una fecha nueva con el nodo vacío no borra ni los repertorios ni la configuración', async () => {
    const seed: Catalog = {
      ...catalog(T1),
      packs: { updatedAt: T1, data: { manana1: { title: 'Mañana 1' } } },
      cantoralConfig: { updatedAt: T1, data: { mode: 'navidad' } },
    };
    const { store, files } = make({
      seed: () => seed,
      db: {
        'songs/packs/updatedAt': T2,
        'songs/cantoralConfig/updatedAt': T2,
      },
    });
    expect((await store.refresh()).status).toBe('unchanged');
    for (const s of [store, await reopen(files)]) {
      expect(s.getState().catalog?.packs?.data).toEqual({
        manana1: { title: 'Mañana 1' },
      });
      expect(s.getState().catalog?.cantoralConfig?.data).toEqual({
        mode: 'navidad',
      });
    }
  });

  it('la configuración nueva entra sola, sin tocar las canciones, y queda guardada', async () => {
    const { store, files, read } = make({
      seed: () => catalog(T1),
      db: {
        'songs/updatedAt': T1,
        'songs/cantoralConfig/updatedAt': T2,
        'songs/cantoralConfig/data': { maintenance: true },
      },
    });
    const r = await store.refresh();
    expect(r).toMatchObject({ status: 'updated', nodes: ['cantoralConfig'] });
    expect(read).not.toHaveBeenCalledWith('songs/data');
    const again = await reopen(files);
    expect(count(again)).toBe(10);
    expect(again.getState().catalog?.cantoralConfig?.data).toEqual({
      maintenance: true,
    });
  });

  it('uno a medias (menos de lo que dice songs/meta) se rechaza aunque pase del 80 %', async () => {
    const { store, files } = make({
      seed: () => catalog(T1),
      db: {
        'songs/updatedAt': T2,
        'songs/data': songs(9),
        'songs/meta': { count: 10 },
      },
    });
    expect(await store.refresh()).toEqual({
      status: 'rejected',
      reason: 'incompleto',
    });
    expect(count(store)).toBe(10);
    expect(count(await reopen(files))).toBe(10);
  });

  it('si songs/meta no se puede leer, se sigue mirando que no falten canciones', async () => {
    const db: Db = { 'songs/updatedAt': T2, 'songs/data': songs(2) };
    const { store, read } = make({ seed: () => catalog(T1), db });
    read.mockImplementation(async (path: string) => {
      if (path === 'songs/meta') throw new Error('permission_denied');
      return db[path] ?? null;
    });
    expect((await store.refresh()).status).toBe('rejected');
    db['songs/data'] = songs(11);
    expect((await store.refresh({ force: true })).status).toBe('updated');
    expect(count(store)).toBe(11);
  });

  it('si se cae la red a mitad de la descarga, no se queda medio cantoral', async () => {
    const db: Db = {
      'songs/updatedAt': T2,
      'songs/data': songs(12),
      'songs/packs/updatedAt': T2,
    };
    const { store, read } = make({ seed: () => catalog(T1), db });
    read.mockImplementation(async (path: string) => {
      if (path === 'songs/packs/data') throw new Error('sin red');
      return db[path] ?? null;
    });
    expect((await store.refresh()).status).toBe('offline');
    expect(store.getState().catalog?.songs?.updatedAt).toBe(T1);
    expect(store.getState().checking).toBe(false);
    // Y al volver la red, entra entero.
    read.mockImplementation(async (path: string) => db[path] ?? null);
    expect((await store.refresh({ force: true })).status).toBe('updated');
    expect(count(store)).toBe(12);
    expect(store.getState().offline).toBe(false);
  });

  it('un tropiezo de la red se reintenta: baja a la primera que puede', async () => {
    const db: Db = { 'songs/updatedAt': T2, 'songs/data': songs(11) };
    const { store, read, sleep } = make({ seed: () => catalog(T1), db });
    await store.init();
    read.mockRejectedValueOnce(new Error('corte'));
    expect((await store.refresh()).status).toBe('updated');
    expect(sleep).toHaveBeenCalledTimes(1);
    expect(store.getState().offline).toBe(false);
  });

  it('dos avisos a la vez bajan el cantoral una sola vez', async () => {
    const db: Db = { 'songs/updatedAt': T2, 'songs/data': songs(11) };
    const { store, read } = make({ seed: () => catalog(T1), db });
    await Promise.all([
      store.refresh({ force: true }),
      store.refresh({ force: true }),
      store.refresh(),
    ]);
    expect(
      read.mock.calls.filter(([path]) => path === 'songs/data'),
    ).toHaveLength(1);
  });
});

describe('guardar sin perder', () => {
  it('con el disco lleno se canta con lo nuevo, y lo guardado sigue entero', async () => {
    const files = memoryFiles({ [FILE_CURRENT]: JSON.stringify(catalog(T1)) });
    const { store } = make({
      files,
      db: { 'songs/updatedAt': T2, 'songs/data': songs(11) },
    });
    await store.init();
    files.write = async () => {
      throw new Error('disco lleno');
    };
    expect((await store.refresh()).status).toBe('updated');
    expect(count(store)).toBe(11);
    expect(count(await reopen(files))).toBe(10);
  });

  it('un temporal escrito a medias no sustituye al bueno', async () => {
    const files = memoryFiles({ [FILE_CURRENT]: JSON.stringify(catalog(T1)) });
    const { store } = make({
      files,
      db: { 'songs/updatedAt': T2, 'songs/data': songs(11) },
    });
    await store.init();
    const write = files.write;
    files.write = (name, text) =>
      write(name, name === FILE_TMP ? text.slice(0, 40) : text);
    await store.refresh();
    expect(JSON.parse(files.files.get(FILE_CURRENT)!).songs.updatedAt).toBe(T1);
    expect(count(await reopen(files))).toBe(10);
  });

  it('se corte donde se corte al guardar, al volver a abrir hay cantoral', async () => {
    // Se apaga la app antes de cada una de las operaciones del disco.
    for (let cut = 0; cut < 6; cut++) {
      const files = memoryFiles({
        [FILE_CURRENT]: JSON.stringify(catalog(T1)),
        [FILE_PREVIOUS]: JSON.stringify(catalog(T0)),
      });
      const { store } = make({
        files,
        db: { 'songs/updatedAt': T2, 'songs/data': songs(11) },
      });
      await store.init();
      let left = cut;
      const stop = () => {
        if (left-- <= 0) throw new Error('apagada');
      };
      const { read, write, move } = files;
      files.read = async (n) => (stop(), read(n));
      files.write = async (n, t) => (stop(), write(n, t));
      files.move = async (a, b) => (stop(), move(a, b));
      await store.refresh();
      Object.assign(files, { read, write, move });
      const again = await reopen(files);
      expect({ cut, n: count(again) >= 10 }).toEqual({ cut, n: true });
      expect(again.getState().catalog!.songs!.updatedAt).toBeGreaterThanOrEqual(
        T1,
      );
    }
  });
});

describe('el cantoral que llega por la wifi del coro', () => {
  it('uno vacío o recortado no pisa el bueno, aunque diga ser más nuevo', async () => {
    const { store } = make({ seed: () => catalog(T1) });
    expect(await store.applyExternal(catalog(T2, 0))).toBe(false);
    expect(await store.applyExternal(catalog(T2, 3))).toBe(false);
    expect(count(store)).toBe(10);
    expect(store.getState().catalog?.songs?.updatedAt).toBe(T1);
  });

  it('entra solo lo que es más nuevo, y sin red queda para la próxima vez', async () => {
    const { store, files } = make({
      seed: () => ({
        ...catalog(T2, 10, ' la mía'),
        packs: { updatedAt: T1, data: { viejo: {} } },
      }),
    });
    const incoming: Catalog = {
      ...catalog(T1, 10, ' la vieja'),
      packs: { updatedAt: T2, data: { nuevo: {} } },
    };
    expect(await store.applyExternal(incoming)).toBe(true);
    const again = (await reopen(files)).getState().catalog!;
    expect(again.packs?.data).toEqual({ nuevo: {} });
    expect(again.songs?.data.entrada.songs[0].content).toContain('la mía');
  });
});

describe('lo que uno acaba de corregir (patchSongs)', () => {
  it('se ve ya, y la versión que publique la nube después manda', async () => {
    const db: Db = { 'songs/updatedAt': T1 };
    const { store } = make({ seed: () => catalog(T1), db });
    await store.init();
    const seen: number[] = [];
    store.subscribe(() => seen.push(count(store)));
    store.patchSongs(() => songs(10, ' corregida'));
    const first = () =>
      store.getState().catalog!.songs!.data.entrada.songs[0].content;
    expect(first()).toContain('corregida');
    expect(seen).toEqual([10]);
    db['songs/updatedAt'] = T2;
    db['songs/data'] = songs(10, ' publicada');
    await store.refresh({ force: true });
    expect(first()).toContain('publicada');
  });

  it('si el cambio no se puede hacer (undefined), no se queda sin canciones', async () => {
    const { store } = make({ seed: () => catalog(T1) });
    await store.init();
    store.patchSongs(() => undefined);
    expect(count(store)).toBe(10);
  });
});
