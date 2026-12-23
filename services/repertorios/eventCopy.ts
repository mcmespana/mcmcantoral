/**
 * Lo que se toca y se edita al abrir un repertorio de un evento
 * (`15-flujos-playlists-y-directo.md` §3): el publicado es de solo lectura,
 * así que cada aparato trabaja sobre lo suyo.
 *
 *  - En el aparato que lo puso en el evento, **la propia playlist**: lo que
 *    se cambia se publica solo (`sync.ts`).
 *  - En los demás, **una copia de trabajo**, que recuerda lo publicado al
 *    copiarla (`base`) para no perder ni lo tuyo ni lo que se publique luego.
 *
 * Lógica pura. Tests: `__tests__/repertoriosMerge.test.ts`.
 */
import { itemKeys, mergeItems } from './merge';
import {
  isEventCopy,
  isPlaylist,
  keepPlayedVoicing,
  materialize,
  type Repertorio,
  type RepertorioSongItem,
} from './model';
import { publishedIdOf } from './publicar';

type KeyOf = (item: RepertorioSongItem) => string | undefined;

/** La playlist de este aparato que se publica en ese repertorio, si la hay. */
export const ownPlaylistOf = (
  list: Repertorio[],
  pack: Repertorio,
): Repertorio | undefined =>
  list.find(
    (r) =>
      isPlaylist(r) && !!r.published && publishedIdOf(r) === pack.source?.ref,
  );

/** La copia de trabajo de ese repertorio, si ya se ha tocado. */
export const eventCopyOf = (
  list: Repertorio[],
  pack: Repertorio,
): Repertorio | undefined =>
  list.find((r) => isEventCopy(r) && r.source?.ref === pack.source?.ref);

/** El publicado tal cual, listo para tocar (con el tono del día calculado). */
export function freshCopy(pack: Repertorio, keyOf: KeyOf): Repertorio {
  const ready = materialize(pack, keyOf);
  return { ...ready, readOnly: undefined, base: itemKeys(ready.items) };
}

/**
 * La copia de trabajo al día: lo tuyo (canciones quitadas, añadidas u
 * ordenadas, y lo tocado: tono, cejilla, partes) y lo que haya cambiado en el
 * publicado desde la última vez. Una copia de antes, sin `base`, no sabe qué
 * cambió quién: entra el publicado (como siempre) y queda sellada. Si no
 * cambia nada, la misma copia.
 */
export function updatedCopy(
  copy: Repertorio,
  pack: Repertorio,
  keyOf: KeyOf,
): Repertorio {
  const fresh = freshCopy(pack, keyOf);
  const theirs = keepPlayedVoicing(copy.items, fresh.items);
  const items = copy.base
    ? mergeItems(copy.items, theirs, copy.base, 'theirs')
    : theirs;
  const next: Repertorio = {
    ...copy,
    name: fresh.name,
    event: fresh.event,
    date: fresh.date,
    items,
    base: fresh.base,
  };
  return JSON.stringify(next) === JSON.stringify(copy) ? copy : next;
}
