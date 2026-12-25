/**
 * La misma playlist en DOS móviles, de punta a punta: el almacén y la
 * sincronización de verdad sobre una base de datos de mentira (`rtdbFake`).
 *
 * Si esto se rompe: lo que ensayó una persona desaparece porque otra subió
 * la suya, la lista llega al coro sin pausas, notas o tonos, o quitar la tuya
 * se lleva por delante la de otro.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  cloudState,
  isSong,
  RepertoriosStore,
  type Repertorio,
  type RepertorioItem,
} from '@/services/repertorios';
import { ListSync } from '@/services/repertorios/sync';
import { memoryFiles } from '@/services/catalog/filesTypes';
import { FakeRtdb } from './helpers/rtdbFake';

jest.mock('@/services/catalog/files', () => {
  const { memoryFiles: mem } = jest.requireActual(
    '@/services/catalog/filesTypes',
  );
  return { makeFiles: () => mem(), catalogFiles: mem() };
});
jest.mock('@/utils/logger', () => ({
  logger: {
    debug: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  },
}));

const CORO = { id: 'coro-prueba', name: 'Coro de prueba' };
const T0 = 1_800_000_000_000;

const ITEMS: RepertorioItem[] = [
  { category: 'entrada', filename: 'a.cho', title: 'A', transpose: 2 },
  { type: 'break', title: 'Lectura', minutes: 3 },
  {
    category: 'paz',
    filename: 'b.cho',
    title: 'B',
    capo: 3,
    transpose: -1,
    key: 'Am',
    notes: 'solo voces',
    duration: '2:30',
    parts: { teclado: { transpose: 4, capo: 0 } },
  },
];

let db: FakeRtdb;
/** Pasa un rato: cada subida lleva su hora. */
const luego = () => jest.setSystemTime(Date.now() + 60_000);

async function movil(deviceId: string) {
  const store = new RepertoriosStore({ files: memoryFiles() });
  await store.init();
  const sync = new ListSync(store);
  const who = { deviceId, name: deviceId };
  return {
    store,
    sync,
    who,
    crea: (id: string, over: Partial<Repertorio> = {}) =>
      store.create({ id, name: id, items: ITEMS, updatedAt: 1, ...over }),
    /** Los archivos de una lista, en orden; `~` es una pausa. */
    ve: (id: string) =>
      store
        .get(id)
        ?.items.map((i) => (isSong(i) ? i.filename : '~'))
        .join(' '),
    pon: (id: string, filename: string) =>
      store.update(id, (r) => ({
        ...r,
        items: [...r.items, { category: 'x', filename, title: filename }],
      })),
  };
}
type Movil = Awaited<ReturnType<typeof movil>>;

const enNube = (code: string) =>
  db.value(`playlistShares/${code}`) as {
    name: string;
    songs: { filename: string }[];
  } | null;
const cancionesEnNube = (code: string) =>
  enNube(code)?.songs.map((s) => s.filename);
const indice = () =>
  Object.keys((db.value(`choirs/${CORO.id}/playlists`) ?? {}) as object);

let ana: Movil;
let luis: Movil;
beforeEach(async () => {
  jest.useFakeTimers();
  jest.setSystemTime(T0);
  await AsyncStorage.clear();
  db = new FakeRtdb();
  db.install();
  db.put(`choirs/${CORO.id}`, { name: CORO.name, createdAt: 1 });
  ana = await movil('ana');
  luis = await movil('luis');
});
afterEach(() => {
  jest.useRealTimers();
});

/** Ana sube «misa» al coro y Luis se la trae. */
async function compartida() {
  ana.crea('misa', { date: '2027-01-10', event: 'Domingo' });
  expect(await ana.sync.upload('misa', ana.who, { choir: CORO })).toBe('ok');
  const code = ana.store.get('misa')!.link!.code;
  luego();
  const suya = await luis.sync.importCode(code, luis.who, { choir: CORO });
  return { code, id: suya.id };
}

