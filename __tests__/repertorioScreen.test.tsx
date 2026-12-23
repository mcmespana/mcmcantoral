/**
 * La pantalla única de una playlist o repertorio, con el almacén de verdad:
 * lo que se cambia queda guardado sin tocar «Guardar», también en un
 * repertorio de un evento. Es lo que falló en el concierto del 22/12/2026: se
 * quitaban canciones y, al volver a abrir, ahí estaban otra vez.
 */
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import AppProviders from '@/components/AppProviders';
import EventoScreen from '@/screens/EventoScreen';
import RepertorioScreen from '@/screens/RepertorioScreen';
import { catalogStore } from '@/services/catalog';
import { isSong, repertoriosStore } from '@/services/repertorios';

let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn() },
  useLocalSearchParams: () => mockParams,
  usePathname: () => '/',
  useSegments: () => [],
  Stack: { Screen: () => null },
}));
jest.mock('expo-router/react-navigation', () => ({
  useHeaderHeight: () => 0,
  useNavigation: () => ({ setOptions: jest.fn() }),
  useIsFocused: () => true,
}));
jest.mock('@expo/vector-icons', () => ({ MaterialIcons: () => null }));

const song = (filename: string, title: string) => ({ filename, title });
const PACK = {
  title: 'Mañana 1',
  event: 'Villancicos Solidarios 2026',
  eventId: 'villancicos',
  eventTitle: 'Villancicos Solidarios',
  year: 2026,
  items: [
    { category: 'v', filename: 'superestrella.cho' },
    { category: 'v', filename: 'noche.cho' },
  ],
};

const Screen = ({ of: Shown = RepertorioScreen }: { of?: React.FC }) => (
  <GestureHandlerRootView style={{ flex: 1 }}>
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 0, left: 0, right: 0, bottom: 0 },
      }}
    >
      <AppProviders>
        <Shown />
      </AppProviders>
    </SafeAreaProvider>
  </GestureHandlerRootView>
);
const files = (id: string) =>
  repertoriosStore
    .get(id)!
    .items.filter(isSong)
    .map((s) => s.filename);

beforeEach(async () => {
  await AsyncStorage.clear();
  await repertoriosStore.init();
  for (const r of repertoriosStore.getState().list)
    repertoriosStore.remove(r.id);
  catalogStore.__setForTests({
    v: 1,
    songs: {
      updatedAt: 1,
      data: {
        v: {
          categoryTitle: 'V. Villancicos',
          songs: [
            song('superestrella.cho', 'Superestrella'),
            song('noche.cho', 'Noche de paz'),
          ],
        },
      } as never,
    },
    packs: { updatedAt: 1, data: { manana1: PACK } as never },
  } as never);
});

it('una playlist se edita aquí mismo y se guarda sola', async () => {
  repertoriosStore.create({
    id: 'mia',
    name: 'Misa',
    updatedAt: 1,
    // Sin título guardado: se ve el del cantoral, no el archivo.
    items: [
      { category: 'v', filename: 'noche.cho' },
      { category: 'v', filename: 'superestrella.cho' },
    ],
  });
  mockParams = { id: 'mia' };
  await render(<Screen />);
  expect(await screen.findByText('Noche de paz')).toBeTruthy();
  expect(screen.queryByText(/\.cho/)).toBeNull();
  expect(screen.getByText('Se guarda sola en este dispositivo')).toBeTruthy();
  // Lo que se hace con ella, con su nombre y a la vista.
  for (const label of ['Empezar', 'Dirigir', 'Añadir', 'Editar', 'Compartir'])
    expect(screen.getByLabelText(label)).toBeTruthy();

  await fireEvent.press(screen.getByLabelText('Editar'));
  await fireEvent.press(screen.getByLabelText('Quitar «Superestrella»'));
  expect(files('mia')).toEqual(['noche.cho']);
  await fireEvent.press(await screen.findByText('Deshacer'));
  expect(files('mia')).toEqual(['noche.cho', 'superestrella.cho']);
  await fireEvent.press(screen.getByLabelText('Listo'));
  expect(screen.getByLabelText('Empezar')).toBeTruthy();
});

it('en un repertorio del evento, la canción quitada no vuelve', async () => {
  mockParams = { id: 'pack:manana1' };
  const first = await render(<Screen />);
  await fireEvent.press(await screen.findByLabelText('Editar'));
  await fireEvent.press(screen.getByLabelText('Quitar «Superestrella»'));
  await fireEvent.press(screen.getByLabelText('Listo'));
  expect(
    screen.getByText('Con cambios tuyos, solo en este dispositivo'),
  ).toBeTruthy();
  expect(screen.getByLabelText('Volver al publicado')).toBeTruthy();
  await first.unmount();

  // Se cierra y se vuelve a abrir.
  await render(<Screen />);
  expect(await screen.findByText('Noche de paz')).toBeTruthy();
  expect(screen.queryByText('Superestrella')).toBeNull();
  await screen.unmount();
  // Y en la lista del evento también cuenta una menos.
  mockParams = { id: 'villancicos' };
  await render(<Screen of={EventoScreen} />);
  expect(await screen.findByText(/1 canción/)).toBeTruthy();
  expect(screen.queryByText(/2 canciones/)).toBeNull();
});
