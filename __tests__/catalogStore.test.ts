/**
 * `CatalogStore` (`services/catalog/store.ts`) con disco, red y reloj falsos.
 * Lo que importa (`02-datos-offline.md` §3):
 *  - nunca vacío: arranca con lo guardado o con la semilla;
 *  - las canciones salen de la web del editor, y Firebase queda de reserva;
 *  - nunca re-baja lo que ya tiene; baja solo si es más nuevo;
 *  - un corte a mitad de guardar deja el catálogo anterior intacto;
 *  - un catálogo roto no sustituye a uno bueno;
 *  - lo que llega por la wifi del coro se aplica igual (solo si es más nuevo).
 */
import {
  CatalogStore,
  FILE_CURRENT,
  FILE_PREVIOUS,
  FILE_TMP,
  type CatalogWeb,
} from '@/services/catalog/store';
import { memoryFiles } from '@/services/catalog/filesTypes';
import type { Catalog } from '@/services/catalog/types';
import type { WebIndex } from '@/utils/webCatalog';

const songs = (n: number, tag = '') => ({
  entrada: {
    categoryTitle: 'A. Entrada',
    songs: Array.from({ length: n }, (_, i) => ({
      title: `Canción ${i}${tag}`,
      filename: `c${i}.cho`,
      content: `[C]letra ${i}${tag}`,
    })),
  },
});

const T1 = 1_700_000_000_000;
const T2 = 1_800_000_000_000;

function makeRemote(db: Record<string, unknown>) {
  const read = jest.fn(async (path: string) => (path in db ? db[path] : null));
  return { read };
}

function make(opts: {
  files?: ReturnType<typeof memoryFiles>;
  db?: Record<string, unknown>;
  seed?: Catalog | null;
  now?: () => number;
  web?: CatalogWeb;
}) {
  const files = opts.files ?? memoryFiles();
  const remote = makeRemote(opts.db ?? {});
  const store = new CatalogStore({
    files,
    remote,
    web: opts.web,
    seed: () => opts.seed ?? null,
    now: opts.now ?? (() => T2),
    sleep: async () => {},
    timeoutMs: 50,
  });
  return { store, files, remote };
}

const seedCatalog: Catalog = {
  v: 1,
  songs: { updatedAt: T1, data: songs(3) },
};

describe('arranque', () => {
  it('sin nada guardado usa la semilla y la copia al disco', async () => {
    const { store, files } = make({ seed: seedCatalog });
    await store.init();
    expect(store.getState().ready).toBe(true);
    expect(store.getState().catalog?.songs?.updatedAt).toBe(T1);
    expect(JSON.parse(files.files.get(FILE_CURRENT)!).songs.updatedAt).toBe(T1);
  });

  it('con lo guardado más nuevo que la semilla, lo guardado', async () => {
    const files = memoryFiles({
      [FILE_CURRENT]: JSON.stringify({
        v: 1,
        songs: { updatedAt: T2, data: songs(5) },
      }),
    });
    const { store } = make({ files, seed: seedCatalog });
    await store.init();
    expect(store.getState().catalog?.songs?.updatedAt).toBe(T2);
  });

  it('si se cortó entre quitar el actual y poner el nuevo, usa el temporal', async () => {
    const files = memoryFiles({
      [FILE_TMP]: JSON.stringify({
        v: 1,
        songs: { updatedAt: T2, data: songs(4) },
      }),
      [FILE_PREVIOUS]: JSON.stringify({
        v: 1,
        songs: { updatedAt: T1, data: songs(3) },
      }),
    });
    const { store } = make({ files });
    await store.init();
    expect(store.getState().catalog?.songs?.updatedAt).toBe(T2);
  });

  it('un actual corrupto cae al anterior', async () => {
    const files = memoryFiles({
      [FILE_CURRENT]: '{"v":1,"songs":',
      [FILE_PREVIOUS]: JSON.stringify({
        v: 1,
        songs: { updatedAt: T1, data: songs(3) },
      }),
    });
    const { store } = make({ files });
    await store.init();
    expect(store.getState().catalog?.songs?.updatedAt).toBe(T1);
  });
});

