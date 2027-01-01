/**
 * `useSundaySongs`: lo que se cambia queda POR FECHA en el dispositivo, se poda
 * lo viejo al abrir y todo funciona sin red (AsyncStorage + el cantoral ya
 * cacheado).
 */
import { act, renderHook, waitFor } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSundaySongs } from '@/hooks/useSundaySongs';
import { __resetSundayPicks } from '@/utils/sundayPicksStore';
import { SUNDAY_PICKS_KEY } from '@/utils/sundaySongs';
import type { SongsData } from '@/utils/filterSongsData';

const mockSongs: SongsData = {
  entrada: {
    categoryTitle: 'D. Entrada',
    songs: ['e1', 'e2', 'e3'].map((f) => ({ title: f, filename: f })),
  },
  salida: {
    categoryTitle: 'G. Salida',
    songs: ['s1', 's2'].map((f) => ({ title: f, filename: f })),
  },
};

// Sin lecturas: la misa sale solo por tiempo litúrgico (las lecturas tienen
// sus propios tests en sundaySongs.test.ts).
jest.mock('@/hooks/useDailyReadings', () => ({
  useDailyReadings: () => ({ readings: null, isLoading: false, error: null }),
}));
jest.mock('@/hooks/useCatalog', () => ({
  useCatalogSongs: () => ({
    data: mockSongs,
    loading: false,
    offline: true,
    refresh: jest.fn(),
  }),
  useCatalogTags: () => null,
}));
jest.mock('@/contexts/SettingsContext', () => ({
  useSettings: () => ({ settings: { hideHiddenTagSongs: false } }),
}));

const FECHA = '2026-11-22';

beforeEach(async () => {
  await AsyncStorage.clear();
  __resetSundayPicks();
  jest.useFakeTimers({ doNotFake: ['nextTick', 'setImmediate'] });
  jest.setSystemTime(new Date('2026-11-17T10:00:00'));
});
afterEach(() => jest.useRealTimers());

const entrada = (r: { current: ReturnType<typeof useSundaySongs> }) =>
  r.current.mass.find((m) => m.moment === 'entrada')!;

describe('useSundaySongs', () => {
  it('da el día litúrgico y la misa con las casillas vacías, sin red', async () => {
    const { result } = await renderHook(() => useSundaySongs(FECHA));
    await waitFor(() => expect(result.current.ready).toBe(true));
    expect(result.current.day.feastId).toBe('cristo_rey');
    expect(result.current.hasSongs).toBe(true);
    expect(entrada(result).suggestion).toBeDefined();
    expect(result.current.picks).toEqual({});
  });

  it('elegir se guarda por fecha; al volver está y otra fecha no lo hereda', async () => {
    const a = await renderHook(() => useSundaySongs(FECHA));
    await waitFor(() => expect(a.result.current.ready).toBe(true));
    await act(async () => a.result.current.choose('entrada', 'e2'));
    expect(entrada(a.result).chosen?.filename).toBe('e2');
    await waitFor(async () =>
      expect(
        JSON.parse((await AsyncStorage.getItem(SUNDAY_PICKS_KEY)) ?? '{}'),
      ).toEqual({ [FECHA]: { entrada: 'e2' } }),
    );
    await a.unmount();
    // Como al volver a abrir la app: se lee de lo guardado.
    __resetSundayPicks();

    const b = await renderHook(() => useSundaySongs(FECHA));
    await waitFor(() => expect(b.result.current.ready).toBe(true));
    expect(entrada(b.result).chosen?.filename).toBe('e2');
    const c = await renderHook(() => useSundaySongs('2026-11-29'));
    await waitFor(() => expect(c.result.current.ready).toBe(true));
    expect(c.result.current.picks).toEqual({});
  });

  it('lo que se elige en una pantalla se ve en la que hay debajo', async () => {
    const misa = await renderHook(() => useSundaySongs(FECHA));
    const elegir = await renderHook(() => useSundaySongs(FECHA));
    await waitFor(() => expect(elegir.result.current.ready).toBe(true));
    await act(async () => elegir.result.current.choose('entrada', 'e3'));
    expect(entrada(misa.result).chosen?.filename).toBe('e3');
  });

  it('rellenar respeta lo elegido, y vaciar una o todas', async () => {
    const { result } = await renderHook(() => useSundaySongs(FECHA));
    await waitFor(() => expect(result.current.ready).toBe(true));
    await act(async () => result.current.choose('entrada', 'e2'));
    await act(async () => result.current.fill());
    expect(result.current.picks).toEqual({
      entrada: 'e2',
      salida: expect.any(String),
    });
    await act(async () => result.current.clear('salida'));
    expect(result.current.picks).toEqual({ entrada: 'e2' });
    await act(async () => result.current.setPicks({}));
    expect(result.current.picks).toEqual({});
  });

  it('al abrir poda las fechas a más de 60 días y no toca las demás', async () => {
    await AsyncStorage.setItem(
      SUNDAY_PICKS_KEY,
      JSON.stringify({
        '2026-01-04': { entrada: 'e2' },
        [FECHA]: { entrada: 'e2' },
      }),
    );
    const { result } = await renderHook(() => useSundaySongs(FECHA));
    await waitFor(() => expect(result.current.ready).toBe(true));
    expect(entrada(result).chosen?.filename).toBe('e2');
    await waitFor(async () => {
      const raw = JSON.parse(
        (await AsyncStorage.getItem(SUNDAY_PICKS_KEY)) ?? '{}',
      );
      expect(Object.keys(raw)).toEqual([FECHA]);
    });
  });

  it('un guardado corrupto no rompe: se empieza con las casillas vacías', async () => {
    await AsyncStorage.setItem(SUNDAY_PICKS_KEY, '{{{');
    const { result } = await renderHook(() => useSundaySongs(FECHA));
    await waitFor(() => expect(result.current.ready).toBe(true));
    expect(result.current.picks).toEqual({});
  });
});
