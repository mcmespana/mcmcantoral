import { slugifyTag } from '@/utils/songTags';
import type { MediaLink } from '@/types/songMedia';

export interface SongEntry {
  title: string;
  filename?: string;
  author?: string;
  key?: string;
  capo?: number;
  info?: string;
  content?: string;
  /**
   * El cuerpo CON el marcado del cantoral (`<i>` 2ª voz, `<u>`, `<b>`). Solo
   * viene en las canciones que lo tienen y mientras MCM App no lo pinte: allí
   * `content` va sin él. Ver `preferMarkup`.
   */
  contentMarkup?: string;
  status?: string;
  /**
   * Etiquetas libres de la canción, en slug. Nacen como `{tags: ...}` en el
   * `.cho` del repo del cantoral; ver `utils/songTags.ts`.
   */
  tags?: string[];
  // Campos multimedia (rellenados por el admin, mostrados en el cajón multimedia).
  album?: string;
  liturgicalTime?: string;
  source?: string;
  rhythm?: string;
  videoEmbed?: string;
  youtubeLinks?: MediaLink[];
  audioLinks?: MediaLink[];
}

export interface SongCategory {
  categoryTitle: string;
  songs: SongEntry[];
}

export type SongsData = Record<string, SongCategory>;

export function filterSongsData(data: SongsData | null): SongsData | null {
  if (!data) return data;
  const result: SongsData = {};
  Object.keys(data).forEach((catKey) => {
    const category = data[catKey];
    if (!category) return;
    const songs = Array.isArray(category.songs)
      ? category.songs.filter(
          (s) =>
            !s.status || (s.status !== 'pendiente' && s.status !== 'borrador'),
        )
      : [];
    result[catKey] = { ...category, songs };
  });
  return result;
}

/**
 * Modo revisión (`songs/cantoralConfig/data.review`, se enciende en el editor):
 * deja solo las canciones con la etiqueta `tag` (slug) y quita las categorías
 * que se quedan vacías, para que no se note que falta nada. Sin `tag`
 * devuelve el MISMO objeto (no rompe memos).
 */
export function filterByReviewTag(
  data: SongsData | null,
  tag: string | undefined,
): SongsData | null {
  if (!data || !tag) return data;
  const result: SongsData = {};
  Object.keys(data).forEach((catKey) => {
    const category = data[catKey];
    if (!category || !Array.isArray(category.songs)) return;
    const songs = category.songs.filter(
      (s) => Array.isArray(s.tags) && s.tags.some((t) => slugifyTag(t) === tag),
    );
    if (songs.length) result[catKey] = { ...category, songs };
  });
  return result;
}

/**
 * MCM Cantoral pinta el marcado (`utils/songSheet.ts`, `applyMarkup`), así que
 * usa `contentMarkup` como `content` cuando la canción lo trae. MCM App lee el
 * mismo `songs/data` y sigue con el `content` sin marcado. Devuelve el MISMO
 * objeto si ninguna canción lo trae (no rompe memos).
 */
export function preferMarkup(data: SongsData | null): SongsData | null {
  if (!data) return data;
  let changed = false;
  const result: SongsData = {};
  Object.keys(data).forEach((catKey) => {
    const category = data[catKey];
    if (!category || !Array.isArray(category.songs)) {
      result[catKey] = category;
      return;
    }
    let catChanged = false;
    const songs = category.songs.map((s) => {
      if (typeof s.contentMarkup !== 'string' || !s.contentMarkup) return s;
      catChanged = true;
      return { ...s, content: s.contentMarkup };
    });
    if (catChanged) changed = true;
    result[catKey] = catChanged ? { ...category, songs } : category;
  });
  return changed ? result : data;
}
