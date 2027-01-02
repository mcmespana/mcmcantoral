/**
 * Elegir la canción de una casilla de «Canciones para esta semana»: las
 * casillas son las categorías de VERDAD del cantoral, se abre por la de la
 * casilla, se pasa a cualquier otra, se busca en todas, y las canciones se
 * pueden abrir y elegir (también desde dentro).
 */
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { HeroUINativeProvider } from 'heroui-native';
import semilla from '@/assets/cantoral/semilla.json';
import PickSongButton from '@/components/song-sunday/PickSongButton';
import { MASS_MOMENTS } from '@/constants/massMoments';
import PickSongScreen from '@/screens/PickSongScreen';
import { categoryRows } from '@/screens/song-list/pickerRows';
import type { SongsData } from '@/utils/filterSongsData';
import { liturgicalDayOf } from '@/utils/liturgicalDay';
import { getSongNavList } from '@/utils/songNavList';
import { buildTagIndex } from '@/utils/songTags';
import { categoryLabel } from '@/utils/songUtils';
import { __resetSundayPicks } from '@/utils/sundayPicksStore';
import { SUNDAY_PICKS_KEY, suggestMass } from '@/utils/sundaySongs';

const FECHA = '2026-11-22';
const mockSongs: SongsData = {
  entrada: {
    categoryTitle: 'A. Canciones Entrada 🎉',
    songs: [
      { title: '02. Vienen con alegría', filename: 'e2', content: 'Señor' },
      { title: '01. Alrededor', filename: 'e1', content: 'De tu mesa' },
    ],
  },
  comunion: {
    categoryTitle: 'I. Comunión 🎶',
    songs: [
      { title: '01. Pan de vida', filename: 'c1', content: 'Yo soy el pan' },
      { title: '02. Jesús', filename: 'c2', content: 'Alrededor del fuego' },
    ],
  },
};

const mockDismissTo = jest.fn();
const mockOpenCantoral = jest.fn();
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  Stack: { Screen: () => null },
  useLocalSearchParams: () => mockParams,
  router: { dismissTo: (...a: unknown[]) => mockDismissTo(...a) },
}));
jest.mock('expo-router/react-navigation', () => ({
  useHeaderHeight: () => 0,
}));
jest.mock('@/hooks/useDailyReadings', () => ({
  useDailyReadings: () => ({ readings: null, isLoading: false, error: null }),
}));
jest.mock('@/hooks/useCatalog', () => ({
  useCatalogSongs: () => ({
    data: mockSongs,
    loading: false,
    offline: false,
    refresh: jest.fn(),
  }),
  useCatalogTags: () => null,
  useCatalogPacks: () => null,
}));
jest.mock('@/contexts/SettingsContext', () => ({
  useSettings: () => ({
    settings: { hideHiddenTagSongs: false, notation: 'english' },
  }),
}));
jest.mock('@/hooks/useMyChoir', () => ({
  useMyChoir: () => ({ choir: null, isHydrated: true }),
}));
jest.mock('@/components/ListSkeleton', () => () => null);
jest.mock('@/utils/cantoralNavigation', () => ({
  openCantoral: (...a: unknown[]) => mockOpenCantoral(...a),
}));
jest.mock('@expo/vector-icons', () => ({ MaterialIcons: () => null }));

const wrap = (node: React.ReactNode) => (
  <GestureHandlerRootView style={{ flex: 1 }}>
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 0, left: 0, right: 0, bottom: 0 },
      }}
    >
      <HeroUINativeProvider>{node}</HeroUINativeProvider>
    </SafeAreaProvider>
  </GestureHandlerRootView>
);
const saved = async () =>
  JSON.parse((await AsyncStorage.getItem(SUNDAY_PICKS_KEY)) ?? '{}');
const titles = () =>
  screen
    .getAllByLabelText(/^Ver /)
    .map((n) => String(n.props.accessibilityLabel).replace(/^Ver /, ''));

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  __resetSundayPicks();
  mockParams = { fecha: FECHA, momento: 'entrada', lista: 'mia' };
});

it('las casillas son categorías que existen en el cantoral, con su nombre', () => {
  const data = semilla.songs.data as unknown as SongsData;
  for (const m of MASS_MOMENTS) {
    for (const key of m.categories) expect(Object.keys(data)).toContain(key);
  }
  // Cada una, la suya: ninguna categoría se parte en dos casillas.
  const main = MASS_MOMENTS.map((m) => m.categories[0]);
  expect(new Set(main).size).toBe(main.length);
  const mass = suggestMass(liturgicalDayOf(FECHA), data);
  expect(mass.map((m) => m.label)).toEqual(
    main.map((key) => categoryLabel(data[key].categoryTitle).name),
  );
});

it('se abre por la categoría de la casilla, con todas sus canciones en orden', async () => {
  await render(wrap(<PickSongScreen />));
  expect(await screen.findByRole('tab', { name: /Entrada/ })).toBeSelected();
  expect(titles()).toEqual(['1, Alrededor', '2, Vienen con alegría']);
});

