/**
 * Lo que la revisión del 23/12/2026 encontró que todavía podía perder o pisar
 * una lista compartida: casi siempre, porque alguien toca algo **mientras**
 * algo sube (`15-flujos-playlists-y-directo.md` §3). La nube es de mentira,
 * pero responde como la de verdad y se puede parar a medias.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import {
  cloudState,
  isSong,
  RepertoriosStore,
  undoItems,
  type Repertorio,
} from '@/services/repertorios';
import { ListSync } from '@/services/repertorios/sync';
import { memoryFiles } from '@/services/catalog/filesTypes';
import { uploadCloudPlaylist } from '@/services/cloudPlaylistService';
import { publishEventPack } from '@/services/eventPacks';
import { cloudStatus } from '@/utils/listStatus';

type Cloud = Record<string, { items: Repertorio['items'] } & object>;
const mockCloud: Cloud = {};
const mockGate: { up?: Promise<void>; down?: Promise<void>; at: number } = {
  at: 1000,
};
let mockCodes = 4320;

jest.mock('@/services/cloudPlaylistService', () => ({
  allocateFreeCode: jest.fn(async () => String(++mockCodes)),
  fetchCloudPlaylist: jest.fn(async (code: string) => {
    await mockGate.down;
    return mockCloud[code] ?? null;
  }),
  uploadCloudPlaylist: jest.fn(async (code: string, songs, opts) => {
    await mockGate.up;
    const saved = { v: 3, songs, ...opts, updatedAt: ++mockGate.at };
    mockCloud[code] = JSON.parse(JSON.stringify(saved));
    return saved;
  }),
  changeCloudPlaylistCode: jest.fn(),
  deleteCloudPlaylist: jest.fn(async (code: string) => {
    delete mockCloud[code];
  }),
}));
jest.mock('@/services/choirDirectoryService', () => ({
  fetchChoir: jest.fn(),
  choirLatestPlaylist: jest.fn(),
  upsertChoirPlaylist: jest.fn(async () => undefined),
  removeChoirPlaylist: jest.fn(async () => undefined),
}));
jest.mock('@/services/eventPacks', () => ({ publishEventPack: jest.fn() }));

const who = { deviceId: 'yo' };
const coro = { id: 'castellon', name: 'Castellón' };
const songs = (text: string): Repertorio['items'] =>
  text
    .split(' ')
    .filter(Boolean)
    .map((f) => ({ category: 'n', filename: f, title: f.toUpperCase() }));
const list = (id: string, text: string): Repertorio => ({
  id,
  name: 'Misa',
  updatedAt: 1,
  items: songs(text),
});
const text = (items: Repertorio['items'] = []) =>
  items.map((i) => (isSong(i) ? i.filename : '~')).join(' ');
const here = (id = 'r1') => text(store.get(id)!.items);
const there = (code = '4321') => text(mockCloud[code]?.items);
const set = (what: string, id = 'r1') =>
  store.update(id, (r) => ({ ...r, items: songs(what) }));
/** Para `up` o `down` hasta que se llame a lo que devuelve. */
const hold = (which: 'up' | 'down') => {
  let go!: () => void;
  mockGate[which] = new Promise<void>((r) => (go = r));
  return () => {
    mockGate[which] = undefined;
    go();
  };
};
const tick = async () => {
  for (let i = 0; i < 30; i++) await Promise.resolve();
};

let store: RepertoriosStore;
let sync: ListSync;
beforeEach(async () => {
  jest.clearAllMocks();
  Object.keys(mockCloud).forEach((k) => delete mockCloud[k]);
  mockGate.up = mockGate.down = undefined;
  mockCodes = 4320;
  store = new RepertoriosStore({ files: memoryFiles(), now: () => 100 });
  await store.init();
  sync = new ListSync(store);
  store.create(list('r1', 'a b c'));
});