describe('de un móvil a otro, por el coro', () => {
  it('llega entera: orden, pausas, tonos, cejilla, notas y lo del teclado', async () => {
    const { id } = await compartida();
    const suya = luis.store.get(id)!;
    expect(suya.items).toEqual(ITEMS);
    expect(suya).toMatchObject({
      name: 'misa',
      date: '2027-01-10',
      event: 'Domingo',
      link: { owned: false, choirId: CORO.id, choirName: CORO.name },
    });
    // Recién traída no hay nada que subir ni que preguntar.
    expect(cloudState(suya)).toBe('synced');
  });

  it('va y vuelve: lo que sube Luis le entra a Ana sin perder nada', async () => {
    const { id } = await compartida();
    luis.pon(id, 'c.cho');
    expect(await luis.sync.upload(id, luis.who)).toBe('ok');
    expect(await ana.sync.pull('misa', ana.who)).toBe('ok');
    expect(ana.store.get('misa')!.items).toEqual([
      ...ITEMS,
      { category: 'x', filename: 'c.cho', title: 'c.cho' },
    ]);
    expect(cloudState(ana.store.get('misa')!)).toBe('synced');
  });

  it('lo que cambia quien solo se la trajo no sube solo al coro', async () => {
    const { code, id } = await compartida();
    luis.pon(id, 'mia.cho');
    expect(await luis.sync.upload(id, luis.who, { auto: true })).toBe(
      'skipped',
    );
    expect(cancionesEnNube(code)).toEqual(['a.cho', 'b.cho']);
  });

  it('la que sube MCM App (solo canciones, sin pausas) también entra', async () => {
    db.put('playlistShares/1234', {
      v: 2,
      name: 'De la otra app',
      updatedAt: 5,
      createdAt: 5,
      songs: [
        { filename: 'z.cho', order: 1, transpose: 0, categoryHint: 'paz' },
        { filename: 'y.cho', order: 0, transpose: 3, capoOverride: 2 },
      ],
    });
    const rep = await luis.sync.importCode('1234', luis.who);
    expect(rep.name).toBe('De la otra app');
    expect(rep.items).toEqual([
      { category: '', filename: 'y.cho', transpose: 3, capo: 2 },
      { category: 'paz', filename: 'z.cho' },
    ]);
  });
});

describe('los dos la cambian a la vez', () => {
  /** Luis sube lo suyo y Ana, sin saberlo, también ha tocado la suya. */
  async function choque() {
    const { code, id } = await compartida();
    luis.pon(id, 'luis.cho');
    await luis.sync.upload(id, luis.who);
    luego();
    ana.pon('misa', 'ana.cho');
    return { code, id };
  }

  it('la subida automática de Ana no pisa lo de Luis, ni pierde lo suyo', async () => {
    const { code } = await choque();
    expect(await ana.sync.upload('misa', ana.who, { auto: true })).toBe(
      'conflict',
    );
    expect(cancionesEnNube(code)).toEqual(['a.cho', 'b.cho', 'luis.cho']);
    expect(ana.ve('misa')).toBe('a.cho ~ b.cho ana.cho');
    expect(ana.sync.getStatus().get('misa')?.cloud).toBe('conflict');
  });

  it('traer la del coro tampoco se lleva lo que Ana no ha subido', async () => {
    await choque();
    expect(await ana.sync.pull('misa', ana.who)).toBe('conflict');
    expect(ana.ve('misa')).toBe('a.cho ~ b.cho ana.cho');
  });

  it('si Ana elige la suya, sube, y a Luis se le pregunta antes de pisarla', async () => {
    const { code, id } = await choque();
    expect(await ana.sync.upload('misa', ana.who, { force: true })).toBe('ok');
    expect(cancionesEnNube(code)).toEqual(['a.cho', 'b.cho', 'ana.cho']);
    expect(ana.sync.getStatus().get('misa')?.cloud).toBeUndefined();
    luis.pon(id, 'otra.cho');
    expect(await luis.sync.upload(id, luis.who, { auto: true })).toBe(
      'conflict',
    );
    expect(cancionesEnNube(code)).toContain('ana.cho');
  });

  it('si Ana elige la del coro, queda al día y sus cambios vuelven a subir', async () => {
    const { code } = await choque();
    expect(await ana.sync.pull('misa', ana.who, { force: true })).toBe('ok');
    expect(ana.ve('misa')).toBe('a.cho ~ b.cho luis.cho');
    ana.pon('misa', 'nueva.cho');
    expect(await ana.sync.upload('misa', ana.who, { auto: true })).toBe('ok');
    expect(cancionesEnNube(code)).toEqual([
      'a.cho',
      'b.cho',
      'luis.cho',
      'nueva.cho',
    ]);
  });

  it('volver a traer el código con cambios propios entra aparte', async () => {
    const { code, id } = await compartida();
    luis.pon(id, 'mia.cho');
    const otra = await luis.sync.importCode(code, luis.who);
    expect(otra.id).not.toBe(id);
    expect(luis.ve(id)).toBe('a.cho ~ b.cho mia.cho');
    expect(luis.ve(otra.id)).toBe('a.cho ~ b.cho');
  });
});