describe('refresco', () => {
  it('no baja si el remoto es igual', async () => {
    const { store, remote } = make({
      seed: seedCatalog,
      db: { 'songs/updatedAt': T1, 'songs/data': songs(9) },
    });
    const r = await store.refresh();
    expect(r.status).toBe('unchanged');
    expect(remote.read).not.toHaveBeenCalledWith('songs/data');
  });

  it('no baja si el remoto es menor', async () => {
    const { store, remote } = make({
      seed: { v: 1, songs: { updatedAt: T2, data: songs(3) } },
      db: { 'songs/updatedAt': T1, 'songs/data': songs(9) },
    });
    expect((await store.refresh()).status).toBe('unchanged');
    expect(remote.read).not.toHaveBeenCalledWith('songs/data');
  });

  it('baja si es mayor, lo guarda y dice qué hay de nuevo', async () => {
    const { store, files } = make({
      seed: seedCatalog,
      db: { 'songs/updatedAt': T2 / 1000, 'songs/data': songs(4) },
    });
    const r = await store.refresh();
    expect(r.status).toBe('updated');
    if (r.status === 'updated') expect(r.diff?.added).toHaveLength(1);
    expect(store.getState().catalog?.songs?.updatedAt).toBe(T2);
    expect(JSON.parse(files.files.get(FILE_CURRENT)!).songs.updatedAt).toBe(T2);
    expect(JSON.parse(files.files.get(FILE_PREVIOUS)!).songs.updatedAt).toBe(
      T1,
    );
  });

  it('un cantoral vacío o mucho más pequeño se rechaza y se queda el bueno', async () => {
    const { store } = make({
      seed: { v: 1, songs: { updatedAt: T1, data: songs(10) } },
      db: { 'songs/updatedAt': T2, 'songs/data': songs(2) },
    });
    const r = await store.refresh();
    expect(r).toEqual({ status: 'rejected', reason: 'demasiado pequeño' });
    expect(store.getState().catalog?.songs?.updatedAt).toBe(T1);
  });

  it('un corte al guardar deja el catálogo anterior en el disco', async () => {
    const files = memoryFiles();
    const { store } = make({
      files,
      seed: seedCatalog,
      db: { 'songs/updatedAt': T2, 'songs/data': songs(4) },
    });
    await store.init();
    const before = files.files.get(FILE_CURRENT);
    // El disco «se corta» al mover el temporal a su sitio.
    files.move = jest.fn(async () => {
      throw new Error('corte');
    });
    await store.refresh();
    expect(files.files.get(FILE_CURRENT)).toBe(before);
  });

  it('sin red: lo que hay sigue y avisa de que no hay conexión', async () => {
    const { store, remote } = make({ seed: seedCatalog });
    remote.read.mockRejectedValue(new Error('sin red'));
    const r = await store.refresh();
    expect(r.status).toBe('offline');
    expect(store.getState().offline).toBe(true);
    expect(store.getState().catalog?.songs?.updatedAt).toBe(T1);
  });

  it('una red colgada se corta por tiempo y se reintenta', async () => {
    const { store, remote } = make({ seed: seedCatalog });
    remote.read.mockImplementation(() => new Promise(() => {}));
    const r = await store.refresh();
    expect(r.status).toBe('offline');
    // 1 intento + 3 reintentos de `songs/updatedAt`, como mínimo.
    expect(
      remote.read.mock.calls.filter((c) => c[0] === 'songs/updatedAt').length,
    ).toBe(4);
  });

  it('como mucho cada 15 min, salvo que se fuerce', async () => {
    let now = T2;
    const { store, remote } = make({
      seed: seedCatalog,
      db: { 'songs/updatedAt': T1 },
      now: () => now,
    });
    await store.refresh();
    const calls = remote.read.mock.calls.length;
    now += 60_000;
    expect((await store.refresh()).status).toBe('skipped');
    expect(remote.read.mock.calls.length).toBe(calls);
    expect((await store.refresh({ force: true })).status).toBe('unchanged');
  });

  it('si falló la red, al volver a la app se mira otra vez sin esperar', async () => {
    let now = T2;
    const { store, remote } = make({
      seed: seedCatalog,
      db: { 'songs/updatedAt': T2, 'songs/data': songs(5) },
      now: () => now,
    });
    const read = remote.read.getMockImplementation()!;
    remote.read.mockRejectedValue(new Error('timeout'));
    expect((await store.refresh()).status).toBe('offline');
    remote.read.mockImplementation(read);
    now += 60_000;
    expect((await store.refresh()).status).toBe('updated');
  });

  it('un cantoral rechazado no deja sin llegar la configuración ni los bloques', async () => {
    const { store } = make({
      seed: seedCatalog,
      db: {
        'songs/updatedAt': T2,
        'songs/data': {},
        'songs/cantoralConfig/updatedAt': T2,
        'songs/cantoralConfig/data': { mode: 'navidad' },
      },
    });
    expect((await store.refresh()).status).toBe('updated');
    const { catalog } = store.getState();
    expect(catalog?.songs?.updatedAt).toBe(T1);
    expect(catalog?.cantoralConfig?.data).toEqual({ mode: 'navidad' });
  });

  it('lo que cambia aquí mientras se baja no se pierde al acabar', async () => {
    const { store, remote, files } = make({
      seed: seedCatalog,
      db: { 'songs/updatedAt': T1, 'songs/tags/updatedAt': T2 },
    });
    await store.init();
    const read = remote.read.getMockImplementation()!;
    let arrive: (tags: unknown) => void = () => {};
    remote.read.mockImplementation((path) =>
      path === 'songs/tags/data'
        ? new Promise((r) => (arrive = r))
        : read(path),
    );
    const going = store.refresh();
    await new Promise((r) => setTimeout(r, 5));
    // Entretanto, un bloque por la wifi del coro y una canción editada aquí.
    await store.applyExternal({
      v: 1,
      packs: { updatedAt: T2, data: { a: 1 } },
    });
    store.patchSongs(() => songs(3, ' editada') as never);
    arrive({ t: 1 });
    expect((await going).status).toBe('updated');
    const { catalog } = store.getState();
    expect(catalog?.tags?.data).toEqual({ t: 1 });
    expect(catalog?.packs?.data).toEqual({ a: 1 });
    expect(catalog?.songs?.data.entrada.songs[0].content).toContain('editada');
    expect(JSON.parse(files.files.get(FILE_CURRENT)!).packs.data).toEqual({
      a: 1,
    });
  });

  it('en directo: la canción que se ve cambia de contenido pero no de sitio', async () => {
    const { store } = make({
      seed: seedCatalog,
      db: { 'songs/updatedAt': T2, 'songs/data': songs(3, ' corregida') },
    });
    await store.init();
    const before = store.getState().catalog!.songs!.data.entrada.songs[1];
    await store.refresh();
    const after = store.getState().catalog!.songs!.data.entrada.songs[1];
    expect(after.filename).toBe(before.filename);
    expect(after.content).toContain('corregida');
    expect(store.getState().lastDiff?.changed).toHaveLength(3);
  });
});

