/**
 * Los datos de la lista de canciones: qué canciones salen, en qué orden y con
 * qué cabeceras. Es lo que se ve al abrir una categoría.
 */
import {
  buildSongList,
  buildTagSongList,
  getSongsData,
  searchSongs,
  toGroupedRows,
  toLyricRows,
  type SongCategory,
} from '@/screens/song-list/songListData';
import { buildTagIndex } from '@/utils/songTags';

const DATA: Record<string, SongCategory> = {
  E: {
    categoryTitle: 'E. OFERTORIO 🤲',
    songs: [
      { title: '10. Zarza', filename: 'zarza.cho', tags: ['adviento'] },
      { title: '02. Pan y vino', filename: 'pan.cho', author: 'Ana' },
      { title: 'Sin número', filename: 'sin.cho' },
    ],
  },
  A: {
    categoryTitle: 'A. ENTRADA',
    songs: [{ title: '1. Alegre', filename: 'alegre.cho', tags: ['adviento'] }],
  },
};
const titles = (songs: { title: string }[]) => songs.map((s) => s.title);

describe('buildSongList', () => {
  it('una categoría, por número (10 después de 2) y sin número al final', () => {
    const { songs, error } = buildSongList(DATA, 'E');
    expect(error).toBeNull();
    expect(titles(songs)).toEqual([
      '02. Pan y vino',
      '10. Zarza',
      'Sin número',
    ]);
  });

  it('la categoría se encuentra sin mirar mayúsculas ni espacios', () => {
    expect(buildSongList(DATA, ' e ').songs).toHaveLength(3);
  });

  it('todas, por título sin el número, y cada una sabe su casa', () => {
    const { songs } = buildSongList(DATA, '__ALL__');
    expect(titles(songs)).toEqual([
      '1. Alegre',
      '02. Pan y vino',
      'Sin número',
      '10. Zarza',
    ]);
    expect(songs.map((s) => s.homeCategory)).toEqual(['A', 'E', 'E', 'E']);
  });

  it('una canción sin fichero no tumba la lista', () => {
    const rota = {
      E: {
        categoryTitle: 'E',
        songs: [{ title: 'Suelta' }, ...DATA.E.songs],
      },
    } as unknown as Record<string, SongCategory>;
    expect(buildSongList(rota, 'E').songs).toHaveLength(4);
    expect(buildSongList(rota, '__ALL__').songs).toHaveLength(4);
  });

  it('dice por qué no hay lista', () => {
    expect(buildSongList(DATA, 'Z').error).toBe('not-found');
    const rota = { E: { categoryTitle: 'E' } } as unknown as typeof DATA;
    expect(buildSongList(rota, 'E').error).toBe('failed');
  });

  it('se busca también por autor y por etiqueta', () => {
    const { songs } = buildSongList(DATA, 'E', buildTagIndex(DATA));
    expect(songs[0].searchableText).toContain('ana');
    expect(songs[1].searchableText).toContain('adviento');
  });
});

describe('buscador', () => {
  const base = { filename: '', searchableText: '' };
  const canciones = [
    {
      ...base,
      title: 'Pan',
      filename: 'a.cho',
      searchableText: 'pan',
      content: 'el [C]pan y el vino',
    },
    {
      ...base,
      title: 'Mesa',
      filename: 'b.cho',
      searchableText: 'mesa',
      content: 'par[G]timos el p[C]an',
    },
    { ...base, title: 'Otra', filename: 'c.cho', searchableText: 'otra' },
  ];

  it('la que se llama así va aparte de las que lo llevan en la letra', () => {
    const { byName, byLyrics } = searchSongs(canciones, ' Pan ');
    expect(titles(byName)).toEqual(['Pan']);
    expect(titles(byLyrics)).toEqual(['Mesa']);
    expect(toLyricRows(byLyrics)).toMatchObject([
      { kind: 'section', title: 'En la letra', count: 1 },
      { kind: 'song', first: true, last: true, byLyrics: true },
    ]);
  });

  it('sin buscar nada, todas y sin cabecera', () => {
    const { byName, byLyrics } = searchSongs(canciones, '  ');
    expect(byName).toBe(canciones);
    expect(toLyricRows(byLyrics)).toEqual([]);
  });
});

describe('por etiqueta', () => {
  const { songs } = buildTagSongList(DATA, ['adviento'], buildTagIndex(DATA));

  it('las que la llevan, agrupadas por categoría', () => {
    expect(titles(songs)).toEqual(['1. Alegre', '10. Zarza']);
  });

  it('cada categoría es una cabecera con su nombre limpio y su cuenta', () => {
    const rows = toGroupedRows(songs);
    const heads = rows.flatMap((r) => (r.kind === 'section' ? [r] : []));
    expect(heads.map((r) => [r.title, r.emoji, r.count])).toEqual([
      ['ENTRADA', '', 1],
      ['OFERTORIO', '🤲', 1],
    ]);
  });

  it('la primera y la última de cada grupo lo saben', () => {
    const rows = toGroupedRows(
      DATA.E.songs.map((s) => ({ ...s, groupTitle: 'E' })),
    );
    expect(
      rows.flatMap((r) => (r.kind === 'song' ? [[r.first, r.last]] : [])),
    ).toEqual([
      [true, false],
      [false, false],
      [false, true],
    ]);
  });
});

it('getSongsData: sin datos, una lista suelta o el catálogo', () => {
  expect(getSongsData(null)).toEqual({});
  expect(getSongsData(DATA.E.songs).All.songs).toHaveLength(3);
  expect(getSongsData(DATA)).toBe(DATA);
});
