/**
 * Una lista que vive en más de un sitio (la copia de trabajo de un repertorio
 * de evento, la playlist que se publica en él, el directo que llevan dos
 * personas) sin que un lado borre lo que hizo el otro
 * (`docs/planes/fork-cantoral/15-flujos-playlists-y-directo.md` §3).
 *
 * Se mezcla **a tres bandas**: lo mío, lo suyo y lo que había la última vez
 * que éramos iguales (`base`). Lo que ha cambiado solo un lado, se respeta;
 * si los dos han cambiado el orden, manda el mío. Antes el publicado pisaba
 * la copia cada vez que se abría: el 22/12/2026 las canciones quitadas
 * volvían una y otra vez.
 *
 * Lógica pura. Tests: `__tests__/repertoriosMerge.test.ts`.
 */
import { indexOfTurn } from '@/utils/atrilList';
import { isFilename } from '@/utils/songTitle';
import {
  isBreak,
  isSong,
  type Repertorio,
  type RepertorioItem,
  type RepertorioSongItem,
} from './model';

const same = (a: string[], b: string[]) =>
  a.length === b.length && a.every((k, i) => k === b[i]);

/** Identidad de cada elemento: su archivo, o el título de la pausa. */
export function itemKeys(
  items: { type?: string; filename?: string; title?: string }[],
): string[] {
  const times = new Map<string, number>();
  return items.map((it) => {
    const key =
      it.type === 'break' ? `~${it.title ?? ''}` : (it.filename ?? '');
    const n = (times.get(key) ?? 0) + 1;
    times.set(key, n);
    return n > 1 ? `${key}#${n}` : key;
  });
}

/** Las canciones de una lista en su orden (sin pausas). */
export const songKeys = (items: RepertorioItem[]): string[] =>
  itemKeys(items.filter(isSong));

/** Qué elementos quedan, y en qué orden, tras juntar los dos lados. */
export function mergeKeys(
  mine: string[],
  theirs: string[],
  base: string[],
): string[] {
  if (same(theirs, base) || same(mine, theirs)) return mine;
  if (same(mine, base)) return theirs;
  const inMine = new Set(mine);
  const inTheirs = new Set(theirs);
  const inBase = new Set(base);
  // Fuera lo que quitó cualquiera de los dos (estaba y ya no está en uno).
  const keep = (k: string) =>
    !inBase.has(k) || (inMine.has(k) && inTheirs.has(k));
  const shared = (k: string) =>
    inBase.has(k) && inMine.has(k) && inTheirs.has(k);
  const iMoved = !same(mine.filter(shared), base.filter(shared));
  const [lead, other] = iMoved ? [mine, theirs] : [theirs, mine];
  const out = lead.filter(keep);
  const have = new Set(out);
  // Lo que solo tiene el otro entra detrás de lo que llevaba delante.
  let prev: string | null = null;
  for (const k of other) {
    if (!have.has(k)) {
      if (!keep(k)) continue;
      out.splice(prev === null ? 0 : out.indexOf(prev) + 1, 0, k);
      have.add(k);
    }
    prev = k;
  }
  return out;
}

/**
 * Lo mismo, con los elementos. De los que están en los dos lados se queda el
 * de `prefer` (el mío lleva mi tono; el suyo, su nota del día).
 */
export function mergeItems<M extends object, T extends object>(
  mine: M[],
  theirs: T[],
  base: string[],
  prefer: 'mine' | 'theirs',
): (M | T)[] {
  const keyed = <X extends object>(items: X[]) =>
    new Map(itemKeys(items).map((k, i) => [k, items[i]] as const));
  const m = keyed(mine);
  const t = keyed(theirs);
  return mergeKeys([...m.keys()], [...t.keys()], base).map((k) =>
    prefer === 'mine' ? (m.get(k) ?? t.get(k)!) : (t.get(k) ?? m.get(k)!),
  );
}

/**
 * Deshacer UN cambio (de `before` a `after`) en la lista de ahora: lo que se
 * haya añadido, quitado o cambiado de tono entretanto se queda.
 */
export const undoItems = (
  before: RepertorioItem[],
  after: RepertorioItem[],
  now: RepertorioItem[],
): RepertorioItem[] => mergeItems(before, now, itemKeys(after), 'theirs');

// ─── Editar una lista, canción a canción ─────────────────────────────────────