describe('mientras sube', () => {
  it('vaciarla la suelta de verdad: lo siguiente no pisa la del coro', async () => {
    await sync.upload('r1', who, { choir: coro });
    set('a b');
    const go = hold('up');
    const going = sync.upload('r1', who);
    await tick();
    sync.release('r1', { cloud: true }, (r) => ({ ...r, items: [] }));
    go();
    await going;
    expect(store.get('r1')!.link).toBeNull();
    set('z');
    expect(cloudState(store.get('r1')!)).toBe('local');
    expect(there()).toBe('a b');
  });

  it('vaciarla en la primera subida tampoco la engancha', async () => {
    const go = hold('up');
    const going = sync.upload('r1', who, { choir: coro });
    await tick();
    sync.release('r1', { cloud: true }, (r) => ({ ...r, items: [] }));
    go();
    await going;
    expect(store.get('r1')!.link).toBeNull();
  });

  it('quitarla del coro espera, y no vuelve a aparecer', async () => {
    await sync.upload('r1', who, { choir: coro });
    set('a b');
    const go = hold('up');
    const going = sync.upload('r1', who);
    await tick();
    const gone = sync.takeDown('r1');
    await tick();
    go();
    await Promise.all([going, gone]);
    expect(mockCloud['4321']).toBeUndefined();
    expect(store.get('r1')!.link).toBeNull();
    expect(here()).toBe('a b');
  });

  it('lo que se pide a mano espera su turno; lo automático no se amontona', async () => {
    const go = hold('up');
    const first = sync.upload('r1', who, { choir: coro });
    await tick();
    const auto = [1, 2, 3].map(() => sync.upload('r1', who, { auto: true }));
    const mine = sync.pull('r1', who, { force: true });
    go();
    expect(await first).toBe('ok');
    // Al llegarle el turno ya estaba al día: no se sube otra vez.
    expect(await Promise.all(auto)).toEqual(['skipped', 'skipped', 'skipped']);
    expect(await mine).toBe('ok');
  });
});

it('lo que se cambia mientras se mira la nube no se pisa con la suya', async () => {
  await sync.upload('r1', who, { choir: coro });
  mockCloud['4321'] = {
    ...mockCloud['4321'],
    items: songs('a b c nueva'),
    updatedAt: 5000,
    ownerDeviceId: 'otro',
  } as Cloud[string];
  const go = hold('down');
  const looking = sync.pull('r1', who);
  await tick();
  set('a c mia');
  go();
  expect(await looking).toBe('conflict');
  expect(here()).toBe('a c mia');
});

/** La lista llega, pero no la respuesta (o no llega a la del coro). */
const cutHalfway = () => {
  const mock = uploadCloudPlaylist as jest.Mock;
  const real = mock.getMockImplementation()!;
  mock.mockImplementationOnce(async (...args) => {
    await real(...args);
    throw new Error('timeout');
  });
};

it('si se corta a medio subir, no se le echa la culpa a nadie', async () => {
  await sync.upload('r1', who, { choir: coro });
  set('a b');
  cutHalfway();
  expect(await sync.upload('r1', who)).toBe('offline');
  expect(await sync.upload('r1', who)).toBe('ok');
  expect(cloudState(store.get('r1')!)).toBe('synced');
});

it('«Cambiarla por esta» suelta la que estaba antes en ese código', async () => {
  await sync.upload('r1', who, { choir: coro });
  store.create(list('nueva', 'x y'));
  const into = { choir: coro, into: '4321', force: true };

  // Si no sale, aquí no se ha tocado nada.
  cutHalfway();
  expect(await sync.upload('nueva', who, into)).toBe('offline');
  expect(store.get('nueva')!.link ?? null).toBeNull();
  expect(store.get('r1')!.link?.code).toBe('4321');

  expect(await sync.upload('nueva', who, into)).toBe('ok');
  expect(there()).toBe('x y');
  expect(store.get('nueva')!.link?.code).toBe('4321');
  expect(store.get('r1')!.link).toBeNull();
  // Abrir la de la semana pasada ya no le trae la nueva encima.
  expect(await sync.pull('r1', who)).toBe('skipped');
  expect(here()).toBe('a b c');
});

