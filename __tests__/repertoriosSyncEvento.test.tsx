/**
 * La playlist puesta en un evento, con Firebase como es: lo que se escribe se
 * ve en el propio aparato **antes** de que la nube lo confirme. Sin contar
 * con eso, la app tomaba su propia publicación por la de otra persona y
 * deshacía lo que se acababa de deshacer (revisión del 23/12/2026).
 */
import { act, render } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import RepertoriosSync from '@/components/RepertoriosSync';
import {
  isSong,
  listSync,
  repertoriosStore,
  type Repertorio,
} from '@/services/repertorios';
import { memoryFiles } from '@/services/catalog/filesTypes';

type Pack = { items?: { filename: string }[] };
const mockEvent = {
  packs: {} as Record<string, Pack>,
  subs: new Set<() => void>(),
  acks: [] as (() => void)[],
  current: { eventId: 'e', year: 2026, repertorios: [] as string[] },
};
const mockSongs = {
  n: { songs: ['a', 'b', 'c'].map((f) => ({ filename: f, key: 'C' })) },
};
jest.mock('@/contexts/ChoirSessionContext', () => ({
  useChoirSession: () => ({ deviceId: 'yo' }),
}));
jest.mock('@/contexts/AppSettingsContext', () => ({
  useAppSettings: () => ({ settings: { choirName: '' } }),
}));
jest.mock('@/hooks/useAdminStatus', () => ({
  useAdminStatus: () => ({ isAdmin: true }),
}));
jest.mock('@/hooks/useEventos', () => ({
  useEventos: () => ({ current: mockEvent.current }),
}));
jest.mock('@/hooks/useCatalog', () => {
  const { useSyncExternalStore } = jest.requireActual('react');
  return {
    useCatalogSongs: () => ({ data: mockSongs }),
    useCatalogPacks: () =>
      useSyncExternalStore(
        (l: () => void) => {
          mockEvent.subs.add(l);
          return () => mockEvent.subs.delete(l);
        },
        () => mockEvent.packs,
      ),
  };
});
jest.mock('@/services/eventPacks', () => ({
  publishEventPack: jest.fn(
    (_choir: string, id: string, pack: Pack, onSaved?: () => void) => {
      mockEvent.packs = { ...mockEvent.packs, [id]: pack };
      mockEvent.subs.forEach((l) => l());
      return new Promise((resolve) => {
        mockEvent.acks.push(() => {
          onSaved?.();
          resolve('saved');
        });
      });
    },
  ),
}));

const songs = (text: string) =>
  text.split(' ').map((f) => ({ category: 'n', filename: f, title: f }));
const here = () =>
  repertoriosStore
    .get('r1')!
    .items.filter(isSong)
    .map((i) => i.filename)
    .join(' ');
const published = () =>
  Object.values(mockEvent.packs)[0]
    ?.items?.map((i) => i.filename)
    .join(' ');
const set = (text: string) =>
  act(async () =>
    repertoriosStore.update('r1', (r) => ({ ...r, items: songs(text) })),
  );
const wait = (ms: number) =>
  act(async () => void (await jest.advanceTimersByTimeAsync(ms)));
const confirm = () =>
  act(async () => mockEvent.acks.splice(0).forEach((ack) => ack()));

beforeEach(async () => {
  jest.useFakeTimers();
  mockEvent.packs = {};
  mockEvent.acks = [];
  mockEvent.current = { ...mockEvent.current, year: 2026 };
  await AsyncStorage.clear();
  repertoriosStore.__reset(memoryFiles());
  await repertoriosStore.init();
  repertoriosStore.create({
    id: 'r1',
    name: 'Mañana',
    updatedAt: 1,
    items: songs('b a c'),
    published: {
      choirId: 'co',
      eventId: 'e',
      eventTitle: 'Villancicos',
      year: 2026,
      rev: '',
      keys: [],
    },
  } as Repertorio);
  await render(<RepertoriosSync />);
  await wait(2000);
  await confirm();
  await wait(2000);
});
afterEach(() => jest.useRealTimers());

it('los cambios se publican solos', async () => {
  expect(published()).toBe('b a c');
  await set('b c');
  await wait(2000);
  await confirm();
  expect(published()).toBe('b c');
  expect(here()).toBe('b c');
});

it('deshacer con la publicación sin confirmar se queda deshecho', async () => {
  await set('b c');
  await wait(2000);
  expect(published()).toBe('b c');
  await set('b a c');
  await wait(3000);
  expect(here()).toBe('b a c');
  await confirm();
  await wait(3000);
  await confirm();
  await wait(3000);
  expect(here()).toBe('b a c');
  expect(published()).toBe('b a c');
});

it('deshacer cuando ya estaba publicada, también', async () => {
  await set('a b c');
  await wait(2000);
  await confirm();
  await set('b a c');
  await wait(3000);
  await confirm();
  expect(here()).toBe('b a c');
  expect(published()).toBe('b a c');
});

it('vaciarla a medio publicar no le quita el repertorio a nadie', async () => {
  await set('b a');
  await wait(2000);
  await act(async () =>
    listSync.release('r1', { cloud: true, event: true }, (r) => ({
      ...r,
      items: [],
    })),
  );
  await confirm();
  await set('c');
  await wait(35_000);
  await confirm();
  expect(published()).toBe('b a');
  expect(repertoriosStore.get('r1')!.published).toBeNull();
});

describe('si el evento de ahora es otro', () => {
  const linked = () => !!repertoriosStore.get('r1')!.published;
  // Lo que la vuelve a mirar: un cambio en la lista.
  const see = async (year: number) => {
    mockEvent.current = { ...mockEvent.current, year };
    await act(async () => repertoriosStore.rename('r1', `Mañana ${year}`));
    await wait(2000);
  };
  it('se suelta, y lo que se cantó no cambia', async () => {
    await see(2027);
    await wait(65_000);
    expect(linked()).toBe(false);
    expect(published()).toBe('b a c');
  });
  it('pero no porque la configuración tarde en llegar', async () => {
    await see(2025);
    await see(2026);
    await wait(65_000);
    expect(linked()).toBe(true);
  });
});