/** La web del editor con un cantoral publicado, y lo que se le pide. */
function makeWeb(published: Record<string, { songs: object[] }>, at = T2) {
  const server = {
    published,
    at,
    down: false,
    config: undefined as WebIndex['cantoralConfig'],
  };
  const downloaded: string[] = [];
  const huella = (x: unknown) => JSON.stringify(x);
  const web: CatalogWeb = {
    index: jest.fn(async () => {
      if (server.down) throw new Error('la web no contesta');
      const partes = Object.fromEntries(
        Object.entries(server.published).map(([k, v]) => [k, huella(v)]),
      );
      const extra = { updatedAt: T1, huella: 'x' };
      return {
        v: 1 as const,
        foto: '1',
        songs: {
          updatedAt: server.at,
          huella: huella(partes),
          partes,
          count: 1,
        },
        tags: extra,
        packs: extra,
        ...(server.config ? { cantoralConfig: server.config } : {}),
      };
    }),
    node: jest.fn(async (index, name, local) => {
      if (name !== 'songs') return { ...index[name], data: {} };
      const { updatedAt, huella: h, partes } = index.songs;
      for (const k of Object.keys(partes)) {
        if (local?.partes?.[k] !== partes[k]) downloaded.push(k);
      }
      return { updatedAt, huella: h, partes, data: server.published };
    }),
  };
  return { web, server, downloaded };
}

const twoCategories = (tag = '') => ({
  ...songs(3),
  salida: songs(3, tag).entrada,
});

