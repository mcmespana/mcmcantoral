/**
 * La pantalla «Canciones para esta semana»: se marcan casillas y, desde una playlist, le pone la misa en
 * orden, la suelta del coro (que se queda con la de antes), deja «Deshacer»
 * 10 s y vuelve a ella. Sin venir de ninguna, crea una NUEVA: nunca encima de
 * la que estuviera abierta.
 */
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { HeroUINativeProvider } from 'heroui-native';
import SundaySongsScreen from '@/screens/SundaySongsScreen';
import {
  isSong,
  newRepertorio,
  repertoriosStore,
} from '@/services/repertorios';
import { __resetSundayPicks } from '@/utils/sundayPicksStore';
import { getSongNavList } from '@/utils/songNavList';
import type { SongsData } from '@/utils/filterSongsData';

const mockSongs: SongsData = Object.fromEntries(
  [
    'entrada',
    'salmos',
    'aleluya',
    'ofertorio',
    'santo',
    'comunion',
    'salida',
  ].map((key) => [
    key,
    {
      categoryTitle: key,
      songs: [
        {
          title: `Canto ${key}`,
          filename: `${key}1`,
          content: `Letra de ${key}`,
        },
      ],
    },
  ]),
);

const mockToastShow = jest.fn();
const mockOpenCantoral = jest.fn();

const mockDismissTo = jest.fn();
const mockReplace = jest.fn();
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  useLocalSearchParams: () => mockParams,
  router: {
    dismissTo: (...a: unknown[]) => mockDismissTo(...a),
    replace: (...a: unknown[]) => mockReplace(...a),
  },
}));
// Sin lecturas: la misa sale solo por tiempo litúrgico (las lecturas tienen
// sus propios tests en sundaySongs.test.ts).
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
jest.mock('@/contexts/SelectedSongsContext', () => ({
  useSelectedSongs: () => ({
    isSongSelected: () => false,
    getSelectedSong: () => undefined,
    addSong: jest.fn(),
    removeSong: jest.fn(),
  }),
}));
jest.mock('@/contexts/AppToastContext', () => ({
  useToast: () => ({ toast: { show: mockToastShow } }),
}));
// El esqueleto de carga usa heroui (necesita su provider): aquí no importa.
jest.mock('@/components/ListSkeleton', () => () => null);
jest.mock('@/hooks/useMyChoir', () => ({
  useMyChoir: () => ({ choir: null, isHydrated: true }),
}));
jest.mock('@/utils/cantoralNavigation', () => ({
  openCantoral: (...a: unknown[]) => mockOpenCantoral(...a),
}));

const INITIAL_METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 0, left: 0, right: 0, bottom: 0 },
};

// Sin el provider de heroui, sus animaciones leen un global que no existe.
const Screen = () => (
  <GestureHandlerRootView style={{ flex: 1 }}>
    <SafeAreaProvider initialMetrics={INITIAL_METRICS}>
      <HeroUINativeProvider>
        <SundaySongsScreen />
      </HeroUINativeProvider>
    </SafeAreaProvider>
  </GestureHandlerRootView>
);

jest.mock('@expo/vector-icons', () => ({ MaterialIcons: () => null }));

const files = (id: string) =>
  repertoriosStore
    .get(id)!
    .items.filter(isSong)
    .map((it) => it.filename);
/** Lo que pone «Rellenar»: sin el salmo, que es a voluntad. */
const MISA = [
  'entrada1',
  'aleluya1',
  'ofertorio1',
  'santo1',
  'comunion1',
  'salida1',
];

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  __resetSundayPicks();
  mockParams = { fecha: '2026-11-22' };
  await repertoriosStore.init();
});

