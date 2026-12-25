/**
 * Si alguien del equipo borra el montaje (o el mapeo) que tienes abierto, se
 * dice. Antes llegaba con los datos vacíos y se quedaba una lista en blanco
 * en la que se podía seguir apuntando cosas que no veía nadie.
 */
import React from 'react';
import { render, screen } from '@testing-library/react-native';
import { HeroUINativeProvider } from 'heroui-native';
import MontajeScreen from '@/screens/MontajeScreen';
import MapeoScreen from '@/screens/MapeoScreen';
import { parseMontaje } from '@/services/montaje/model';
import { parseMapeo } from '@/services/mapeo/model';

const mockEstado = {
  ready: true,
  online: true,
  synced: true,
  pending: 0,
  version: 1,
};
const mockLista = { active: [], archived: [] };
const mockMontaje = parseMontaje('m', {});
const mockMapeo = parseMapeo('m', {});

jest.mock('expo-router', () => ({
  Stack: { Screen: () => null },
  useLocalSearchParams: () => ({ id: 'm' }),
  router: {},
}));
jest.mock('@expo/vector-icons', () => ({ MaterialIcons: () => null }));
jest.mock('@/components/montaje/KeyPrompt', () => ({
  __esModule: true,
  default: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('@/hooks/useTechMe', () => ({
  useTechMe: () => ({ me: '', people: [], remember() {}, setMe() {} }),
}));
jest.mock('@/hooks/useMontajes', () => ({
  useMontaje: () => ({
    ...mockEstado,
    montaje: mockMontaje,
    meta: null,
    actions: {},
  }),
  useMontajes: () => ({ ...mockEstado, ...mockLista }),
  useMontajeRead: () => null,
}));
jest.mock('@/hooks/useMapeos', () => ({
  useMapeo: () => ({
    ...mockEstado,
    mapeo: mockMapeo,
    meta: null,
    actions: {},
  }),
  useMapeos: () => ({ ...mockEstado, ...mockLista }),
  useMapeosDeMontaje: () => [],
}));

const pintar = (el: React.ReactElement) =>
  render(<HeroUINativeProvider>{el}</HeroUINativeProvider>);

it.each([
  ['montaje', MontajeScreen, 'Este montaje ya no está'],
  ['mapeo', MapeoScreen, 'Este mapeo ya no está'],
])('%s borrado por otro mientras estaba abierto: se dice', async (_n, S, t) => {
  await pintar(<S />);
  expect(screen.getByText(t)).toBeTruthy();
});
