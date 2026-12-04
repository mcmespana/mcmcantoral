/**
 * Las listas abiertas guardan copia de cada canción. Cuando el catálogo cambia
 * (lo que uno guarda en el editor, una partitura que llega de la nube), la
 * copia vieja pasa a la nueva sin moverse de sitio; lo que no era copia del
 * catálogo (la letra del líder, un arreglo) se queda como estaba.
 */
import {
  __resetSongNavLists,
  getSongNavList,
  putSongNavList,
  refreshSongNavLists,
} from '@/utils/songNavList';
import type { SongsData } from '@/utils/filterSongsData';

const data = (a: string, b: string): SongsData =>
  ({
    entrada: {
      categoryTitle: 'A. Entrada',
      songs: [
        { title: 'Hoy', filename: 'hoy.cho', key: 'G', content: a },
        { title: 'Ven', filename: 'ven.cho', key: 'D', content: b },
      ],
    },
  }) as unknown as SongsData;

beforeEach(() => __resetSongNavLists());

it('la copia vieja de la lista pasa a la letra nueva', () => {
  const before = data('[G]Hoy', '[D]Ven');
  const id = putSongNavList([
    { title: 'Hoy', filename: 'hoy.cho', key: 'G', content: '[G]Hoy' },
    { title: 'Ven', filename: 'ven.cho', key: 'D', content: '[D]Ven' },
  ]);
  const abc = '{start_of_abc: Trompeta · Intro}\nX:1\nK:G\nG2 |]\n{end_of_abc}';
  refreshSongNavLists(before, data(`${abc}\n[G]Hoy`, '[D]Ven'));
  const list = getSongNavList(id)!;
  expect(list[0].content).toContain('Trompeta');
  expect(list[1].content).toBe('[D]Ven');
});

it('lo que no era copia del catálogo no se toca', () => {
  const id = putSongNavList([
    // La letra del líder del coro (otra versión que la del catálogo).
    { title: 'Hoy', filename: 'hoy.cho', content: '[A]Hoy (del líder)' },
  ]);
  refreshSongNavLists(data('[G]Hoy', '[D]Ven'), data('[G]Hoy nueva', '[D]Ven'));
  expect(getSongNavList(id)![0].content).toBe('[A]Hoy (del líder)');
});

it('sin cambios, la lista sigue siendo la misma', () => {
  const id = putSongNavList([
    { title: 'Hoy', filename: 'hoy.cho', content: '[G]Hoy' },
  ]);
  const list = getSongNavList(id);
  refreshSongNavLists(data('[G]Hoy', '[D]Ven'), data('[G]Hoy', '[D]Ven 2'));
  expect(getSongNavList(id)).toBe(list);
});

it('va enganchado al catálogo: una edición propia llega a la lista abierta', async () => {
  jest.resetModules();
  jest.doMock('@/assets/cantoral/semilla.json', () => ({
    v: 1,
    songs: { updatedAt: 1, data: data('[G]Hoy', '[D]Ven') },
  }));
  const nav = jest.requireActual(
    '@/utils/songNavList',
  ) as typeof import('@/utils/songNavList');
  const { catalogStore } = jest.requireActual(
    '@/services/catalog',
  ) as typeof import('@/services/catalog');
  await catalogStore.init();
  const id = nav.putSongNavList([
    { title: 'Hoy', filename: 'hoy.cho', content: '[G]Hoy' },
  ]);
  catalogStore.patchSongs((d) => ({
    ...d,
    entrada: {
      ...d.entrada,
      songs: d.entrada.songs.map((s, i) =>
        i === 0 ? { ...s, content: '{comment: nuevo}\n[G]Hoy' } : s,
      ),
    },
  }));
  expect(nav.getSongNavList(id)![0].content).toBe('{comment: nuevo}\n[G]Hoy');
});
