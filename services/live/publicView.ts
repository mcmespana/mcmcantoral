/**
 * El directo **para el público** (`/letra`): la gente de la calle escanea un
 * QR y ve en su móvil la letra de lo que está sonando, qué va después y qué
 * sonó antes. Nada más: sin acordes, sin avisos, sin reacciones, sin
 * presencia (no se apunta en ningún sitio: es solo lectura) y sin caminos a
 * otras partes de la app.
 *
 * Lee de `/choirSessions/<clave>` solo `state` (el estado del protocolo, con
 * el repertorio y la sección marcada), `current` (lo que publica también un
 * maestro de MCM App) y `expiresAt` (`services/live/cloud.ts`,
 * `watchPublicLive`). Aquí vive la lógica PURA que decide qué se enseña
 * (`__tests__/publicLive.test.ts`); las pantallas solo pintan.
 *
 * Preparado para dos vistas: la del móvil (`PublicLyricsScreen`) y, más
 * adelante, unas diapositivas 16:9 con la letra enorme (`lyricSlides` en
 * `utils/publicLyrics.ts`). Las dos comen de `PublicView`.
 */
import { WEB_BASE_URL } from '@/constants/appLinks';
import type { ChoirCurrentSong } from '@/services/choirSessionService';
import type { SongsData, SongEntry } from '@/utils/filterSongsData';
import { isChoirId } from '@/utils/choirIds';
import { isValidCode } from '@/utils/playlistCodes';
import {
  effectiveMode,
  type CantoralConfig,
  type ChristmasFx,
} from '@/utils/cantoralConfig';
import type { LiveState } from './protocol';

/** Ruta de la letra para el público. */
export const PUBLIC_PATH = '/letra';

/**
 * El enlace del QR para el público. Sin clave (o con la del evento del día),
 * `/letra` a secas: sigue al directo del evento de `songs/cantoralConfig`
 * (`event.liveKey`), así que un cartel impreso vale aunque cambie la clave.
 */
export function publicLyricsUrl(
  key: string | null | undefined,
  eventKey?: string | null,
): string {
  const k = key?.trim();
  if (!k || (eventKey && k === eventKey))
    return `${WEB_BASE_URL}${PUBLIC_PATH}`;
  const param = isChoirId(k) ? 'coro' : 'c';
  return `${WEB_BASE_URL}${PUBLIC_PATH}?${param}=${encodeURIComponent(k)}`;
}

/** ¿Es la letra para el público? (ahí no va nada más de la app encima). */
export function isPublicPath(pathname: string | null | undefined): boolean {
  const first = (pathname ?? '').split('?')[0].replace(/\/+$/, '');
  return first === PUBLIC_PATH;
}

/** ¿Vale como clave de directo? (un id de coro o un código de 4 cifras). */
export function isPublicKey(key: string | null | undefined): key is string {
  return !!key && (isChoirId(key) || isValidCode(key));
}

/**
 * La clave que se sigue: la de la URL (`?c=` / `?coro=` / `?code=`) o, sin
 * ella, la del directo del evento configurado.
 */
export function resolvePublicKey(
  params: { c?: unknown; coro?: unknown; code?: unknown },
  eventKey: string | null | undefined,
): string | null {
  for (const v of [params.coro, params.c, params.code]) {
    if (typeof v === 'string' && isPublicKey(v.trim())) return v.trim();
  }
  return isPublicKey(eventKey) ? eventKey : null;
}

// ─── Lo que llega de la nube ─────────────────────────────────────────────────

export interface PublicFeed {
  /** `false` hasta la primera respuesta de la nube. */
  loaded: boolean;
  state: LiveState | null;
  current: ChoirCurrentSong | null;
  expiresAt: number | null;
  /** La lectura falló (sin red, sin permiso). */
  error: boolean;
}

export const EMPTY_FEED: PublicFeed = {
  loaded: false,
  state: null,
  current: null,
  expiresAt: null,
  error: false,
};

// ─── La vista ────────────────────────────────────────────────────────────────

export interface PublicSong {
  /** Identidad estable (para animar el cambio de canción). */
  id: string;
  title: string;
  author?: string;
  /** ChordPro (la letra se saca con `lyricBlocks`) o `null` si no se tiene. */
  content: string | null;
}

export type PublicStatus =
  /** Sin clave válida (ni en la URL ni evento configurado). */
  | 'nokey'
  /** Aún no ha respondido la nube. */
  | 'connecting'
  /** Hay directo (o va a haberlo) pero todavía no suena nada. */
  | 'waiting'
  | 'live'
  /** El directo ha caducado o se ha cerrado. */
  | 'ended';

export interface PublicView {
  status: PublicStatus;
  now: PublicSong | null;
  prev: PublicSong | null;
  next: PublicSong | null;
  /** Sección que marca quien dirige (índice de `buildSheet`), o `null`. */
  section: number | null;
  /** Nombre del repertorio (o del bloque) que suena, si lo hay. */
  setName: string | null;
  /** Posición en el repertorio («3 de 12»), si va por un repertorio. */
  position: { index: number; total: number } | null;
}