describe('quitar y borrar', () => {
  it('quitarla del coro no toca las demás del coro ni la copia de Luis', async () => {
    const { code, id } = await compartida();
    ana.crea('otra');
    await ana.sync.upload('otra', ana.who, { choir: CORO });
    const quieta = ana.store.get('otra')!.link!.code;
    await ana.sync.takeDown('misa');
    expect(enNube(code)).toBeNull();
    expect(indice()).toEqual([quieta]);
    expect(cancionesEnNube(quieta)).toEqual(['a.cho', 'b.cho']);
    // Y a cada uno le queda la suya.
    expect(ana.ve('misa')).toBe('a.cho ~ b.cho');
    expect(await luis.sync.pull(id, luis.who)).toBe('skipped');
    expect(luis.ve(id)).toBe('a.cho ~ b.cho');
  });

  it('una quitada del coro no vuelve a subir sola al retocarla', async () => {
    const { code } = await compartida();
    await ana.sync.takeDown('misa');
    ana.pon('misa', 'c.cho');
    expect(await ana.sync.upload('misa', ana.who, { auto: true })).toBe(
      'skipped',
    );
    expect(enNube(code)).toBeNull();
    expect(indice()).toEqual([]);
  });

  it('borrarla de un móvil no la borra del coro ni de otro móvil', async () => {
    const { code, id } = await compartida();
    ana.store.remove('misa');
    expect(enNube(code)).not.toBeNull();
    expect(await luis.sync.pull(id, luis.who)).toBe('skipped');
    expect(luis.ve(id)).toBe('a.cho ~ b.cho');
  });

  it('borrarla mientras se está subiendo no la hace volver', async () => {
    ana.crea('misa');
    const subiendo = ana.sync.upload('misa', ana.who, { choir: CORO });
    ana.store.remove('misa');
    await subiendo;
    expect(ana.store.get('misa')).toBeUndefined();
  });

  it('borrarla mientras se trae la del coro tampoco', async () => {
    const { id } = await compartida();
    ana.pon('misa', 'c.cho');
    await ana.sync.upload('misa', ana.who);
    const trayendo = luis.sync.pull(id, luis.who);
    luis.store.remove(id);
    expect(await trayendo).toBe('skipped');
    expect(luis.store.get(id)).toBeUndefined();
  });
});

