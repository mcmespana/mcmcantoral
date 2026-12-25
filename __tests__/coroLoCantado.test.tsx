/**
 * «Lo cantado» por el coro (`useChoirHistory` y el registro del coro): sirve
 * para no repetir canciones al montar la misa.
 *
 * Si esto se rompe: retocar la lista tres veces cuenta como cantarla tres, o
 * un fallo de red deja apuntado para siempre que ese domingo no se cantó nada.
 */
import { get as firebaseGet } from 'firebase/database';
import { act, renderHook } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  invalidateChoirHistory,
  useChoirHistory,
} from '@/hooks/useChoirHistory';
import { RepertoriosStore } from '@/services/repertorios';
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
const mockMyChoir: { choir: { id: string; name: string } | null } = {
  choir: null,
};
jest.mock('@/hooks/useMyChoir', () => ({ useMyChoir: () => mockMyChoir }));

const DIA = 24 * 60 * 60_000;
/** Un miércoles de noviembre, a mediodía. */
const HOY = new Date(2026, 10, 11, 12).getTime();
const get = firebaseGet as unknown as jest.Mock;
const lecturas = (path: string) =>
  get.mock.calls.filter(([r]) => r.path === path).length;

let db: FakeRtdb;
let n = 0;
let coro: string;
beforeEach(async () => {
  jest.useFakeTimers();
  jest.setSystemTime(HOY);
  await AsyncStorage.clear();
  get.mockClear();
  db = new FakeRtdb();
  db.install();
  // Un coro por test: el historial se recuerda mientras la app está abierta.
  coro = `coro-prueba${++n}`;
  mockMyChoir.choir = { id: coro, name: 'Coro' };
  db.put(`choirs/${coro}`, { name: 'Coro', createdAt: 1 });
});
afterEach(() => {
  jest.useRealTimers();
});

const historial = async () => {
  const hook = await renderHook(() => useChoirHistory());
  await act(async () => hook.result.current.setEnabled(true));
  await act(async () => {
    await jest.advanceTimersByTimeAsync(0);
  });
  return hook;
};
/** Vuelve a leer, como tras guardar en el coro. */
const relee = () =>
  act(async () => {
    invalidateChoirHistory(coro);
    await jest.advanceTimersByTimeAsync(0);
  });

it('los retoques de la semana son una vez; la semana siguiente, otra', async () => {
  const store = new RepertoriosStore({ files: memoryFiles() });
  await store.init();
  const sync = new ListSync(store);
  const who = { deviceId: 'yo' };
  const canciones = (...files: string[]) =>
    store.update('misa', (r) => ({
      ...r,
      items: files.map((filename) => ({ category: 'x', filename })),
    }));
  store.create({ id: 'misa', name: 'Misa', items: [], updatedAt: 1 });
  canciones('a.cho', 'b.cho');
  await sync.upload('misa', who, { choir: { id: coro, name: 'Coro' } });
  jest.setSystemTime(HOY + 2 * DIA);
  // Al final, «b» no se canta: tampoco cuenta.
  canciones('a.cho', 'c.cho');
  await sync.upload('misa', who);

  const { result } = await historial();
  expect(result.current.history!.get('a.cho')!.course).toBe(1);
  expect(result.current.history!.get('c.cho')!.course).toBe(1);
  expect(result.current.history!.get('b.cho')?.course ?? 0).toBe(0);

  jest.setSystemTime(HOY + 9 * DIA);
  canciones('a.cho', 'd.cho');
  await sync.upload('misa', who);
  await relee();
  expect(result.current.history!.get('a.cho')!.course).toBe(2);
  expect(result.current.history!.get('d.cho')!.course).toBe(1);
});

describe('las playlists de antes del registro', () => {
  beforeEach(() => {
    db.put(`choirs/${coro}/playlists/1234`, {
      name: 'Vieja',
      updatedAt: HOY - 3 * DIA,
      createdAt: HOY - 3 * DIA,
    });
    db.put('playlistShares/1234', {
      updatedAt: HOY - 3 * DIA,
      songs: [{ filename: 'a.cho' }],
    });
  });

  it('cuentan, y su contenido se baja una sola vez', async () => {
    const { result } = await historial();
    expect(result.current.history!.get('a.cho')!.course).toBe(1);
    await relee();
    expect(result.current.history!.get('a.cho')!.course).toBe(1);
    expect(lecturas('playlistShares/1234')).toBe(1);
    // Salvo que la hayan cambiado.
    db.put(`choirs/${coro}/playlists/1234/updatedAt`, HOY - DIA);
    db.put('playlistShares/1234/songs', [{ filename: 'z.cho' }]);
    await relee();
    expect(result.current.history!.get('z.cho')!.course).toBe(1);
    expect(result.current.history!.get('a.cho')?.course ?? 0).toBe(0);
  });

  it('si una no se puede leer, se vuelve a intentar (no queda como vacía)', async () => {
    const lee = get.getMockImplementation()!;
    get.mockImplementation((r: { path: string }) =>
      r.path.startsWith('playlistShares')
        ? Promise.reject(new Error('network'))
        : lee(r),
    );
    const { result } = await historial();
    expect(result.current.history!.get('a.cho')).toBeUndefined();
    get.mockImplementation(lee);
    await relee();
    expect(result.current.history!.get('a.cho')!.course).toBe(1);
  });
});

it('sin «mi coro» no se ofrece ni se lee nada', async () => {
  mockMyChoir.choir = null;
  const { result } = await historial();
  expect(result.current).toMatchObject({
    available: false,
    enabled: false,
    loading: false,
  });
  expect(get).not.toHaveBeenCalled();
});
