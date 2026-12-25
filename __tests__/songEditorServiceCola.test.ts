/**
 * Guardar una canción desde el móvil (administradores): lo que se escribe
 * llega al cantoral o se queda en la cola de este aparato, y nunca se pierde
 * por el camino. Si algo de esto falla, quien corrige un acorde sin cobertura
 * cree que lo ha dejado arreglado y su cambio ha desaparecido.
 *
 * El cantoral (el NAS) se simula en `mockServer`; el teléfono, con un
 * almacenamiento que sobrevive a cerrar la app (`openApp()` = volver a abrirla).
 */
import type * as Service from '@/services/songEditorService';

type Answer = { status?: number; body?: unknown } | 'sin-red';
interface Request {
  path: string;
  method: string;
  auth: string;
  body: Record<string, unknown> | undefined;
}

const mockDisk = new Map<string, string>();
const mockPatchSongs = jest.fn();
const mockRefresh = jest.fn();
let mockUrl: unknown = 'https://cantoral.test/';
let mockToken: string | null = 'pase';

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: async (k: string) => mockDisk.get(k) ?? null,
    setItem: async (k: string, v: string) => void mockDisk.set(k, v),
  },
}));
jest.mock('expo-file-system', () => ({ File: class {} }));
jest.mock('firebase/database', () => ({
  getDatabase: jest.fn(),
  ref: (_db: unknown, path: string) => path,
  get: async (path: string) => ({
    val: () => (path === 'songs/editor/url' ? mockUrl : null),
  }),
}));
jest.mock('@/utils/firebaseApp', () => ({ getFirebaseApp: jest.fn() }));
jest.mock('@/utils/firebaseAuth', () => ({
  getFirebaseAuth: () => ({
    currentUser: mockToken ? { getIdToken: async () => mockToken } : null,
  }),
}));
jest.mock('@/services/catalog', () => ({
  catalogStore: {
    patchSongs: (f: unknown) => mockPatchSongs(f),
    refresh: (o: unknown) => mockRefresh(o),
  },
}));
jest.mock('@/utils/logger', () => ({
  logger: {
    debug: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  },
}));

const realFetch = global.fetch;
let requests: Request[] = [];
let mockServer: (r: Request) => Answer | Promise<Answer> = () => ({});

/** Abre la app de cero: la memoria se pierde, lo guardado en el móvil no. */
function openApp(): typeof Service {
  jest.resetModules();
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('@/services/songEditorService') as typeof Service;
}

const edit = (title: string, content = `[C]${title}`) => ({
  filename: `${title}.cho`,
  category: 'navidad',
  title,
  changes: { contentOld: 'antes', contentNew: content },
  fields: { content },
});

/** Los títulos de lo que espera en el móvil, en orden. */
const waiting = async (s: typeof Service) =>
  (await s.getOutbox()).map((i) => i.title);

const savesReceived = () =>
  requests
    .filter((r) => r.path === '/api/app/song/save')
    .map((r) => r.body?.filename);

beforeEach(() => {
  jest.useFakeTimers({
    now: new Date('2026-12-20T10:00:00Z'),
    doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'],
  });
  mockDisk.clear();
  mockPatchSongs.mockReset();
  mockRefresh.mockReset().mockResolvedValue({ status: 'fresh', nodes: [] });
  mockUrl = 'https://cantoral.test/';
  mockToken = 'pase';
  requests = [];
  mockServer = () => ({});
  global.fetch = (async (url: string, init: RequestInit) => {
    const r: Request = {
      path: url.replace('https://cantoral.test', ''),
      method: init.method ?? 'GET',
      auth: (init.headers as Record<string, string>).Authorization,
      body: typeof init.body === 'string' ? JSON.parse(init.body) : undefined,
    };
    requests.push(r);
    const a = await mockServer(r);
    if (a === 'sin-red') throw new TypeError('Network request failed');
    const status = a.status ?? 200;
    return {
      ok: status < 400,
      status,
      json: async () => {
        if (a.body === undefined) throw new SyntaxError('no es JSON');
        return a.body;
      },
    };
  }) as unknown as typeof fetch;
});

afterEach(() => {
  jest.clearAllTimers();
  jest.useRealTimers();
  global.fetch = realFetch;
});

