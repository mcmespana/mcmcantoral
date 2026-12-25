/**
 * Lo que decide si una lista compartida está al día y hacia dónde va el
 * cambio (`15-flujos-playlists-y-directo.md` §3). Lógica pura; lo que habla
 * con la nube está en `services/repertorios/sync.ts`. Tests:
 * `__tests__/repertoriosSync.test.ts`.
 */
import { playlistSignature } from '@/utils/playlistSync';
import { itemKeys } from './merge';
import {
  isSong,
  parsePacks,
  toSelection,
  toShareFields,
  type Repertorio,
} from './model';

/** Huella corta y estable (djb2) de un texto. */
export function hash(text: string): string {
  let h = 5381;
  for (let i = 0; i < text.length; i++)
    h = ((h << 5) + h + text.charCodeAt(i)) | 0;
  return `${text.length.toString(36)}-${(h >>> 0).toString(36)}`;
}

/** Claves en orden: Firebase devuelve los objetos ordenados a su manera. */
export function stable(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(stable).join(',')}]`;
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    return `{${Object.keys(o)
      .filter((k) => o[k] !== undefined)
      .sort()
      .map((k) => `${k}:${stable(o[k])}`)
      .join(',')}}`;
  }
  return JSON.stringify(v) ?? 'null';
}

/** Todo lo que se sube de una playlist: canciones, tonos, pausas, notas, nombre. */
export function shareRev(rep: Repertorio): string {
  const { items, name, event, date } = toShareFields(rep);
  return hash(stable({ items, name, event, date }));
}

/** Lo que se publica de un repertorio de evento (en el formato de `songs/packs`). */
export function packRev(pack: Record<string, unknown> | Repertorio): string {
  const rep = 'items' in pack && 'source' in pack ? pack : null;
  const p = rep
    ? (rep as Repertorio)
    : (parsePacks({ x: pack })[0] ?? { name: '', items: [] });
  return hash(stable({ name: p.name, date: p.date, items: p.items }));
}

export type CloudState =
  /** Solo en este aparato. */
  | 'local'
  /** Al día. */
  | 'synced'
  /** Hay cambios míos y suben solos. */
  | 'push'
  /** Hay cambios míos, pero subirlos lo tengo que pedir yo. */
  | 'manual';

/** Cómo está una playlist respecto de su copia en la nube (sin mirarla). */
export function cloudState(rep: Repertorio): CloudState {
  const { link } = rep;
  if (!link) return 'local';
  if (link.rev) {
    if (link.rev === shareRev(rep)) return 'synced';
    // Una lista vacía nunca pisa la del coro: sería perderla para todos.
    return link.owned && rep.items.some(isSong) ? 'push' : 'manual';
  }
  return link.signature === playlistSignature(toSelection(rep))
    ? 'synced'
    : 'manual';
}

/** ¿La de la nube es otra que la que subí o me traje? */
export function changedByOthers(
  link: NonNullable<Repertorio['link']>,
  remote: { updatedAt?: number; ownerDeviceId?: string },
  deviceId: string,
): boolean {
  // Quien sube deja su aparato apuntado: si fue este, no la ha cambiado nadie
  // (la subida se cortó a medias y aquí no consta la hora).
  if (remote.ownerDeviceId === deviceId) return false;
  if (link.remoteAt !== undefined) return remote.updatedAt !== link.remoteAt;
  return (
    remote.ownerDeviceId !== deviceId && (remote.updatedAt ?? 0) > link.syncedAt
  );
}

/**
 * ¿Vive ya OTRA lista en el código de esta? Los códigos caducan y se vuelven a
 * dar: será de otro coro, o estrenada después de lo último que se supo de la
 * mía (volver a subir una conserva su `createdAt`).
 */
export function codeReused(
  link: NonNullable<Repertorio['link']>,
  remote: { createdAt?: number; choirId?: string; ownerDeviceId?: string },
  deviceId?: string,
): boolean {
  if (deviceId && remote.ownerDeviceId === deviceId) return false;
  if (remote.choirId && remote.choirId !== link.choirId) return true;
  return (remote.createdAt ?? 0) > (link.remoteAt ?? link.syncedAt);
}

export type EventSync = 'none' | 'synced' | 'push' | 'pull' | 'merge';

/**
 * Una playlist puesta en un evento frente a lo que hay publicado: `local` es
 * lo que se publicaría ahora y `remote` lo que hay. Si no hay nada
 * publicado (alguien lo ha quitado, o aún no ha llegado), no se hace nada;
 * salvo que lo mío no llegara a salir nunca (`syncedRev` vacío).
 */
export function eventSync(
  syncedRev: string,
  local: string,
  remote: string | null,
): EventSync {
  if (local === remote) return 'synced';
  if (!syncedRev) return 'push';
  if (remote === null) return 'none';
  if (remote === syncedRev) return 'push';
  if (local === syncedRev) return 'pull';
  return 'merge';
}

/** Lo que se recuerda al publicar. */
export const publishedMark = (pack: Record<string, unknown>) => ({
  rev: packRev(pack),
  keys: itemKeys((pack.items as { type?: string }[] | undefined) ?? []),
});
