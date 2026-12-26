/**
 * Lo compartido sube solo (`15-flujos-playlists-y-directo.md` §3): la
 * playlist del coro y la que está puesta en un evento. Lo que no puede pasar:
 * pisar lo que ha cambiado otra persona, subir una lista vacía encima de la
 * del coro o dar por subido lo que se tocó mientras subía.
 */
import {
  changedByOthers,
  cloudState,
  eventSync,
  packRev,
  parsePacks,
  publishedMark,
  RepertoriosStore,
  shareRev,
  toEventPack,
  type Repertorio,
} from '@/services/repertorios';
import { ListSync } from '@/services/repertorios/sync';
import { memoryFiles } from '@/services/catalog/filesTypes';
import {
  fetchCloudPlaylist,
  deleteCloudPlaylist,
  uploadCloudPlaylist,
} from '@/services/cloudPlaylistService';
import {
  removeChoirPlaylist,
  upsertChoirPlaylist,
} from '@/services/choirDirectoryService';
import { publishEventPack } from '@/services/eventPacks';
import { logTime } from '@/utils/choirHistory';

jest.mock('@/services/cloudPlaylistService', () => ({
  allocateFreeCode: jest.fn(async () => '4321'),
  fetchCloudPlaylist: jest.fn(async () => null),
  uploadCloudPlaylist: jest.fn(async () => ({ updatedAt: 500 })),
  changeCloudPlaylistCode: jest.fn(async () => ({
    createdAt: 1,
    updatedAt: 900,
  })),
  deleteCloudPlaylist: jest.fn(async () => undefined),
}));
jest.mock('@/services/choirDirectoryService', () => ({
  fetchChoir: jest.fn(),
  choirLatestPlaylist: jest.fn(),
  upsertChoirPlaylist: jest.fn(async () => undefined),
  removeChoirPlaylist: jest.fn(async () => undefined),
}));
jest.mock('@/services/eventPacks', () => ({
  publishEventPack: jest.fn(),
}));

const fetchRemote = fetchCloudPlaylist as jest.Mock;
const upload = uploadCloudPlaylist as jest.Mock;
const publish = publishEventPack as jest.Mock;

const who = { deviceId: 'yo' };
const coro = { id: 'castellon', name: 'Castellón' };
const list = (over: Partial<Repertorio> = {}): Repertorio => ({
  id: 'r1',
  name: 'Misa del domingo',
  updatedAt: 1,
  items: [
    { category: 'entrada', filename: 'a.cho', title: 'A' },
    { type: 'break', title: 'Lectura' },
    { category: 'paz', filename: 'b.cho', title: 'B' },
  ],
  ...over,
});

let store: RepertoriosStore;
let sync: ListSync;
beforeEach(async () => {
  jest.clearAllMocks();
  fetchRemote.mockResolvedValue(null);
  upload.mockResolvedValue({ updatedAt: 500 });
  store = new RepertoriosStore({ files: memoryFiles(), now: () => 100 });
  await store.init();
  sync = new ListSync(store);
});