it('una subida con una versión de antes y cambiada dice lo que le falta', () => {
  store.update('r1', (r) => ({
    ...r,
    link: {
      code: '4321',
      choirId: coro.id,
      choirName: coro.name,
      signature: 'de antes',
      syncedAt: 1,
      owned: true,
    },
  }));
  const rep = store.get('r1')!;
  expect(cloudState(rep)).toBe('manual');
  expect(cloudStatus(rep).text).toBe('En Castellón, con cambios sin subir');
});

describe('publicada en un evento', () => {
  const target = { eventId: 'e', eventTitle: 'Villancicos', year: 2026 };
  const pack = { title: 'Misa', items: [{ category: 'n', filename: 'a' }] };

  it('vaciarla mientras se publica no la vuelve a enganchar', async () => {
    let confirm!: () => void;
    (publishEventPack as jest.Mock).mockImplementation(
      (_c, _id, _p, onSaved) =>
        new Promise((r) => {
          confirm = () => {
            onSaved();
            r('saved');
          };
        }),
    );
    const going = sync.publish('r1', pack, { choirId: 'co' }, target);
    await tick();
    expect(sync.unconfirmed('r1')).toBeTruthy();
    sync.release('r1', { event: true }, (r) => ({ ...r, items: [] }));
    confirm();
    await going;
    expect(store.get('r1')!.published).toBeNull();
    expect(sync.unconfirmed('r1')).toBeUndefined();
  });

  it('la confirmación de antes no vale para el evento de ahora', async () => {
    const saved: (() => void)[] = [];
    (publishEventPack as jest.Mock).mockImplementation(
      async (_c, _id, _p, onSaved) => {
        saved.push(onSaved);
        return 'queued';
      },
    );
    await sync.publish('r1', pack, { choirId: 'co' }, target);
    sync.release('r1', { event: true });
    await sync.publish(
      'r1',
      pack,
      { choirId: 'co' },
      { ...target, year: 2027 },
    );
    saved[0]();
    expect(store.get('r1')!.published).toMatchObject({ year: 2027, rev: '' });
    saved[1]();
    expect(store.get('r1')!.published!.rev).not.toBe('');
  });
});

describe('deshacer quita solo ese cambio', () => {
  const undo = (before: string, after: string, now: string) =>
    text(undoItems(songs(before), songs(after), songs(now)));
  it('vuelve a como estaba', () => {
    expect(undo('b a c', 'a b c', 'a b c')).toBe('b a c');
    expect(undo('a b c', 'a c', 'a c')).toBe('a b c');
    expect(undo('a b c', '', '')).toBe('a b c');
  });
  it('sin llevarse lo que se ha añadido o quitado entretanto', () => {
    expect(undo('b a c', 'a b c', 'a b c nueva')).toBe('b a c nueva');
    expect(undo('a b c', 'a c', 'a')).toBe('a b');
  });
  it('también con una canción que sale dos veces', () => {
    expect(undo('a b a', 'b a', 'b a')).toBe('a b a');
  });
});

it('nadie suelta una lista a mano: siempre con `listSync.release`', () => {
  // A mano, lo que esté subiendo la vuelve a enganchar al acabar.
  const code = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((f) =>
      f.isDirectory()
        ? code(join(dir, f.name))
        : /\.tsx?$/.test(f.name)
          ? [join(dir, f.name)]
          : [],
    );
  const root = join(__dirname, '..');
  const bad = ['app', 'components', 'hooks', 'screens', 'services', 'utils']
    .flatMap((d) => code(join(root, d)))
    .filter((f) => /\b(link|published): null\b/.test(readFileSync(f, 'utf8')))
    .map((f) => relative(root, f));
  expect(bad).toEqual(['services/repertorios/sync.ts']);
});
