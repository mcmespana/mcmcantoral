/**
 * ▶ Empezar una lista cuya primera canción no está en este cantoral (quitada,
 * o de una versión más nueva): salía «No encontramos esta canción» y no había
 * forma de empezar.
 */
import { act, renderHook } from '@testing-library/react-native';
import { useOpenRepertorio } from '@/hooks/useOpenRepertorio';
import { repertoriosStore, type Repertorio } from '@/services/repertorios';
import { memoryFiles } from '@/services/catalog/filesTypes';

const mockOpened: { filename: string; currentIndex?: string }[] = [];
jest.mock('@/utils/cantoralNavigation', () => ({
  openCantoral: (_: string, p: never) => mockOpened.push(p),
}));
jest.mock('@/hooks/useCatalog', () => ({
  useCatalogSongs: () => ({
    data: { n: { songs: ['a', 'b'].map((f) => ({ filename: f, title: f })) } },
  }),
  useCatalogPacks: () => undefined,
}));

it('empieza por la primera que hay; tocar la que falta sigue siendo esa', async () => {
  repertoriosStore.__reset(memoryFiles());
  await repertoriosStore.init();
  const rep = {
    id: 'r1',
    name: 'Bloque',
    updatedAt: 1,
    items: ['rara', 'a', 'b'].map((filename) => ({ category: 'n', filename })),
  } as Repertorio;
  repertoriosStore.create(rep);
  const { result } = await renderHook(() => useOpenRepertorio());
  await act(async () => result.current(rep));
  expect(mockOpened.at(-1)).toMatchObject({ filename: 'a', currentIndex: '0' });
  await act(async () => result.current(rep, 0));
  expect(mockOpened.at(-1)?.filename).toBe('rara');
});