/** «12. Feliz Navidad» → «Feliz Navidad»: el número es del cantoral. */
export function cleanTitle(title: string | null | undefined): string {
  return (title ?? '').replace(/^\s*\d+\s*[.)-]\s*/, '').trim();
}

function titleFromFilename(filename: string): string {
  return cleanTitle(
    filename
      .replace(/\.cho$/i, '')
      .replace(/^\d+\./, '')
      .replace(/_/g, ' '),
  ).replace(/^./, (c) => c.toUpperCase());
}

/** Busca una canción del cantoral: primero en su categoría, luego en todas. */
export function findSong(
  data: SongsData | null | undefined,
  category: string | null | undefined,
  filename: string,
): SongEntry | null {
  if (!data) return null;
  const inCat = (c: string | null | undefined) =>
    c && data[c]?.songs?.find((s) => s.filename === filename);
  const hit = inCat(category);
  if (hit) return hit;
  for (const key of Object.keys(data)) {
    const s = inCat(key);
    if (s) return s;
  }
  return null;
}

function songFrom(
  ref: {
    category?: string | null;
    filename: string;
    title?: string;
    author?: string;
    content?: string | null;
  },
  data: SongsData | null | undefined,
): PublicSong {
  const entry = findSong(data, ref.category, ref.filename);
  const title =
    cleanTitle(ref.title) ||
    cleanTitle(entry?.title) ||
    titleFromFilename(ref.filename);
  return {
    id: `${ref.category ?? ''}/${ref.filename}`,
    title,
    // «??» y similares son huecos del cantoral, no un autor.
    author: [ref.author, entry?.author].find((a) => a && /\p{L}/u.test(a)),
    content: ref.content || entry?.content || null,
  };
}

/**
 * Qué se enseña. `state` (protocolo del fork) manda sobre `current` (el
 * nodo de siempre, el único que escribe un maestro de MCM App).
 */
export function publicView(input: {
  key: string | null;
  feed: PublicFeed;
  songs: SongsData | null | undefined;
  now: number;
  /** Ya hubo directo en esta visita: si el nodo desaparece, ha terminado. */
  hadSession?: boolean;
}): PublicView {
  const empty: PublicView = {
    status: 'waiting',
    now: null,
    prev: null,
    next: null,
    section: null,
    setName: null,
    position: null,
  };
  const { key, feed, songs } = input;
  if (!key) return { ...empty, status: 'nokey' };
  if (!feed.loaded) return { ...empty, status: 'connecting' };
  if (feed.expiresAt != null && feed.expiresAt <= input.now) {
    return { ...empty, status: 'ended' };
  }
  const gone = !feed.state && !feed.current && feed.expiresAt == null;
  if (gone && input.hadSession) return { ...empty, status: 'ended' };

  const state = feed.state;
  const items = state?.repertorio?.items ?? [];
  const index = state && state.index >= 0 ? state.index : -1;
  const setName = state?.repertorio?.name?.trim() || null;

  let now: PublicSong | null = null;
  if (state?.song) {
    now = songFrom(state.song, songs);
  } else if (feed.current?.filename) {
    const c = feed.current;
    now = songFrom(
      {
        category: c.firebaseCategory,
        filename: c.filename,
        title: c.title,
        author: c.author,
        content: c.content,
      },
      songs,
    );
  }

  const at = (i: number): PublicSong | null => {
    const it = items[i];
    return it?.filename ? songFrom(it, songs) : null;
  };
  // Una canción suelta (fuera del repertorio, `index = −1`): no hay «antes»;
  // «después» es la primera del repertorio si aún no ha empezado.
  const inSet = index >= 0 && index < items.length;
  const prev = inSet ? at(index - 1) : null;
  const next = inSet ? at(index + 1) : !now ? at(0) : null;

  return {
    status: now ? 'live' : 'waiting',
    now,
    prev,
    next,
    section:
      now && typeof state?.section === 'number' && state.section >= 0
        ? state.section
        : null,
    setName,
    position: inSet ? { index, total: items.length } : null,
  };
}

// ─── Nieve y luces ───────────────────────────────────────────────────────────

/**
 * ¿Nieve y luces de serie? `auto`: en modo Navidad (`effectiveMode`) o, sin
 * él, del 1 de diciembre al 6 de enero. Quien mira puede cambiarlo en su
 * móvil (el ❄ de la esquina); esto es solo el punto de partida.
 */
export function christmasFxDefault(
  config: CantoralConfig,
  fx: ChristmasFx,
  today: string,
): boolean {
  if (fx === 'on') return true;
  if (fx === 'off') return false;
  if (effectiveMode(config, today) === 'navidad') return true;
  const md = today.slice(5);
  return md >= '12-01' || md <= '01-06';
}