it('se pasa a otra categoría y se busca en todo el cantoral', async () => {
  await render(wrap(<PickSongScreen />));
  await fireEvent.press(await screen.findByRole('tab', { name: /Comunión/ }));
  expect(titles()).toEqual(['1, Pan de vida', '2, Jesús']);

  const search = screen.getByPlaceholderText('Buscar en todo el cantoral');
  await fireEvent.changeText(search, 'alrededor');
  // Por el título y, aparte, la que solo lo lleva en la letra.
  expect(titles()).toEqual([
    'Alrededor, Entrada',
    expect.stringMatching(/^Jesús, Comunión, .*Alrededor del fuego/),
  ]);
  // Tocar una categoría sale de la búsqueda.
  await fireEvent.press(screen.getByRole('tab', { name: /Comunión/ }));
  expect(titles()).toEqual(['1, Pan de vida', '2, Jesús']);
});

it('tocar una canción la abre, y pasa por las de su categoría', async () => {
  await render(wrap(<PickSongScreen />));
  await fireEvent.press(
    await screen.findByLabelText('Ver 2, Vienen con alegría'),
  );
  const [route, params] = mockOpenCantoral.mock.calls[0];
  expect(route).toBe('SongDetail');
  expect(params).toMatchObject({
    filename: 'e2',
    currentIndex: '1',
    fecha: FECHA,
    momento: 'entrada',
    lista: 'mia',
  });
  expect(getSongNavList(params.list)!.map((s) => s.filename)).toEqual([
    'e1',
    'e2',
  ]);
  expect(mockDismissTo).not.toHaveBeenCalled();
});

it('«Elegir» la pone en la casilla y vuelve a la misa', async () => {
  await render(wrap(<PickSongScreen />));
  await fireEvent.press(
    await screen.findByLabelText('Elegir: Vienen con alegría'),
  );
  expect(await saved()).toEqual({ [FECHA]: { entrada: 'e2' } });
  expect(mockDismissTo).toHaveBeenCalledWith({
    pathname: '/cancionero/domingo',
    params: { fecha: FECHA, lista: 'mia' },
  });
  expect(screen.getByLabelText('Elegida: Vienen con alegría')).toBeSelected();
});

it('desde dentro de la canción también se elige', async () => {
  await render(wrap(<PickSongScreen />));
  await screen.findByLabelText('Elegir: Alrededor');
  await render(
    wrap(<PickSongButton filename="c1" fecha={FECHA} moment="comunion" />),
  );
  await fireEvent.press(screen.getByLabelText('Elegir para esta semana'));
  expect(await saved()).toEqual({ [FECHA]: { comunion: 'c1' } });
  expect(mockDismissTo).toHaveBeenCalledWith({
    pathname: '/cancionero/domingo',
    params: { fecha: FECHA },
  });
});

it('las que pegan con el domingo van delante y siguen en su sitio de la lista', () => {
  const many: SongsData = {
    entrada: {
      categoryTitle: 'A. Entrada',
      songs: Array.from({ length: 12 }, (_, i) => ({
        title: `${i + 1}. Canto ${i + 1}`,
        filename: `e${i + 1}`,
        tags: i === 7 ? ['cristo-rey'] : [],
      })),
    },
  };
  const [slot] = suggestMass(liturgicalDayOf(FECHA), many);
  const keys = categoryRows(many, 'entrada', buildTagIndex(many), slot).map(
    (r) => r.key,
  );
  expect(keys.slice(0, 4)).toEqual(['suggested', 'suggested/e8', 'all', 'e1']);
  expect(keys).toContain('e8');
  expect(new Set(keys).size).toBe(keys.length);
  // En otra categoría no se sugiere nada: solo la lista.
  expect(categoryRows(many, 'entrada', buildTagIndex(many))).toHaveLength(12);
});

it('una sugerida de otra categoría dice de cuál es, en vez de ir sin número', () => {
  const many: SongsData = {
    comunion: {
      categoryTitle: 'I. Comunión 🎶',
      songs: Array.from({ length: 12 }, (_, i) => ({
        title: `${i + 1}. Canto ${i + 1}`,
        filename: `c${i + 1}`,
      })),
    },
    adoracion: {
      categoryTitle: 'X. Adoración 🧎',
      songs: [
        { title: '1. Rey', filename: 'x1', tags: ['cristo-rey', 'comunion'] },
      ],
    },
  };
  const slot = suggestMass(liturgicalDayOf(FECHA), many).find(
    (m) => m.moment === 'comunion',
  );
  const rows = categoryRows(many, 'comunion', buildTagIndex(many), slot);
  expect(rows[1]).toMatchObject({
    key: 'suggested/x1',
    category: 'Adoración',
    note: expect.any(String),
  });
  expect(rows.find((r) => r.key === 'c1')).toMatchObject({
    category: undefined,
    number: '1',
  });
});