describe('guardar con cobertura', () => {
  it('manda la canción entera al cantoral, con el pase de quien edita', async () => {
    const s = openApp();
    const res = await s.saveSongEdition(edit('noche', '[G]Noche de paz'));
    expect(res).toEqual({ where: 'sent', pushed: true });
    expect(requests).toHaveLength(1);
    expect(requests[0]).toMatchObject({
      path: '/api/app/song/save',
      method: 'POST',
      auth: 'Bearer pase',
      body: {
        filename: 'noche.cho',
        category: 'navidad',
        contentOld: 'antes',
        contentNew: '[G]Noche de paz',
        // Sin esto el cantoral la rechaza: su «antes» no coincide al carácter.
        force: true,
      },
    });
    expect(await waiting(s)).toEqual([]);
  });

  it('dice si el cantoral la guardó pero no pudo subirla', async () => {
    mockServer = () => ({ body: { pushed: false } });
    const s = openApp();
    expect(await s.saveSongEdition(edit('noche'))).toEqual({
      where: 'sent',
      pushed: false,
    });
  });

  it('se ve ya en este aparato, en la canción que se ha tocado y solo en esa', async () => {
    const s = openApp();
    await s.saveSongEdition(edit('noche', '[G]Nueva'));
    const patch = mockPatchSongs.mock.calls[0][0] as (d: unknown) => unknown;
    const songs = [
      { filename: 'paz.cho', content: '[C]Paz' },
      { filename: 'noche.cho', content: '[C]Vieja' },
    ];
    expect(patch({ navidad: { categoryTitle: 'N', songs } })).toEqual({
      navidad: {
        categoryTitle: 'N',
        songs: [
          { filename: 'paz.cho', content: '[C]Paz' },
          { filename: 'noche.cho', content: '[G]Nueva' },
        ],
      },
    });
  });

  it('una canción nueva va a crearse, no a editar otra', async () => {
    const s = openApp();
    await s.createSong({
      category: 'navidad',
      title: 'Belén',
      content: '[C]Belén',
    });
    expect(requests.map((r) => r.path)).toEqual(['/api/app/song/new']);
    expect(requests[0].body).toMatchObject({
      category: 'navidad',
      content: '[C]Belén',
    });
  });
});

describe('lo que el cantoral rechaza', () => {
  it('se dice con sus palabras, y ni se queda en cola ni se pinta como hecho', async () => {
    mockServer = () => ({ status: 403, body: { error: 'No eres admin' } });
    const s = openApp();
    await expect(s.saveSongEdition(edit('noche'))).rejects.toThrow(
      'No eres admin',
    );
    expect(await waiting(s)).toEqual([]);
    expect(mockPatchSongs).not.toHaveBeenCalled();
  });

  it('sin sesión no sale nada del móvil', async () => {
    mockToken = null;
    const s = openApp();
    await expect(s.saveSongEdition(edit('noche'))).rejects.toMatchObject({
      status: 401,
    });
    expect(requests).toEqual([]);
  });
});

