/**
 * El cantoral cambia el tono original de una canción («Dejar este tono en el
 * cantoral», en este aparato o en otro): las copias de los bloques se
 * recolocan solas en cuanto llega el catálogo y suenan igual. Antes el iPad
 * de quien dirige se quedaba en otro tono y el directo lo llevaba a todos
 * (revisión, 10/12/2026).
 */
import { renderHook, waitFor } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { __resetSeenKeys, useRepertorios } from '@/hooks/useRepertorios';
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
  __resetSeenKeys();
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

it('una copia de antes (sin tono original) se sella y queda cubierta', async () => {
  const before = copyOfBloque();
  const [item] = before.items as { baseKey?: string }[];
  delete item.baseKey;
  repertoriosStore.create(before);
  mockSongs = { navidad: { songs: [{ filename: 'x.cho', key: 'G' }] } };
  const hook = await renderHook(() => useRepertorios());
  await waitFor(() =>
    expect(repertoriosStore.get('b1')?.items[0]).toMatchObject({
      transpose: 2,
      baseKey: 'G',
    }),
  );
  // Y cuando el cantoral la pasa a LA, suena igual.
  mockSongs = { navidad: { songs: [{ filename: 'x.cho', key: 'A' }] } };
  await hook.rerender(undefined);
  await waitFor(() =>
    expect(repertoriosStore.get('b1')?.items[0]).toEqual({
      category: 'navidad',
      filename: 'x.cho',
      key: 'A',
      baseKey: 'A',
    }),
  );
});

it('si su original acaba de cambiar no se sella aún (aunque no estuviera en ningún repertorio)', async () => {
  // Al abrir la app el cantoral la tiene en SOL, y aún no está en ninguno.
  mockSongs = { navidad: { songs: [{ filename: 'x.cho', key: 'G' }] } };
  const hook = await renderHook(() => useRepertorios());
  // Luego aparece una copia de antes, en LA desde SOL…
  const before = copyOfBloque();
  delete (before.items[0] as { baseKey?: string }).baseKey;
  repertoriosStore.create(before);
  // …y el cantoral la pasa a LA. Sellarla ya con LA la dejaría en SI: se
  // espera a que la corrija `retunedItems` (en el aparato de quien la cambió).
  mockSongs = { navidad: { songs: [{ filename: 'x.cho', key: 'A' }] } };
  await hook.rerender(undefined);
  expect(repertoriosStore.get('b1')?.items[0]).toEqual({
    category: 'navidad',
    filename: 'x.cho',
    key: 'A',
    transpose: 2,
  });
});