describe('las canciones, de la web del editor', () => {
  it('la primera vez baja todo; al corregir una canción, solo su categoría', async () => {
    const { web, server, downloaded } = makeWeb(twoCategories());
    const { store, remote } = make({ seed: seedCatalog, web });
    expect((await store.refresh()).status).toBe('updated');
    expect(downloaded).toEqual(['entrada', 'salida']);
    // Las canciones no se le piden a Firebase: solo la configuración.
    expect(remote.read.mock.calls.map(([p]) => p)).toEqual([
      'songs/cantoralConfig/updatedAt',
    ]);

    downloaded.length = 0;
    server.published = twoCategories(' corregida');
    server.at += 1000;
    expect((await store.checkWeb('2')).status).toBe('updated');
    expect(web.index).toHaveBeenLastCalledWith('2');
    expect(downloaded).toEqual(['salida']);
    expect(
      store.getState().catalog!.songs!.data.salida.songs[0].content,
    ).toContain('corregida');
  });

  it('sin nada nuevo ni baja ni repinta a nadie', async () => {
    const { web } = makeWeb(twoCategories());
    const { store } = make({ seed: seedCatalog, web });
    await store.refresh();
    const { version } = store.getState();
    const nodes = jest.mocked(web.node).mock.calls.length;
    expect((await store.checkWeb()).status).toBe('unchanged');
    expect(store.getState().version).toBe(version);
    expect(web.node).toHaveBeenCalledTimes(nodes);
  });

  it('la configuración: de la web y de Firebase, la más nueva', async () => {
    const { web, server } = makeWeb(twoCategories());
    const db: Record<string, unknown> = {
      'songs/cantoralConfig/updatedAt': T1,
      'songs/cantoralConfig/data': { mode: 'normal' },
    };
    server.config = { updatedAt: T1 + 5, data: { mode: 'navidad' } };
    const { store } = make({ seed: seedCatalog, web, db });
    await store.refresh();
    const config = () => store.getState().catalog!.cantoralConfig;
    expect(config()).toEqual({ updatedAt: T1 + 5, data: { mode: 'navidad' } });

    // Con lo mismo no se repinta; al cambiarla en el editor, llega sola.
    expect((await store.checkWeb('2')).status).toBe('unchanged');
    server.config = { updatedAt: T1 + 9, data: { mode: 'normal' } };
    expect((await store.checkWeb('3')).status).toBe('updated');
    expect(config()?.data).toEqual({ mode: 'normal' });

    // Alguien la cambia donde siempre, y la web aún no se ha enterado.
    db['songs/cantoralConfig/updatedAt'] = T1 + 20;
    db['songs/cantoralConfig/data'] = { mode: 'navidad', to: '2027-01-06' };
    await store.refresh({ force: true });
    expect(config()?.updatedAt).toBe(T1 + 20);

    // Y una con mala forma no hace nada.
    server.config = { updatedAt: T2, data: null as never };
    expect((await store.checkWeb('4')).status).toBe('unchanged');
  });

  it('si la web no contesta, el cantoral sale de Firebase', async () => {
    const { web, server } = makeWeb(twoCategories());
    server.down = true;
    const { store } = make({
      seed: seedCatalog,
      web,
      db: { 'songs/updatedAt': T2, 'songs/data': songs(5) },
    });
    expect((await store.refresh()).status).toBe('updated');
    expect(store.getState().offline).toBe(false);
    expect(store.getState().catalog!.songs!.data.entrada.songs).toHaveLength(5);
  });

  it('lo de Firebase, que apunta la hora un rato después, no pisa lo de la web', async () => {
    const { web, server } = makeWeb(twoCategories(' de la web'));
    const db: Record<string, unknown> = {};
    const { store } = make({ seed: seedCatalog, web, db });
    await store.refresh();
    server.down = true;
    db['songs/updatedAt'] = T2 + 5 * 60_000;
    db['songs/data'] = twoCategories(' de Firebase');
    expect((await store.refresh({ force: true })).status).toBe('unchanged');
    // Un día después sí es otro cantoral.
    db['songs/updatedAt'] = T2 + 24 * 60 * 60_000;
    expect((await store.refresh({ force: true })).status).toBe('updated');
    // Y en cuanto la web vuelve, manda ella.
    server.down = false;
    expect((await store.checkWeb()).status).toBe('updated');
    expect(
      store.getState().catalog!.songs!.data.salida.songs[0].content,
    ).toContain('de la web');
  });

  it('sin red al abrir: en cuanto contesta la web, se mira lo demás', async () => {
    const { web, server } = makeWeb(twoCategories());
    server.down = true;
    const db: Record<string, unknown> = {};
    const { store, remote } = make({ seed: seedCatalog, web, db });
    const read = remote.read.getMockImplementation()!;
    remote.read.mockRejectedValue(new Error('timeout'));
    expect((await store.refresh()).status).toBe('offline');
    server.down = false;
    remote.read.mockImplementation(read);
    db['songs/cantoralConfig/updatedAt'] = T2;
    db['songs/cantoralConfig/data'] = { mode: 'navidad' };
    expect(await store.checkWeb()).toMatchObject({
      status: 'updated',
      nodes: expect.arrayContaining(['songs', 'cantoralConfig']),
    });
    expect(store.getState().offline).toBe(false);
  });

  it('un cantoral roto no entra, y no se vuelve a bajar en cada mirada', async () => {
    const { web, server, downloaded } = makeWeb({ entrada: { songs: [] } });
    const { store } = make({ seed: seedCatalog, web });
    await store.init();
    await store.refresh();
    expect(store.getState().catalog!.songs!.data.entrada.songs).toHaveLength(3);
    expect(downloaded).toEqual(['entrada']);
    expect((await store.checkWeb()).status).toBe('unchanged');
    expect(downloaded).toEqual(['entrada']);
    // Publican uno bueno: entra.
    server.published = twoCategories();
    expect((await store.checkWeb()).status).toBe('updated');
  });

  it('lo editado aquí deja de contar como bajado: vuelve a bajar esa categoría', async () => {
    const { web, server, downloaded } = makeWeb(twoCategories());
    const { store } = make({ seed: seedCatalog, web });
    await store.refresh();
    store.patchSongs((d) => ({ ...d, salida: songs(3, ' a mano').entrada }));
    downloaded.length = 0;
    server.published = { ...twoCategories(), extra: songs(1).entrada };
    server.at += 1000;
    await store.checkWeb();
    expect(downloaded).toEqual(['salida', 'extra']);
  });
});

