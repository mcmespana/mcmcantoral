/**
 * El cantoral cambia el tono original de una canción («Dejar este tono en el
 * cantoral», en este aparato o en otro): las copias de los bloques se
 * recolocan solas en cuanto llega el catálogo y suenan igual. Antes el iPad
 * de quien dirige se quedaba en otro tono y el directo lo llevaba a todos
 * (revisión, 10/12/2026).
 */
import { renderHook, waitFor } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRepertorios } from '@/hooks/useRepertorios';
import { repertoriosStore, type Repertorio } from '@/services/repertorios';
import { memoryFiles } from '@/services/catalog/filesTypes';

let mockSongs:
  | Record<string, { songs: { filename: string; key?: string }[] }>
  | undefined;
jest.mock('@/hooks/useCatalog', () => ({
  useCatalogPacks: () => undefined,
  useCatalogSongs: () => ({ data: mockSongs }),
}));

const copyOfBloque = (): Repertorio =>
  ({
    id: 'b1',
    name: 'Navidad',
    updatedAt: 1,
    source: { kind: 'pack', ref: 'navidad' },
    items: [
      {
        category: 'navidad',
        filename: 'x.cho',
        key: 'A',
        transpose: 2,
        baseKey: 'G',
      },
    ],
  }) as unknown as Repertorio;

beforeEach(async () => {
  await AsyncStorage.clear();
  repertoriosStore.__reset(memoryFiles());
  await repertoriosStore.init();
});

it('con el original nuevo (SOL → LA) la copia va en LA sin transportar', async () => {
  repertoriosStore.create(copyOfBloque());
  mockSongs = { navidad: { songs: [{ filename: 'x.cho', key: 'A' }] } };
  await renderHook(() => useRepertorios());
  await waitFor(() =>
    expect(repertoriosStore.get('b1')?.items[0]).toEqual({
      category: 'navidad',
      filename: 'x.cho',
      key: 'A',
      baseKey: 'A',
    }),
  );
});

it('con el mismo original, o sin catálogo aún, no se toca', async () => {
  const rep = repertoriosStore.create(copyOfBloque());
  mockSongs = undefined;
  const hook = await renderHook(() => useRepertorios());
  mockSongs = { navidad: { songs: [{ filename: 'x.cho', key: 'G' }] } };
  await hook.rerender(undefined);
  expect(repertoriosStore.get('b1')).toBe(rep);
});