/** `after: null` = la primera canción. */
export type ItemEdit =
  | { t: 'remove'; filename: string; turn?: number }
  | ({ t: 'move'; filename: string; turn?: number } & After)
  | ({ t: 'insert'; song: RepertorioSongItem } & After);

/**
 * `turn` / `afterTurn`: qué vez, si suena dos veces (`utils/atrilList.ts`). En
 * «mover», la de delante se cuenta sin la que se mueve.
 */
type After = { after: string | null; afterTurn?: number };

/**
 * Aplica una edición por archivo y no por número: las pausas y las canciones
 * que este aparato no tiene en su cantoral (que en el Atril no salen) se
 * quedan en su sitio. Si no cambia nada, la misma lista.
 */
export function editItems(
  items: RepertorioItem[],
  edit: ItemEdit,
): RepertorioItem[] {
  const at = (list: RepertorioItem[], f: string, turn = 0) =>
    indexOfTurn(
      list.map((it) => (isSong(it) ? it : {})),
      f,
      turn,
    );
  const place = (list: RepertorioItem[], song: RepertorioSongItem) => {
    if (edit.t === 'remove') return list;
    const prev =
      edit.after === null ? -1 : at(list, edit.after, edit.afterTurn);
    const first = list.findIndex(isSong);
    // Sin esa canción delante (ya no está): al final.
    const to =
      edit.after === null
        ? Math.max(0, first)
        : prev >= 0
          ? prev + 1
          : list.length;
    return [...list.slice(0, to), song, ...list.slice(to)];
  };
  if (edit.t === 'insert') {
    return at(items, edit.song.filename) >= 0 ? items : place(items, edit.song);
  }
  const from = at(items, edit.filename, edit.turn);
  if (from < 0) return items;
  const rest = items.filter((_, i) => i !== from);
  if (edit.t === 'remove') return rest;
  if (edit.after === edit.filename && at(rest, edit.after) < 0) return items;
  const next = place(rest, items[from] as RepertorioSongItem);
  return next.every((it, i) => it === items[i]) ? items : next;
}

/**
 * La lista con ESTAS canciones y en este orden; cada pausa se queda delante de
 * la canción que tenía detrás (o de la siguiente que siga en la lista).
 */
export function withSongs(
  items: RepertorioItem[],
  songs: RepertorioSongItem[],
): RepertorioItem[] {
  // Por vez, no solo por archivo: la que abre y cierra lleva su pausa cada una.
  const kept = itemKeys(songs);
  const keys = itemKeys(items);
  const stays = new Set(kept);
  const before = new Map<string, RepertorioItem[]>();
  let pending: RepertorioItem[] = [];
  items.forEach((it, i) => {
    if (isBreak(it)) pending.push(it);
    else if (stays.has(keys[i]) && pending.length) {
      before.set(keys[i], pending);
      pending = [];
    }
  });
  return [
    ...songs.flatMap((s, i) => [...(before.get(kept[i]) ?? []), s]),
    ...pending,
  ];
}

/** Pone título a las que no lo traen (o traen el nombre del archivo). */
export function withTitles(
  items: RepertorioItem[],
  titleOf: (filename: string) => string | undefined,
): RepertorioItem[] {
  let changed = false;
  const next = items.map((it) => {
    if (!isSong(it) || (it.title && !isFilename(it.title))) return it;
    const title = titleOf(it.filename);
    if (!title) return it;
    changed = true;
    return { ...it, title };
  });
  return changed ? next : items;
}

/**
 * ¿Es esta lista la guardada? Mismas canciones y en su orden; la guardada
 * puede tener alguna más que este aparato no encuentra en su cantoral.
 */
export function isListOf(items: RepertorioItem[], filenames: string[]) {
  const shown = new Set(filenames);
  return (
    filenames.length > 0 &&
    same(
      items
        .filter(isSong)
        .map((s) => s.filename)
        .filter((f) => shown.has(f)),
      filenames,
    )
  );
}

/** ¿Suenan igual? Mismas canciones, orden, tono, cejilla y partes. */
export function soundsSame(a: Repertorio, b: Repertorio): boolean {
  if (!same(itemKeys(a.items), itemKeys(b.items))) return false;
  const voice = (it: RepertorioItem) =>
    isSong(it)
      ? JSON.stringify([it.transpose ?? 0, it.capo ?? null, it.parts ?? null])
      : '';
  return a.items.every((it, i) => voice(it) === voice(b.items[i]));
}