describe('códigos', () => {
  it('cambiar a un código ocupado falla y no toca ninguna de las dos', async () => {
    const { code } = await compartida();
    db.put('playlistShares/7777', { name: 'De otro coro', songs: [] });
    await expect(ana.sync.changeCode('misa', '7777')).rejects.toThrow(
      'ya está en uso',
    );
    expect(enNube('7777')?.name).toBe('De otro coro');
    expect(cancionesEnNube(code)).toEqual(['a.cho', 'b.cho']);
    expect(ana.store.get('misa')!.link!.code).toBe(code);
    expect(indice()).toEqual([code]);
  });

  it('cambiar el código la mueve entera: ni dos copias ni enlaces muertos', async () => {
    const { code } = await compartida();
    await ana.sync.changeCode('misa', '7777');
    expect(enNube(code)).toBeNull();
    expect(indice()).toEqual(['7777']);
    const rep = await luis.sync.importCode('7777', luis.who);
    expect(rep.items).toEqual(ITEMS);
    // Y lo siguiente sube al nuevo, sin preguntar nada.
    ana.pon('misa', 'c.cho');
    expect(await ana.sync.upload('misa', ana.who, { auto: true })).toBe('ok');
    expect(cancionesEnNube('7777')).toContain('c.cho');
    expect(enNube(code)).toBeNull();
  });

  it('quien le cambia el código a la de otro puede seguir subiéndola', async () => {
    const { id } = await compartida();
    await luis.sync.changeCode(id, '7777');
    luego();
    luis.pon(id, 'c.cho');
    expect(await luis.sync.upload(id, luis.who)).toBe('ok');
    expect(cancionesEnNube('7777')).toContain('c.cho');
  });

  it.each([
    ['que no existe', null],
    ['sin canciones', { name: 'Vacía', updatedAt: 1 }],
    ['con basura dentro', 'esto no es una playlist'],
  ])('un código %s se dice y no toca lo que tenías', async (_, valor) => {
    luis.crea('mia');
    if (valor) db.put('playlistShares/5555', valor);
    const antes = luis.store.getState();
    await expect(luis.sync.importCode('5555', luis.who)).rejects.toThrow(
      /No existe ese código|está vacía/,
    );
    expect(luis.store.getState()).toBe(antes);
  });

  it('una caducada no se trae', async () => {
    const { code } = await compartida();
    jest.setSystemTime(T0 + 200 * 24 * 60 * 60_000);
    const nueva = await movil('nueva');
    await expect(nueva.sync.importCode(code, nueva.who)).rejects.toThrow(
      'No existe ese código',
    );
  });
});

describe('el enlace fijo del coro', () => {
  it('trae la última que se ha cambiado, aunque sea de las primeras', async () => {
    ana.crea('primera');
    await ana.sync.upload('primera', ana.who, { choir: CORO });
    luego();
    ana.crea('segunda');
    await ana.sync.upload('segunda', ana.who, { choir: CORO });
    expect((await luis.sync.importLatest(CORO.id, luis.who)).name).toBe(
      'segunda',
    );
    luego();
    ana.pon('primera', 'c.cho');
    await ana.sync.upload('primera', ana.who);
    expect((await luis.sync.importLatest(CORO.id, luis.who)).name).toBe(
      'primera',
    );
  });

  it('un coro sin playlists, o borrado, lo dice con palabras', async () => {
    await expect(luis.sync.importLatest(CORO.id, luis.who)).rejects.toThrow(
      '«Coro de prueba» aún no tiene playlists',
    );
    db.put(`choirs/${CORO.id}`, null);
    await expect(luis.sync.importLatest(CORO.id, luis.who)).rejects.toThrow(
      'ya no existe',
    );
  });
});

describe('sin conexión', () => {
  it('no se da por subida: al volver la red sube lo último', async () => {
    const { code } = await compartida();
    ana.pon('misa', 'uno.cho');
    db.offline = true;
    const primera = ana.sync.upload('misa', ana.who, { auto: true });
    await jest.advanceTimersByTimeAsync(13_000);
    expect(await primera).toBe('offline');
    expect(cloudState(ana.store.get('misa')!)).toBe('push');
    ana.pon('misa', 'dos.cho');
    db.offline = false;
    expect(await ana.sync.upload('misa', ana.who, { auto: true })).toBe('ok');
    expect(cancionesEnNube(code)).toEqual([
      'a.cho',
      'b.cho',
      'uno.cho',
      'dos.cho',
    ]);
    expect(ana.sync.getStatus().get('misa')?.cloud).toBeUndefined();
  });

  it('si la nube no deja escribir, es un fallo (y sigue pendiente)', async () => {
    await compartida();
    ana.pon('misa', 'uno.cho');
    db.failWrite = () => new Error('PERMISSION_DENIED');
    expect(await ana.sync.upload('misa', ana.who, { auto: true })).toBe(
      'error',
    );
    expect(cloudState(ana.store.get('misa')!)).toBe('push');
    expect(ana.ve('misa')).toBe('a.cho ~ b.cho uno.cho');
  });
});
