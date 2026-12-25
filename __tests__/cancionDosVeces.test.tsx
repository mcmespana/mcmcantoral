/**
 * La misma canción dos veces en una lista (en un bloque, la que abre y la que
 * cierra), cada una con su tono: el Atril la buscaba solo por su archivo.
 */
import React from 'react';
import { act, renderHook } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  SelectedSongsProvider,
  useSelectedSongs,
} from '@/contexts/SelectedSongsContext';
import { useRowVoicing } from '@/hooks/useRowVoicing';
import { useOpenRepertorio } from '@/hooks/useOpenRepertorio';
import { repertoriosStore, type Repertorio } from '@/services/repertorios';
import { memoryFiles } from '@/services/catalog/filesTypes';

jest.mock('@/utils/analytics', () => ({ trackEvent: jest.fn() }));
jest.mock('@/contexts/SettingsContext', () => ({
  useSettings: () => ({ settings: { notation: 'EN' } }),
}));
jest.mock('@/contexts/LiveContext', () => ({
  useLive: () => ({ prefs: { inst: [] } }),
}));
const mockOpened: { filename: string; currentIndex?: string }[] = [];
jest.mock('@/utils/cantoralNavigation', () => ({
  openCantoral: (_: string, p: never) => mockOpened.push(p),
}));
jest.mock('@/hooks/useCatalog', () => ({
  useCatalogSongs: () => ({
    data: {
      n: { songs: ['a', 'b'].map((f) => ({ filename: f, title: f })) },
    },
  }),
  useCatalogPacks: () => undefined,
}));

const song = (filename: string, transpose: number) => ({
  category: 'n',
  filename,
  transpose,
});
const REP = {
  id: 'r1',
  name: 'Bloque',
  updatedAt: 1,
  items: [song('a', 2), song('rara', 0), song('b', 0), song('a', 5)],
} as Repertorio;
const tones = () =>
  repertoriosStore
    .get('r1')!
    .items.map((i) => ('filename' in i && i.transpose) || 0);

beforeEach(async () => {
  mockOpened.length = 0;
  await AsyncStorage.clear();
  repertoriosStore.__reset(memoryFiles());
  await repertoriosStore.init();
  repertoriosStore.create(REP);
});

const selected = async () =>
  (
    await renderHook(() => useSelectedSongs(), {
      wrapper: ({ children }: { children: React.ReactNode }) => (
        <SelectedSongsProvider>{children}</SelectedSongsProvider>
      ),
    })
  ).result;

it('cada vez enseña su tono', async () => {
  const sel = await selected();
  expect(sel.current.getSelectedSong('a', 0)?.transpose).toBe(2);
  expect(sel.current.getSelectedSong('a', 1)?.transpose).toBe(5);
});

it('subir el tono de la que cierra no toca el de la que abre', async () => {
  const sel = await selected();
  await act(async () => sel.current.setTranspose('a', 7, 1));
  expect(tones()).toEqual([2, 0, 0, 7]);
  await act(async () => sel.current.setCapoOverride('a', 3, 0));
  await act(async () =>
    sel.current.setPart('a', 'teclado', { transpose: 1, capo: 0 }, 1),
  );
  expect(sel.current.getSelectedSong('a', 1)?.capoOverride).toBeNull();
  expect(sel.current.getParts('a', 0)).toBeUndefined();
  expect(sel.current.getParts('a', 1)?.teclado?.transpose).toBe(1);
});

it('tocar la que cierra abre esa, y no la que abre', async () => {
  const { result } = await renderHook(() => useOpenRepertorio());
  await act(async () => result.current(REP, 3));
  expect(mockOpened.at(-1)).toMatchObject({ filename: 'a', currentIndex: '2' });
});

it('en la lista, cada fila dice su tono', async () => {
  const { result } = await renderHook(() =>
    useRowVoicing(
      [2, 5].map((transpose) => ({ filename: 'a', key: 'C', transpose })),
    ),
  );
  const labels = Array.from(result.current.values()).map((r) => r?.label);
  expect(labels).toEqual([
    expect.stringContaining('D'),
    expect.stringContaining('F'),
  ]);
});