describe('la del coro', () => {
  it('se sube una vez a mano y desde entonces los cambios van solos', async () => {
    store.create(list());
    expect(cloudState(store.get('r1')!)).toBe('local');
    expect(await sync.upload('r1', who, { choir: coro })).toBe('ok');
    const rep = store.get('r1')!;
    expect(rep.link).toMatchObject({
      code: '4321',
      choirId: 'castellon',
      owned: true,
      remoteAt: 500,
    });
    expect(cloudState(rep)).toBe('synced');
    // Una sola llamada: la lista, su sitio en el coro y lo cantado.
    expect(upload).toHaveBeenCalledTimes(1);
    expect(upload.mock.calls[0][2]).toMatchObject({
      choirId: 'castellon',
      toChoir: true,
      loggedAt: rep.link!.loggedAt,
    });
    expect(upsertChoirPlaylist).not.toHaveBeenCalled();

    // Una pausa o el nombre también cuentan (antes, solo las canciones).
    store.update('r1', (r) => ({ ...r, name: 'Misa de Navidad' }));
    expect(cloudState(store.get('r1')!)).toBe('push');
  });

  it('lo tocado mientras subía sigue pendiente', async () => {
    store.create(list());
    upload.mockImplementationOnce(async () => {
      store.update('r1', (r) => ({ ...r, items: r.items.slice(0, 1) }));
      return { updatedAt: 500 };
    });
    await sync.upload('r1', who);
    expect(cloudState(store.get('r1')!)).toBe('push');
  });

  it('si la ha cambiado otra persona no se pisa: se pregunta', async () => {
    store.create(list());
    await sync.upload('r1', who, { choir: coro });
    store.update('r1', (r) => ({ ...r, items: r.items.slice(0, 1) }));
    upload.mockClear();
    fetchRemote.mockResolvedValue({ updatedAt: 900, ownerDeviceId: 'otro' });
    expect(await sync.upload('r1', who)).toBe('conflict');
    expect(upload).not.toHaveBeenCalled();
    expect(sync.getStatus().get('r1')?.cloud).toBe('conflict');
    // «Dejar la mía».
    expect(await sync.upload('r1', who, { force: true })).toBe('ok');
    expect(sync.getStatus().get('r1')?.cloud).toBeUndefined();
  });

  it('la de otra persona, sin cambios aquí, entra sola', async () => {
    store.create(list());
    await sync.upload('r1', who, { choir: coro });
    fetchRemote.mockResolvedValue({
      v: 3,
      updatedAt: 900,
      name: 'Misa del domingo',
      items: [{ category: 'paz', filename: 'b.cho', title: 'B' }],
      songs: [],
    });
    expect(await sync.pull('r1', who)).toBe('ok');
    const rep = store.get('r1')!;
    expect(rep.items).toHaveLength(1);
    expect(cloudState(rep)).toBe('synced');
    expect(await sync.pull('r1', who)).toBe('skipped');
  });

  it('vacía no sube nunca, y la de otro aparato hay que pedirla', async () => {
    store.create(list());
    await sync.upload('r1', who, { choir: coro });
    store.update('r1', (r) => ({ ...r, items: [] }));
    expect(cloudState(store.get('r1')!)).toBe('manual');
    expect(await sync.upload('r1', who)).toBe('skipped');
    const link = { ...store.get('r1')!.link!, owned: false };
    expect(cloudState(list({ link, name: 'Otra' }))).toBe('manual');
  });

  it('traer es siempre otra playlist; la que ya está aquí, esa misma', async () => {
    const remote = {
      code: '1111',
      name: 'La del coro',
      updatedAt: 7,
      ownerDeviceId: 'otro',
      songs: [{ filename: 'x.cho', transpose: 0, order: 0 }],
    };
    fetchRemote.mockResolvedValue(remote);
    store.create(list());
    const got = await sync.importCode('1111', who, { choir: coro });
    expect(got.id).not.toBe('r1');
    expect(store.get('r1')!.items).toHaveLength(3);
    expect(cloudState(got)).toBe('synced');
    // Otra vez el mismo código: sin duplicarla, y al día.
    fetchRemote.mockResolvedValue({ ...remote, name: 'Nueva', updatedAt: 8 });
    const again = await sync.importCode('1111', who);
    expect(again).toMatchObject({ id: got.id, name: 'Nueva' });
    // Si la has cambiado, lo tuyo no se toca: entra aparte.
    store.update(got.id, (r) => ({ ...r, name: 'Con lo mío' }));
    const apart = await sync.importCode('1111', who);
    expect(apart.id).not.toBe(got.id);
    expect(store.get(got.id)!.name).toBe('Con lo mío');
  });

  it('cambiar el código y quitarla de la nube no tocan la de aquí', async () => {
    store.create(list());
    await sync.upload('r1', who, { choir: coro });
    await sync.changeCode('r1', '9999');
    expect(store.get('r1')!.link?.code).toBe('9999');
    expect(cloudState(store.get('r1')!)).toBe('synced');
    expect(removeChoirPlaylist).toHaveBeenLastCalledWith('castellon', '4321');
    await sync.takeDown('r1');
    expect(removeChoirPlaylist).toHaveBeenLastCalledWith('castellon', '9999');
    expect(store.get('r1')!.link).toBeNull();
    expect(store.get('r1')!.items).toHaveLength(3);
  });

  describe('quitarla de la nube cuando el código ya es de otra', () => {
    const remote = { createdAt: 100, updatedAt: 900, choirId: 'castellon' };
    beforeEach(async () => {
      store.create(list());
      await sync.upload('r1', who, { choir: coro });
    });

    it('la que puso otro coro al caducar la mía se queda', async () => {
      fetchRemote.mockResolvedValue({
        ...remote,
        choirId: 'burgos',
        ownerDeviceId: 'otro',
      });
      await sync.takeDown('r1', who);
      expect(deleteCloudPlaylist).not.toHaveBeenCalled();
      // La del coro propio apuntaba a la de otros: esa sí sobra.
      expect(removeChoirPlaylist).toHaveBeenCalledWith('castellon', '4321');
      expect(store.get('r1')!.link).toBeNull();
    });

    it('una estrenada después de la mía en el mismo coro, también', async () => {
      fetchRemote.mockResolvedValue({
        ...remote,
        createdAt: 800,
        ownerDeviceId: 'otro',
      });
      await sync.takeDown('r1', who);
      expect(deleteCloudPlaylist).not.toHaveBeenCalled();
      expect(removeChoirPlaylist).not.toHaveBeenCalled();
      expect(store.get('r1')!.link).toBeNull();
    });

    it('la mía, aunque la haya retocado alguien del coro, se quita', async () => {
      fetchRemote.mockResolvedValue({ ...remote, ownerDeviceId: 'otro' });
      await sync.takeDown('r1', who);
      expect(deleteCloudPlaylist).toHaveBeenCalledWith('4321');
      expect(removeChoirPlaylist).toHaveBeenCalledWith('castellon', '4321');
    });
  });

  it('sin conexión se dice y no se pierde nada', async () => {
    store.create(list());
    upload.mockRejectedValueOnce(new Error('timeout'));
    expect(await sync.upload('r1', who)).toBe('offline');
    expect(store.get('r1')!.link).toBeUndefined();
    expect(sync.getStatus().get('r1')?.cloud).toBe('offline');
  });

  it('un enlace de antes, sin huella, se compara como siempre', () => {
    const link = {
      code: '1111',
      signature: 'otra',
      syncedAt: 50,
      owned: true,
    };
    expect(cloudState(list({ link }))).toBe('manual');
    const by = (updatedAt: number, ownerDeviceId: string) =>
      changedByOthers(link, { updatedAt, ownerDeviceId }, 'yo');
    expect(by(60, 'otro')).toBe(true);
    expect(by(60, 'yo')).toBe(false);
    expect(by(40, 'otro')).toBe(false);
  });

  it('los retoques de la semana son la misma vez en «lo cantado»', () => {
    const day = 86_400_000;
    expect(logTime(undefined, 10)).toBe(10);
    expect(logTime(10, 10 + 3 * day)).toBe(10);
    expect(logTime(10, 10 + 7 * day)).toBe(10 + 7 * day);
  });
});

