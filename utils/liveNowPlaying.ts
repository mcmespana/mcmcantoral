/**
 * «La canción que suena» del directo: qué se enseña de ella fuera del Atril
 * y cómo se llega a ella.
 *
 * Lo usan la banda del directo (`components/live/LiveBanner.tsx`, en la
 * pantalla del repertorio) y el seguimiento automático de quien sigue
 * (`useChoirFollower`, `app/cancionero/_layout.tsx`): los dos abren la
 * canción del maestro con los mismos parámetros.
 */
import type { ChoirCurrentSong } from '@/services/choirSessionService';
import { extractSongMedia } from '@/types/songMedia';
import { songRouteParams } from '@/utils/songNavList';
import { songTitle } from '@/utils/songTitle';

/**
 * Los parámetros de ruta para abrir la canción que publica quien dirige
 * (puede no estar en el cantoral de quien sigue: viaja con su letra).
 */
export function remoteSongRouteParams(remote: ChoirCurrentSong) {
  return songRouteParams({
    filename: remote.filename,
    list: [
      {
        filename: remote.filename,
        title: songTitle(remote.filename, remote.title),
        author: remote.author,
        key: remote.songKey,
        capo: remote.capo,
        content: remote.content ?? '',
        media: extractSongMedia(remote) ?? undefined,
      },
    ],
    currentIndex: 0,
    source: 'selection',
    firebaseCategory: remote.firebaseCategory,
  });
}

export interface LiveBannerText {
  /** «Diriges · Ensayos 2026», «Sigues a David», «Vas por libre». */
  title: string;
  /** «Ahora: Feliz Navidad · 12 te siguen», «Ensayos 2026 · Ahora: …». */
  detail: string;
  /** Lo mismo, de corrido, para el lector de pantalla. */
  a11y: string;
}

/**
 * Lo que dice la banda. Nunca la clave del directo (`ensayos-2026`, el id
 * del coro): el nombre del repertorio o del coro, y si no hay, nada. El
 * tono tampoco: cada canción lleva el suyo y está en su fila.
 */
export function liveBannerText(input: {
  role: 'master' | 'follower';
  free?: boolean;
  /** Repertorio del directo o nombre del coro. */
  name?: string | null;
  masterName?: string | null;
  /** Título de la canción que suena. */
  nowTitle?: string | null;
  /** Cuántos siguen (solo quien dirige lo ve). */
  following?: number;
}): LiveBannerText {
  const name = input.name?.trim() || null;
  const now = input.nowTitle?.trim()
    ? `Ahora: ${input.nowTitle.trim().replace(/^\d+\.\s*/, '')}`
    : null;
  if (input.role === 'master') {
    const n = input.following ?? 0;
    const title = name ? `Diriges · ${name}` : 'Diriges el directo';
    const detail = [
      now ?? 'Abre una canción para empezar',
      `${n} ${n === 1 ? 'te sigue' : 'te siguen'}`,
    ].join(' · ');
    return { title, detail, a11y: `En directo. ${title}. ${detail}` };
  }
  const who = input.masterName?.trim();
  const title = input.free
    ? 'Vas por libre'
    : who
      ? `Sigues a ${who}`
      : 'Sigues el directo';
  const detail = [name, now ?? 'Esperando la primera canción']
    .filter(Boolean)
    .join(' · ');
  return { title, detail, a11y: `En directo. ${title}. ${detail}` };
}
