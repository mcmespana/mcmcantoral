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
import { itemKeys, mergeItems, soundsSame } from './merge';
import {
  isEventCopy,
  isPlaylist,
  keepPlayedVoicing,
  materialize,
  type Repertorio,
  type RepertorioSongItem,
} from './model';
import { publishedIdOf, toEventPack } from './publicar';
import { packRev } from './share';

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

/** ¿Lo de aquí (tu copia) suena igual que lo publicado? */
export const sameAsPublished = (
  mine: Repertorio,
  pack: Repertorio,
  keyOf: KeyOf,
): boolean => soundsSame(mine, freshCopy(pack, keyOf));

/**
 * «Guardar para todos»: tu copia con el formato del publicado, en su mismo
 * sitio (evento, orden, hora). Uno puesto desde la app se cambia tal cual; de
 * uno del cantoral, que la app no puede escribir, se publica **encima** su
 * versión nueva (`over`), que vale mientras el del cantoral no cambie
 * (`publishedPacks`).
 */
export function overridePack(
  mine: Repertorio,
  pack: Repertorio,
  keyOf: KeyOf,
): Record<string, unknown> {
  const next = toEventPack(
    mine,
    {
      eventId: pack.eventId ?? '',
      eventTitle: pack.eventTitle ?? '',
      year: pack.year ?? null,
      place: pack.place,
      choir: pack.choir,
    },
    keyOf,
  );
  return JSON.parse(
    JSON.stringify({
      ...next,
      title: pack.name,
      event: pack.event,
      eventId: pack.eventId,
      eventTitle: pack.eventTitle,
      order: pack.order,
      date: pack.date,
      start: pack.start,
      targetMinutes: pack.targetMinutes,
      fromApp: pack.fromApp,
      over: pack.fromApp ? undefined : (pack.over ?? packRev(pack)),
    }),
  );
}

/**
 * Los repertorios de evento de todos: los del cantoral (`songs/packs`) y los
 * del coro publicados desde la app. Con el mismo id manda el del cantoral,
 * salvo que lo de la app sea un cambio hecho encima de ÉL (`over`): si el
 * cantoral lo ha publicado de nuevo después, vuelve a mandar.
 */
export function publishedPacks(
  cantoral: Record<string, unknown> | null,
  fromApp: Record<string, unknown>,
): Record<string, unknown> {
  const out: Record<string, unknown> = { ...fromApp, ...(cantoral ?? {}) };
  for (const id of Object.keys(fromApp)) {
    const theirs = cantoral?.[id];
    const mine = fromApp[id] as { over?: unknown } | null;
    if (!theirs || typeof mine?.over !== 'string') continue;
    if (packRev(theirs as Record<string, unknown>) === mine.over)
      out[id] = mine;
  }
  return out;
}