describe('cantoral que llega por la wifi del coro', () => {
  it('sin internet, recibirlo no hace creer que ya se ha mirado la nube', async () => {
    const { store, remote } = make({ seed: seedCatalog });
    remote.read.mockRejectedValue(new Error('timeout'));
    await store.refresh();
    await store.applyExternal({
      v: 1,
      songs: { updatedAt: T2, data: songs(5) },
    });
    expect(store.getState().offline).toBe(true);
    expect((await store.refresh()).status).toBe('offline');
  });

  it('se aplica si es más nuevo y no si es igual o más viejo', async () => {
    const { store } = make({ seed: seedCatalog });
    expect(
      await store.applyExternal({
        v: 1,
        songs: { updatedAt: T1, data: songs(5) },
      }),
    ).toBe(false);
    expect(
      await store.applyExternal({
        v: 1,
        songs: { updatedAt: T2, data: songs(5) },
      }),
    ).toBe(true);
    expect(store.getState().catalog?.songs?.updatedAt).toBe(T2);
  });
});

describe('no bajar el cantoral más veces de la cuenta', () => {
  const reads = (remote: { read: jest.Mock }) =>
    remote.read.mock.calls.filter(([p]) => p === 'songs/data').length;

  it('uno rechazado no se vuelve a bajar al volver a la app, salvo forzando', async () => {
    let now = T2;
    const { store, remote } = make({
      seed: seedCatalog,
      db: { 'songs/updatedAt': T2, 'songs/data': {} },
      now: () => now,
    });
    expect((await store.refresh()).status).toBe('rejected');
    now += 60 * 60_000;
    expect((await store.refresh()).status).toBe('unchanged');
    expect(reads(remote)).toBe(1);
    expect((await store.refresh({ force: true })).status).toBe('rejected');
    expect(reads(remote)).toBe(2);
  });

  it('si la descarga no llega a tiempo no se pide otra encima', async () => {
    const { store, remote } = make({
      seed: seedCatalog,
      db: { 'songs/updatedAt': T2 },
    });
    const read = remote.read.getMockImplementation()!;
    remote.read.mockImplementation((p) =>
      p === 'songs/data' ? new Promise(() => {}) : read(p),
    );
    expect((await store.refresh()).status).toBe('offline');
    expect(reads(remote)).toBe(1);
  });

  it('un error de red de verdad sí se reintenta', async () => {
    const { store, remote } = make({
      seed: seedCatalog,
      db: { 'songs/updatedAt': T2, 'songs/data': songs(5) },
    });
    const read = remote.read.getMockImplementation()!;
    let failed = false;
    remote.read.mockImplementation(async (p) => {
      if (p === 'songs/data' && !failed) {
        failed = true;
        throw new Error('red');
      }
      return read(p);
    });
    expect((await store.refresh()).status).toBe('updated');
    expect(reads(remote)).toBe(2);
  });
});