describe('sin cobertura', () => {
  it.each<[string, () => void]>([
    ['sin red', () => (mockServer = () => 'sin-red')],
    [
      'el cantoral se ha caído (502)',
      () => (mockServer = () => ({ status: 502 })),
    ],
    ['sin dirección del cantoral', () => (mockUrl = null)],
    ['con una dirección que no lo es', () => (mockUrl = 'javascript:alert(1)')],
  ])('%s: el cambio queda en el móvil y se ve ya', async (_n, prepare) => {
    prepare();
    const s = openApp();
    const res = await s.saveSongEdition(edit('noche'));
    expect(res).toEqual({ where: 'queued', pushed: false });
    expect(await waiting(s)).toEqual(['noche']);
    expect(mockPatchSongs).toHaveBeenCalledTimes(1);
  });

  it('un cantoral que no contesta no deja a nadie esperando para siempre', async () => {
    global.fetch = ((_u: string, init: RequestInit) =>
      new Promise((_ok, fail) => {
        init.signal?.addEventListener('abort', () => fail(new Error('abort')));
      })) as unknown as typeof fetch;
    const s = openApp();
    const saving = s.saveSongEdition(edit('noche'));
    await jest.advanceTimersByTimeAsync(60_000);
    expect(await saving).toEqual({ where: 'queued', pushed: false });
    expect(await waiting(s)).toEqual(['noche']);
  });

  it('cerrar la app no lo pierde: al volver la red sale tal cual, una sola vez', async () => {
    mockServer = () => 'sin-red';
    await openApp().saveSongEdition(edit('noche', '[G]La buena'));
    requests = [];

    mockServer = () => ({ body: {} });
    const s = openApp();
    expect(await waiting(s)).toEqual(['noche']);
    expect(await s.flushOutbox()).toBe(0);
    expect(requests).toHaveLength(1);
    expect(requests[0]).toMatchObject({
      path: '/api/app/song/save',
      body: { filename: 'noche.cho', contentNew: '[G]La buena', force: true },
    });

    // Y no se vuelve a mandar al abrir otra vez.
    const again = openApp();
    expect(await again.flushOutbox()).toBe(0);
    expect(requests).toHaveLength(1);
  });

  it('salen en el orden en que se hicieron, cada una por su camino', async () => {
    mockServer = () => 'sin-red';
    const s = openApp();
    await s.saveSongEdition(edit('uno'));
    await s.createSong({ category: 'navidad', title: 'dos', content: '[C]' });
    await s.saveSongEdition(edit('tres'));
    expect(await waiting(s)).toEqual(['uno', 'dos', 'tres']);
    requests = [];
    mockServer = () => ({ body: {} });
    await s.flushOutbox();
    expect(requests.map((r) => r.path)).toEqual([
      '/api/app/song/save',
      '/api/app/song/new',
      '/api/app/song/save',
    ]);
    expect(savesReceived()).toEqual(['uno.cho', 'tres.cho']);
  });

  it('si la red vuelve a caer a medias, solo queda lo que no llegó', async () => {
    mockServer = () => 'sin-red';
    const s = openApp();
    for (const t of ['uno', 'dos', 'tres']) await s.saveSongEdition(edit(t));
    mockServer = (r) => (r.body?.filename === 'uno.cho' ? {} : 'sin-red');
    expect(await s.flushOutbox()).toBe(2);
    expect(await waiting(s)).toEqual(['dos', 'tres']);
    // También en el disco, por si se cierra ahora.
    expect(await waiting(openApp())).toEqual(['dos', 'tres']);
  });

  it('un cambio nuevo no adelanta a los que esperan', async () => {
    mockServer = () => 'sin-red';
    const s = openApp();
    await s.saveSongEdition(edit('noche', 'v1'));
    requests = [];
    mockServer = () => ({ body: {} });
    await s.saveSongEdition(edit('noche', 'v2'));
    expect(requests.map((r) => r.body?.contentNew)).toEqual(['v1', 'v2']);
  });

  it('ni aunque la red vuelva justo después de fallar el que esperaba', async () => {
    mockServer = () => 'sin-red';
    const s = openApp();
    await s.saveSongEdition(edit('noche', 'v1'));
    mockServer = (r) =>
      r.body?.contentNew === 'v1' ? 'sin-red' : { body: {} };
    const res = await s.saveSongEdition(edit('noche', 'v2'));
    expect(res.where).toBe('queued');
    requests = [];
    mockServer = () => ({ body: {} });
    await s.flushOutbox();
    expect(requests.map((r) => r.body?.contentNew)).toEqual(['v1', 'v2']);
  });

  it('uno que el cantoral no quiere no atasca a los de detrás', async () => {
    mockServer = () => 'sin-red';
    const s = openApp();
    await s.saveSongEdition(edit('mala'));
    await s.saveSongEdition(edit('buena'));
    requests = [];
    mockServer = (r) =>
      r.body?.filename === 'mala.cho' ? { status: 400 } : { body: {} };
    expect(await s.flushOutbox()).toBe(0);
    expect(savesReceived()).toEqual(['mala.cho', 'buena.cho']);
  });

  it('dos envíos a la vez (abrir la app y tocar «Enviar») no lo mandan doble', async () => {
    mockServer = () => 'sin-red';
    const s = openApp();
    await s.saveSongEdition(edit('noche'));
    requests = [];
    mockServer = () => ({ body: {} });
    await Promise.all([s.flushOutbox(), s.flushOutbox()]);
    expect(requests).toHaveLength(1);
  });

  it('el aviso de «cambios sin enviar» se entera cuando entra y cuando sale', async () => {
    mockServer = () => 'sin-red';
    const s = openApp();
    const seen: number[] = [];
    const stop = s.subscribeOutbox(
      () => void s.getOutbox().then((i) => seen.push(i.length)),
    );
    await s.saveSongEdition(edit('noche'));
    mockServer = () => ({ body: {} });
    await s.flushOutbox();
    expect(seen).toEqual([1, 0]);
    stop();
    mockServer = () => 'sin-red';
    await s.saveSongEdition(edit('otra'));
    expect(seen).toEqual([1, 0]);
  });

  it('una cola ilegible en el disco no impide guardar', async () => {
    mockDisk.set('@song_editor_outbox', '{roto');
    mockServer = () => 'sin-red';
    const s = openApp();
    await s.saveSongEdition(edit('noche'));
    expect(await waiting(s)).toEqual(['noche']);
  });
});

