/**
 * Conversiones puras del directo (sin React): entre la canción del protocolo
 * y el `current` de siempre (el que lee MCM App), del repertorio guardado al
 * del directo, y la edición del repertorio en marcha (`utils/atrilList.ts`).
 * `contexts/LiveContext.tsx` las usa y las reexporta.
 */
import type { ChoirCurrentSong } from '@/services/choirSessionService';
import type { SelectedSong } from '@/contexts/SelectedSongsContext';
import {
  contentHash,
  type LiveRepertorioItem,
  type LiveSong,
  type LiveState,
} from '@/services/live/protocol';
import { isSong, type Repertorio } from '@/services/repertorios';
import { editList, type ListEdit } from '@/utils/atrilList';

/** La clave del directo dentro de `sessionId` (`<clave>-<instante>`). */
export function keyOfSessionId(sessionId: string | undefined): string | null {
  if (!sessionId) return null;
  const i = sessionId.lastIndexOf('-');
  return i > 0 ? sessionId.slice(0, i) : null;
}

/** Una promesa con plazo (la nube sin internet no contesta nunca). */
export function withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const t = setTimeout(() => reject(new Error('timeout')), ms);
    p.then(
      (v) => {
        clearTimeout(t);
        resolve(v);
      },
      (e) => {
        clearTimeout(t);
        reject(e);
      },
    );
  });
}

/** La canción del protocolo con la forma de `current` de siempre. */
export function liveSongToCurrent(
  song: LiveSong,
  at: number,
): ChoirCurrentSong {
  return {
    filename: song.filename,
    transpose: song.transpose ?? 0,
    capoOverride: song.capoOverride ?? null,
    updatedAt: at,
    title: song.title,
    author: song.author,
    songKey: song.key,
    capo: song.capo,
    content: song.content,
    firebaseCategory: song.category || undefined,
    ...(song.parts ? { parts: song.parts } : {}),
  };
}

/** `current` de siempre → canción del protocolo (con su huella). */
export function currentToLiveSong(
  c: Omit<ChoirCurrentSong, 'updatedAt'>,
): LiveSong {
  return {
    category: c.firebaseCategory ?? '',
    filename: c.filename,
    contentHash: contentHash(c.content),
    title: c.title,
    author: c.author,
    key: c.songKey,
    capo: c.capo,
    content: c.content,
    transpose: c.transpose,
    capoOverride: c.capoOverride ?? null,
    ...(c.parts ? { parts: c.parts } : {}),
  };
}

export function repertorioToLive(rep: Repertorio): LiveState['repertorio'] {
  return {
    id: rep.id,
    name: rep.name,
    items: rep.items.filter(isSong).map((s) => ({
      category: s.category,
      filename: s.filename,
      title: s.title,
      transpose: s.transpose,
      capo: s.capo,
      parts: s.parts,
      notes: s.notes,
    })),
  };
}

/**
 * El repertorio del directo tras una edición en marcha, con la canción que
 * suena en su sitio nuevo. `null` si no cambia nada.
 */
export function editedRepertorio(
  state: LiveState,
  edit: ListEdit<LiveRepertorioItem>,
): Pick<LiveState, 'repertorio' | 'index'> | null {
  const { list: items, pos } = editList(
    state.repertorio.items,
    { current: state.index, anchor: -1 },
    edit,
  );
  if (items === state.repertorio.items) return null;
  return { repertorio: { ...state.repertorio, items }, index: pos.current };
}

/**
 * Quien dirige cambia el tono, la cejilla o lo de un instrumento de una
 * canción: se guarda en su repertorio, y el del directo lo copia para que la
 * Lista de quien sigue (y quien va por libre) diga lo mismo. `null` si ya
 * coinciden.
 */
export function liveVoicingFrom(
  live: LiveState['repertorio'],
  rep: Repertorio,
): LiveState['repertorio'] | null {
  const byFile = new Map(
    rep.items.filter(isSong).map((s) => [s.filename, s] as const),
  );
  const num = (v: number | null | undefined) => v ?? 0;
  const json = (v: unknown) => JSON.stringify(v ?? null);
  let changed = false;
  const items = live.items.map((it) => {
    const s = byFile.get(it.filename);
    if (!s) return it;
    if (
      num(it.transpose) === num(s.transpose) &&
      (it.capo ?? null) === (s.capo ?? null) &&
      json(it.parts) === json(s.parts)
    )
      return it;
    changed = true;
    return { ...it, transpose: s.transpose, capo: s.capo, parts: s.parts };
  });
  return changed ? { ...live, items } : null;
}

/** El repertorio como la playlist del coro (la que lee MCM App). */
export function repertorioPlaylist(
  items: LiveRepertorioItem[],
  now: number,
): SelectedSong[] {
  return items.map((it, order) => ({
    filename: it.filename,
    transpose: it.transpose ?? 0,
    capoOverride: it.capo ?? null,
    order,
    categoryHint: it.category || undefined,
    addedAt: now + order,
  }));
}
