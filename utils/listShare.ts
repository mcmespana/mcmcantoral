/**
 * Una playlist para fuera de la app: el mensaje, el enlace sin conexión, el
 * PDF y el archivo `.mcm`. Lógica pura (lo que abre ventanas o comparte está
 * en `utils/listFiles.ts`). Tests: `__tests__/listShare.test.ts`.
 */
import { APP_SCHEME, WEB_BASE_URL } from '@/constants/appLinks';
import {
  fromShared,
  isSong,
  newId,
  toSelection,
  toShareFields,
  type Repertorio,
  type RepertorioSongItem,
} from '@/services/repertorios';
import type { Notation } from '@/utils/chordNotation';
import type { SongEntry, SongsData } from '@/utils/filterSongsData';
import {
  encodeOfflinePlaylist,
  parseSongNumber,
  type FilenameResolver,
} from '@/utils/offlinePlaylist';
import { songTitle } from '@/utils/songTitle';
import { keyLabel, transposeLabel } from '@/utils/transposeKey';

export interface SharedSong {
  filename: string;
  /** Con su número del cantoral («12. Noche de paz»). */
  title: string;
  author?: string;
  key?: string;
  capo?: number;
  content?: string;
  transpose: number;
  capoOverride: number | null;
}

/** Las canciones de la lista con lo que pone el cantoral. */
export function sharedSongs(
  rep: Repertorio,
  findSong: (it: RepertorioSongItem) => SongEntry | undefined,
): SharedSong[] {
  return rep.items.filter(isSong).map((it) => {
    const song = findSong(it) as
      | (SongEntry & { content?: string; capo?: number })
      | undefined;
    return {
      filename: it.filename,
      title: songTitle(it.filename, song?.title, it.title),
      author: song?.author,
      key: song?.key,
      capo: song?.capo,
      content: song?.content,
      transpose: it.transpose ?? 0,
      capoOverride: it.capo ?? null,
    };
  });
}

/** Tono (y cejilla) de una canción tal como va en el mensaje. */
function toneOf(song: SharedSong, notation: Notation): string {
  if (!song.key) return '';
  const original = keyLabel(song.key, 0, notation);
  let tone = song.transpose
    ? `\`${original}→${keyLabel(song.key, song.transpose, notation)}\` *(${transposeLabel(song.transpose)} st)*`
    : `\`${original}\``;
  const capo = song.capoOverride ?? song.capo;
  if (capo && capo > 0)
    tone += ` \`C/${capo}${song.capoOverride !== null ? '✱' : ''}\``;
  return tone;
}

/** El mensaje de WhatsApp: título, canciones con su tono y número, y enlace. */
export function listMessage(
  name: string,
  songs: SharedSong[],
  { notation, code }: { notation: Notation; code?: string },
): string {
  const lines = songs.map((song, i) => {
    const tone = toneOf(song, notation);
    const id = song.title.match(/^\d+/)?.[0];
    return [
      `${i + 1}. *${song.title.replace(/^\d+\.\s*/, '')}*`,
      tone,
      song.author,
      id ? `*\`#${id}\`*` : '',
    ]
      .filter(Boolean)
      .join(' · ');
  });
  return [
    `*${name.toUpperCase()} 🎶*`,
    ...lines,
    ...(code ? ['', `☁️ ${playlistUrl(code)}`, `Código: *${code}*`] : []),
  ].join('\n');
}

export const playlistUrl = (code: string) =>
  `${WEB_BASE_URL}/playlist?p=${code}`;
/** El enlace fijo de un coro: abre siempre su última playlist. */
export const choirUrl = (choirId: string) =>
  `${WEB_BASE_URL}/playlist?coro=${choirId}`;

/** El enlace que lleva la playlist entera dentro (sin internet). */
export function offlineListUrl(
  rep: Repertorio,
  data: SongsData | null,
): string | undefined {
  const songs = toSelection(rep);
  if (!songs.length) return undefined;
  const byNumber = offlineResolver(data).resolveCategory;
  const info = new Map<
    string,
    { categoryKey: string; number: number | null }
  >();
  for (const [categoryKey, cat] of Object.entries(data ?? {})) {
    for (const s of cat?.songs ?? []) {
      if (!s?.filename) continue;
      const number = parseSongNumber(s.title, s.filename);
      // Dos con el mismo número: quien lo abra encontraría la primera. Esa va
      // con su archivo.
      const unique =
        number !== null && byNumber(categoryKey, number) === s.filename;
      info.set(s.filename, { categoryKey, number: unique ? number : null });
    }
  }
  const payload = encodeOfflinePlaylist(songs, (f) => info.get(f) ?? null);
  return `${APP_SCHEME}playlist?d=${encodeURIComponent(payload)}`;
}

/** Para leer un enlace sin conexión con el cantoral de este aparato. */
export function offlineResolver(data: SongsData | null): FilenameResolver {
  const files = new Set<string>();
  const byNumber = new Map<string, string>();
  for (const [categoryKey, cat] of Object.entries(data ?? {})) {
    for (const s of cat?.songs ?? []) {
      if (!s?.filename) continue;
      files.add(s.filename);
      const n = parseSongNumber(s.title, s.filename);
      const key = `${categoryKey}:${n}`;
      if (n !== null && !byNumber.has(key)) byNumber.set(key, s.filename);
    }
  }
  return {
    resolveCategory: (categoryKey, number) =>
      byNumber.get(`${categoryKey}:${number}`) ?? null,
    hasFilename: (filename) => files.has(filename),
  };
}

/** Un nombre de archivo que valga en cualquier sitio. */
export const safeFileName = (name: string) =>
  name
    .replace(/[^\p{L}\p{N}\-_ ]/gu, '')
    .trim()
    .slice(0, 60) || 'Playlist';

/**
 * El `.mcm`: `version: 2` + `songs`, que es lo que lee MCM App, y la lista
 * entera (`items`, evento, nombre), que MCM App ignora.
 */
export const listFileContent = (rep: Repertorio, now: number): string =>
  JSON.stringify({ version: 2, createdAt: now, ...toShareFields(rep) });

/** Lee un `.mcm` (o el `string[]` de las primeras versiones). */
export function parseListFile(
  text: string,
  { now, name }: { now: number; name: string },
): { rep: Repertorio; raw: unknown } | null {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  const shared = Array.isArray(raw)
    ? {
        songs: raw
          .filter((f) => typeof f === 'string')
          .map((filename, order) => ({ filename, order, transpose: 0 })),
      }
    : raw;
  const rep = fromShared(shared, {
    id: newId(now),
    now,
    source: { kind: 'file', ref: 'mcm' },
    name,
  });
  return rep?.items.some(isSong) ? { rep, raw } : null;
}
