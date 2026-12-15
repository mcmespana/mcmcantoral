/**
 * Texto de la playlist para WhatsApp / portapapeles. Usa el TONO TRANSPORTADO
 * (no el original). Función pura sacada de `SelectedSongsScreen`.
 */
import { WEB_BASE_URL } from '@/constants/appLinks';
import type { ViewMode } from '@/components/playlist/PlaylistHeaderBar';
import type { Notation } from '@/utils/chordNotation';
import { defaultPlaylistName } from '@/utils/playlistCodes';
import { keyLabel, transposeLabel } from '@/utils/transposeKey';
import type {
  CategorizedSongs,
  EnrichedSong,
  PlaylistSharing,
} from '@/screens/selected-songs/types';

const MUSICAL_EMOJIS = ['🎹', '🎸', '🎤', '🎶', '🎵', '🎼', '🎷', '🎺', '🎻'];

/** Tono (y cejilla) de una canción tal como va en el mensaje. */
function toneOf(song: EnrichedSong, notation: Notation): string {
  if (!song.key) return '';
  let toneStr: string;
  // `keyLabel`: mayúscula solo la nota («Do#m», no «DO#M»).
  const original = keyLabel(song.key, 0, notation);
  if (song.transpose === 0) {
    toneStr = `\`${original}\``;
  } else {
    const target = keyLabel(song.key, song.transpose, notation);
    const lbl = transposeLabel(song.transpose);
    toneStr = `\`${original}→${target}\` *(${lbl} st)*`;
  }
  const hasOverride =
    song.capoOverride !== null && song.capoOverride !== undefined;
  const effectiveCapo = hasOverride ? song.capoOverride : song.capo;
  if (effectiveCapo && effectiveCapo > 0) {
    toneStr += ` \`C/${effectiveCapo}${hasOverride ? '✱' : ''}\``;
  }
  return toneStr;
}

export function buildPlaylistShareText({
  viewMode,
  flatSelectedSongs,
  categorized,
  notation,
  link,
}: {
  viewMode: ViewMode;
  flatSelectedSongs: EnrichedSong[];
  categorized: CategorizedSongs[];
  notation: Notation;
  link: PlaylistSharing['link'];
}): string {
  const randomEmoji =
    MUSICAL_EMOJIS[Math.floor(Math.random() * MUSICAL_EMOJIS.length)];
  const title = link?.name || defaultPlaylistName();
  const header = `*${title.toUpperCase()} ${randomEmoji}*`;
  const lines: string[] = [];

  // Recorremos en el orden actualmente visible (manual o por categoría).
  const visibleGroups: { data: EnrichedSong[] }[] =
    viewMode === 'manual'
      ? [{ data: flatSelectedSongs }]
      : categorized.map((c) => ({ data: c.data }));

  // Numeración correlativa (1. 2. 3. …) para que WhatsApp la reconozca como
  // lista, sin reiniciar entre categorías.
  let songNumber = 0;
  visibleGroups.forEach((group) => {
    group.data.forEach((song) => {
      songNumber += 1;
      const cleanTitle = song.title.replace(/^\d+\.\s*/, '');
      const toneStr = toneOf(song, notation);
      const idMatch = song.title.match(/^\d+/);
      const songId = idMatch ? idMatch[0] : '??';
      let line = `${songNumber}. *${cleanTitle}*`;
      if (toneStr) line += ` · ${toneStr}`;
      if (song.author) line += ` · ${song.author}`;
      line += ` · *\`#${songId}\`*`;
      lines.push(line);
    });
  });

  // Si está subida a la nube, cerramos con el enlace y el código.
  if (link) {
    lines.push('');
    lines.push(`☁️ ${WEB_BASE_URL}/playlist?p=${link.code}`);
    lines.push(`Código: *${link.code}*`);
  }

  return [header, ...lines].join('\n');
}