it('desde una playlist: la misa en orden, suelta del coro y con Deshacer', async () => {
  const mine = repertoriosStore.create({
    ...newRepertorio('La del coro', 1, 'mia'),
    items: [{ category: 'entrada', filename: 'vieja' }],
    link: { code: '1234', signature: '', syncedAt: 1, owned: true },
  });
  mockParams = { fecha: '2026-11-22', lista: mine.id };
  await render(<Screen />);
  const button = await screen.findByText('Pasar a la playlist');
  // Con las casillas vacías no hay nada que pasar.
  await fireEvent.press(button);
  expect(files('mia')).toEqual(['vieja']);
  await fireEvent.press(screen.getByText('Rellenar'));
  expect(screen.getByText('Domingo 22 de noviembre')).toBeTruthy();
  await fireEvent.press(screen.getByText('Pasar a la playlist'));

  expect(files('mia')).toEqual(MISA);
  // La del coro no se cambia por la de otro domingo.
  expect(repertoriosStore.get('mia')!.link).toBeNull();
  expect(mockToastShow).toHaveBeenCalledWith(
    expect.objectContaining({ actionLabel: 'Deshacer', duration: 10_000 }),
  );
  // Vuelve a la playlist de debajo, sin apilar otra.
  expect(mockDismissTo).toHaveBeenCalledWith(
    expect.objectContaining({
      pathname: '/cancionero/repertorio',
      params: { id: 'mia' },
    }),
  );

  const { onActionPress } = mockToastShow.mock.calls[0][0];
  onActionPress({ hide: jest.fn() });
  expect(files('mia')).toEqual(['vieja']);
  expect(repertoriosStore.get('mia')!.link?.code).toBe('1234');
});

it('sin venir de ninguna, crea una nueva y no toca las demás', async () => {
  const before = repertoriosStore.getState().list.length;
  await render(<Screen />);
  await fireEvent.press(await screen.findByText('Rellenar'));
  const box = (name: RegExp) => screen.getByRole('checkbox', { name });
  await fireEvent.press(box(/^Salida/));
  await fireEvent.press(box(/^Salmo/));
  expect(box(/^Salida/)).not.toBeChecked();
  expect(box(/^Salmo/)).toBeChecked();
  await fireEvent.press(screen.getByText('Crear la playlist'));
  const { list } = repertoriosStore.getState();
  expect(list).toHaveLength(before + 1);
  expect(list[0].name).toBe('Misa · dom 22 nov');
  // Solo lo marcado, en orden de misa.
  expect(files(list[0].id)).toEqual([
    'entrada1',
    'salmos1',
    ...MISA.slice(1, 5),
  ]);
  expect(mockReplace).toHaveBeenCalledWith(
    expect.objectContaining({ params: { id: list[0].id } }),
  );
});

it('«Rellenar» no cede su sitio a «Crear la playlist»: pulsarlo dos veces no crea nada', async () => {
  const before = repertoriosStore.getState().list.length;
  await render(<Screen />);
  await fireEvent.press(await screen.findByLabelText('Rellenar'));
  const fill = screen.getByLabelText('Rellenar');
  expect(fill).toBeDisabled();
  await fireEvent.press(fill);
  expect(repertoriosStore.getState().list).toHaveLength(before);
  // Y marcar o desmarcar deja seguir rellenando.
  await fireEvent.press(screen.getByRole('checkbox', { name: /^Salida/ }));
  expect(screen.getByLabelText('Rellenar')).toBeEnabled();
});

it('abrir una canción la lleva con su letra (sin ella se quedaba en «Cargando…»)', async () => {
  await render(<Screen />);
  await fireEvent.press(await screen.findByLabelText(/^Ver Canto entrada/));
  const [route, params] = mockOpenCantoral.mock.calls[0];
  expect(route).toBe('SongDetail');
  const list = getSongNavList(params.list)!;
  expect(list[Number(params.currentIndex)]).toMatchObject({
    filename: 'entrada1',
    content: 'Letra de entrada',
  });
  // Aún sin marcar: la canción sabe para qué casilla se está mirando.
  expect(params).toMatchObject({ fecha: '2026-11-22', momento: 'entrada' });
});

it('«Cambiar» abre el cantoral por la categoría de esa casilla', async () => {
  mockParams = { fecha: '2026-11-22', lista: 'mia' };
  await render(<Screen />);
  await fireEvent.press(await screen.findByLabelText('Cambiar, Salida'));
  expect(mockOpenCantoral).toHaveBeenCalledWith('PickSong', {
    fecha: '2026-11-22',
    momento: 'salida',
    lista: 'mia',
  });
});
