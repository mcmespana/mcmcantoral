/**
 * Lo que enseña el cantoral abierto para elegir la canción de una casilla de
 * «Canciones para esta semana»: todas las de una categoría (con las que pegan
 * con ese domingo delante) o lo que se busque en el cantoral entero. Lógica
 * PURA; la lista y el buscador son los mismos que en el resto del cantoral
 * (`songListData.ts`).
 */
import type { NavCategory } from '@/components/song-sunday/CategoryNav';
import {
  buildSongList,
  getSongsData,
  searchSongs,
  toGroupedRows,
  toLyricRows,
  type Song,
} from './songListData';
import type { SongsData } from '@/utils/filterSongsData';
import { lyricSnippet } from '@/utils/lyricSearch';
import { songsForCategory, sortCategoryKeys } from '@/utils/songCategories';
import type { SongTagIndex } from '@/utils/songTags';
import { categoryLabel } from '@/utils/songUtils';
import { candidateWhy, type MomentSuggestion } from '@/utils/sundaySongs';

/** Con menos canciones se ven todas de un vistazo: no hace falta destacar. */
const MIN_TO_SUGGEST = 9;
const MAX_SUGGESTED = 5;
/** Lo que se pinta al buscar: con más, se afina la búsqueda. */
const MAX_FOUND = 60;

export type PickerRow =
  | { kind: 'section'; key: string; title: string; count?: number }
  | {
      kind: 'song';
      key: string;
      song: Song;
      number?: string;
      /** De qué categoría es, si no es la que se está mirando. */
      category?: string;
      /** Por qué pega o, al buscar, la línea de la letra que casa. */
      note?: string;
      /** Las canciones por las que se pasa al abrir esta. */
      group: Song[];
    };

/** El nombre de la categoría de una canción. */
const homeName = (songs: SongsData | null, key = '') =>
  categoryLabel(songs?.[key]?.categoryTitle || key).name;

/** Las categorías del cantoral, en su orden y con su nombre. */
export function pickerCategories(songs: SongsData | null): NavCategory[] {
  return sortCategoryKeys(songs).flatMap((key) => {
    const cat = songs![key];
    // También las que otra categoría le presta (`alsoIn`), como en la lista.
    const count = songsForCategory(songs, key).length;
    return count
      ? [{ key, count, ...categoryLabel(cat.categoryTitle || key) }]
      : [];
  });
}

/** Una categoría entera. `slot`: la casilla, si es la categoría de la casilla. */
export function categoryRows(
  songs: SongsData | null,
  categoryKey: string,
  tagIndex: SongTagIndex,
  slot?: MomentSuggestion,
): PickerRow[] {
  const all = buildSongList(getSongsData(songs), categoryKey, tagIndex).songs;
  const why = new Map(
    (slot?.candidates ?? []).flatMap((c) => {
      const text = candidateWhy(c);
      return text ? [[c.filename, text] as const] : [];
    }),
  );
  const here = new Set(all.map((s) => s.filename));
  const row = (song: Song, group: Song[], prefix = ''): PickerRow => ({
    kind: 'song',
    key: prefix + song.filename,
    song,
    // Una de otra categoría no tiene número aquí: se dice de dónde es.
    category: here.has(song.filename)
      ? undefined
      : homeName(songs, song.homeCategory),
    number: song.numericFilenamePart
      ? String(
          parseInt(song.numericFilenamePart, 10) || song.numericFilenamePart,
        )
      : '',
    // El motivo, solo arriba, en las que pegan: repetido en la lista estorba.
    note: prefix ? why.get(song.filename) : undefined,
    group,
  });

  const suggested =
    all.length < MIN_TO_SUGGEST
      ? []
      : (slot?.candidates ?? [])
          .filter((c) => why.has(c.filename))
          .slice(0, MAX_SUGGESTED)
          // La de la lista, que trae su número; si viene de otra categoría
          // (una de Adoración para la Comunión), tal cual.
          .map(
            (c) =>
              all.find((s) => s.filename === c.filename) ??
              ({
                ...c.song,
                filename: c.filename,
                homeCategory: c.categoryKey,
              } as Song),
          );

  // Con subcategorías («Villancicos clásicos»), cada una bajo su nombre.
  const grouped = all.some((s) => s.groupTitle);
  const list: PickerRow[] = grouped
    ? toGroupedRows(all).map((r) =>
        r.kind === 'section'
          ? { kind: 'section', key: r.key, title: r.title, count: r.count }
          : row(r.song, all),
      )
    : all.map((s) => row(s, all));
  if (!suggested.length) return list;
  return [
    { kind: 'section', key: 'suggested', title: 'Pegan con este domingo' },
    ...suggested.map((s) => row(s, suggested, 'suggested/')),
    ...(grouped
      ? []
      : [
          {
            kind: 'section' as const,
            key: 'all',
            title: 'Todas',
            count: all.length,
          },
        ]),
    ...list,
  ];
}

/** Todo el cantoral, listo para buscar en él (una vez, no en cada letra). */
export const searchableSongs = (
  songs: SongsData | null,
  tagIndex: SongTagIndex,
): Song[] => buildSongList(getSongsData(songs), '__ALL__', tagIndex).songs;

/** Lo encontrado en todo el cantoral: por el nombre y, aparte, por la letra. */
export function searchRows(
  songs: SongsData | null,
  all: Song[],
  query: string,
): PickerRow[] {
  const { byName, byLyrics } = searchSongs(all, query);
  const row = (song: Song, byLetter: boolean): PickerRow => {
    return {
      kind: 'song',
      key: `${song.homeCategory ?? ''}/${song.filename}`,
      song,
      category: homeName(songs, song.homeCategory),
      note: byLetter ? lyricSnippet(song.content, query) : undefined,
      group: [song],
    };
  };
  const names = byName.slice(0, MAX_FOUND);
  const letters = byLyrics.slice(0, MAX_FOUND - names.length);
  return [
    ...names.map((s) => row(s, false)),
    ...toLyricRows(letters).map((r) =>
      r.kind === 'section'
        ? { kind: 'section' as const, key: r.key, title: r.title }
        : row(r.song, true),
    ),
  ];
}