describe('arreglos y partituras desde la hoja', () => {
  const change = (after: string) => ({
    filename: 'noche.cho',
    category: 'navidad',
    title: 'Noche',
    before: 'antes',
    after,
  });

  it('van de uno en uno: el segundo espera a que el primero esté guardado', async () => {
    let release = () => {};
    const first = new Promise<void>((r) => (release = r));
    mockServer = async (r) => {
      if (r.body?.contentNew === 'v1') await first;
      return { body: {} };
    };
    const s = openApp();
    const a = s.saveSongContent(change('v1'));
    const b = s.saveSongContent(change('v2'));
    await jest.advanceTimersByTimeAsync(100);
    expect(requests.map((r) => r.body?.contentNew)).toEqual(['v1']);
    release();
    await Promise.all([a, b]);
    expect(requests.map((r) => r.body?.contentNew)).toEqual(['v1', 'v2']);
  });

  it('si uno se rechaza, el siguiente se guarda igual', async () => {
    mockServer = (r) =>
      r.body?.contentNew === 'v1' ? { status: 409 } : { body: {} };
    const s = openApp();
    const a = s.saveSongContent(change('v1'));
    const b = s.saveSongContent(change('v2'));
    await expect(a).rejects.toThrow('Error 409');
    expect((await b).where).toBe('sent');
  });
});

describe('esperar a que el cantoral publique', () => {
  it('tras guardar mira hasta que llega la canción nueva, y entonces para', async () => {
    const s = openApp();
    await s.saveSongEdition(edit('noche'));
    expect(mockRefresh).not.toHaveBeenCalled();
    await jest.advanceTimersByTimeAsync(61_000);
    const before = mockRefresh.mock.calls.length;
    expect(before).toBeGreaterThan(1);
    // Que cambien otras cosas no es la publicación de la canción.
    mockRefresh.mockResolvedValue({ status: 'updated', nodes: ['lecturas'] });
    await jest.advanceTimersByTimeAsync(21_000);
    mockRefresh.mockResolvedValue({ status: 'updated', nodes: ['songs'] });
    await jest.advanceTimersByTimeAsync(21_000);
    const done = mockRefresh.mock.calls.length;
    expect(done).toBe(before + 2);
    await jest.advanceTimersByTimeAsync(120_000);
    expect(mockRefresh).toHaveBeenCalledTimes(done);
  });

  it('si no publica, se cansa: no pregunta a la red toda la tarde', async () => {
    const s = openApp();
    await s.saveSongEdition(edit('noche'));
    await jest.advanceTimersByTimeAsync(15 * 60_000);
    const calls = mockRefresh.mock.calls.length;
    await jest.advanceTimersByTimeAsync(60 * 60_000);
    expect(mockRefresh).toHaveBeenCalledTimes(calls);
  });

  it('lo que se queda en el móvil no espera publicación: taparía el cambio', async () => {
    mockServer = () => 'sin-red';
    const s = openApp();
    await s.saveSongEdition(edit('noche'));
    await jest.advanceTimersByTimeAsync(120_000);
    expect(mockRefresh).not.toHaveBeenCalled();
  });
});

describe('leer una canción de una foto o de un enlace', () => {
  const fromUrl = async (states: Answer[]) => {
    mockServer = (r) =>
      r.path === '/api/app/song/fetch-url'
        ? { body: { job: 'j1' } }
        : (states.shift() ?? 'sin-red');
    const s = openApp();
    const p = s.fetchSongFromUrl('https://web.test/cancion').then(
      (song) => song,
      (e: Error) => e.message,
    );
    await jest.advanceTimersByTimeAsync(60_000);
    return p;
  };
  const done = { body: { status: 'done', result: { title: 'T', cho: '[C]' } } };

  it('un corte de red suelto no echa a perder un minuto de lectura', async () => {
    const wait = { body: { status: 'running' } };
    expect(
      await fromUrl([wait, 'sin-red', { status: 503 }, wait, done]),
    ).toEqual({ title: 'T', cho: '[C]', category: undefined });
  });

  it('si la red se ha ido de verdad, lo dice', async () => {
    expect(await fromUrl([])).toBe('El cantoral no contesta');
  });

  it('y si la IA no ha podido, el motivo', async () => {
    expect(
      await fromUrl([
        { body: { status: 'error', error: 'No es una canción' } },
      ]),
    ).toBe('No es una canción');
  });

  it('distingue un enlace pegado de una letra que lleva un enlace', () => {
    const s = openApp();
    expect(s.isSongUrl('  https://doceacordes.es/cancion/3 ')).toBe(true);
    expect(s.isSongUrl('[C]Hola\nhttps://a.es')).toBe(false);
  });
});