describe('la del evento', () => {
  const target = { eventId: 'e', eventTitle: 'Villancicos', year: 2026 };
  const packOf = (rep: Repertorio) => toEventPack(rep, target, () => 'G');

  it('qué toca hacer', () => {
    expect(eventSync('v1', 'v1', 'v1')).toBe('synced');
    expect(eventSync('v1', 'v2', 'v1')).toBe('push');
    expect(eventSync('v1', 'v1', 'v2')).toBe('pull');
    expect(eventSync('v1', 'v2', 'v3')).toBe('merge');
    // Alguien la ha quitado del evento: no se vuelve a poner sola…
    expect(eventSync('v1', 'v2', null)).toBe('none');
    // …salvo que la mía no llegara a salir.
    expect(eventSync('', 'v1', null)).toBe('push');
  });

  it('la huella es la misma antes y después de pasar por Firebase', () => {
    const pack = packOf(list());
    const reordered = Object.fromEntries(Object.entries(pack).reverse());
    const [remote] = parsePacks({ 'pl-r1': { ...reordered, updatedAt: 3 } });
    expect(packRev(remote)).toBe(packRev(pack));
    const other = packOf(list({ items: list().items.slice(0, 1) }));
    expect(packRev(other)).not.toBe(packRev(pack));
  });

  it('publicar la deja enlazada; hasta que llega, sin confirmar', async () => {
    const rep = store.create(list());
    let saved: () => void = () => undefined;
    publish.mockImplementationOnce(async (_c, _i, _p, onSaved) => {
      saved = onSaved;
      return 'queued';
    });
    const pack = packOf(rep);
    const res = await sync.publish('r1', pack, { choirId: 'c' }, target);
    expect(res).toBe('offline');
    expect(store.get('r1')!.published).toMatchObject({ choirId: 'c', rev: '' });
    saved();
    expect(store.get('r1')!.published).toMatchObject(publishedMark(pack));
    expect(shareRev(store.get('r1')!)).toBe(shareRev(rep));
  });
});
