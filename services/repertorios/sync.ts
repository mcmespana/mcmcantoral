/**
 * Llevar las listas del aparato a donde se comparten —el coro (o un código)
 * y el evento— y traer lo que cambien otros
 * (`15-flujos-playlists-y-directo.md` §3). Un solo sitio que habla con la
 * nube: la pantalla de la playlist lo usa cuando se le pide y
 * `components/RepertoriosSync.tsx` lo llama solo tras cada cambio.
 *
 * Qué toca hacer lo decide `share.ts` (puro). Aquí se hace, con plazo: sin
 * conexión Firebase no contesta nunca. Tests: `__tests__/repertoriosSync.test.ts`.
 */
import {
  choirLatestPlaylist,
  fetchChoir,
  removeChoirPlaylist,
  upsertChoirPlaylist,
} from '@/services/choirDirectoryService';
import {
  allocateFreeCode,
  changeCloudPlaylistCode,
  deleteCloudPlaylist,
  fetchCloudPlaylist,
  uploadCloudPlaylist,
  type CloudPlaylist,
} from '@/services/cloudPlaylistService';
import { publishEventPack } from '@/services/eventPacks';
import { importApuntesFrom } from '@/services/apuntes';
import { logTime } from '@/utils/choirHistory';
import { logger } from '@/utils/logger';
import { playlistSignature } from '@/utils/playlistSync';
import { withTimeout } from '@/utils/withTimeout';
import {
  fromShared,
  isPlaylist,
  isSong,
  newId,
  toSelection,
  toShareFields,
  type PlaylistLink,
  type PublishedAs,
  type Repertorio,
} from './model';
import { publishedIdOf } from './publicar';
import { changedByOthers, cloudState, publishedMark, shareRev } from './share';
import type { RepertoriosStore } from './store';

/** Quién sube (el aparato y, si lo ha puesto, su nombre). */
export interface Who {
  deviceId: string;
  name?: string;
}
export interface ChoirRef {
  id: string;
  name: string;
}

export type SyncResult =
  | 'ok'
  /** La ha cambiado otra persona: hay que elegir. */
  | 'conflict'
  | 'offline'
  | 'error'
  /** Ya se estaba haciendo, o no hay nada que hacer. */
  | 'skipped';

/** Lo que se ve de una lista mientras tanto (además de `cloudState`). */
export type SyncPhase = 'busy' | 'offline' | 'conflict' | 'error';
export interface ListSyncStatus {
  cloud?: SyncPhase;
  event?: SyncPhase;
}

const TIMEOUT_MS = 12_000;
const net = <T>(p: Promise<T>) => withTimeout(p, TIMEOUT_MS);

/** Sin conexión (o el plazo agotado) no es un fallo: se reintenta solo. */
function failure(e: unknown, what: string): 'offline' | 'error' {
  const msg = String((e as { message?: string })?.message ?? e);
  if (/timeout|offline|network|disconnected/i.test(msg)) return 'offline';
  logger.warn(`[listas] ${what}`, e);
  return 'error';
}

export class ListSync {
  private status = new Map<string, ListSyncStatus>();
  private listeners = new Set<() => void>();
  private running = new Set<string>();

  constructor(private readonly store: RepertoriosStore) {}

  getStatus = (): ReadonlyMap<string, ListSyncStatus> => this.status;
  subscribe = (l: () => void): (() => void) => {
    this.listeners.add(l);
    return () => {
      this.listeners.delete(l);
    };
  };

  private mark(id: string, where: 'cloud' | 'event', phase?: SyncPhase) {
    const cur = this.status.get(id) ?? {};
    if (cur[where] === phase) return;
    this.status = new Map(this.status).set(id, { ...cur, [where]: phase });
    this.listeners.forEach((l) => l());
  }

  /** Una cosa a la vez por lista y destino. */
  private async once(
    id: string,
    where: 'cloud' | 'event',
    job: () => Promise<SyncResult>,
  ): Promise<SyncResult> {
    const key = `${where}:${id}`;
    if (this.running.has(key)) return 'skipped';
    this.running.add(key);
    this.mark(id, where, 'busy');
    let out: SyncResult;
    try {
      out = await job();
    } catch (e) {
      out = failure(e, where === 'cloud' ? 'subir' : 'publicar');
    }
    this.running.delete(key);
    this.mark(id, where, out === 'ok' || out === 'skipped' ? undefined : out);
    return out;
  }

  // ─── El coro (o un código suelto) ──────────────────────────────────────────

  /**
   * Sube la lista: a su código si ya lo tiene, o a uno nuevo. `choir` la deja
   * en ese coro; `asNew` la sube aparte aunque ya tuviera enlace; `force` pisa
   * lo que haya cambiado otra persona (lo ha elegido quien sube).
   */
  upload(
    id: string,
    who: Who,
    opts: { choir?: ChoirRef; asNew?: boolean; force?: boolean } = {},
  ): Promise<SyncResult> {
    return this.once(id, 'cloud', async () => {
      const rep = this.store.get(id);
      if (!rep || !rep.items.some(isSong)) return 'skipped';
      const link = opts.asNew ? null : (rep.link ?? null);
      let createdAt: number | undefined;
      if (link) {
        const remote = await net(fetchCloudPlaylist(link.code));
        if (
          remote &&
          !opts.force &&
          changedByOthers(link, remote, who.deviceId)
        )
          return 'conflict';
        createdAt = remote?.createdAt;
      }
      const code = link?.code ?? (await net(allocateFreeCode()));
      const choir =
        opts.choir ??
        (link?.choirId
          ? { id: link.choirId, name: link.choirName ?? link.choirId }
          : undefined);
      const songs = toSelection(rep);
      const { items, event, date } = toShareFields(rep);
      const sent = await net(
        uploadCloudPlaylist(code, songs, {
          name: rep.name,
          createdAt,
          items,
          event,
          date,
          choirId: choir?.id,
          choirName: choir?.name,
          by: who.name,
          ownerDeviceId: who.deviceId,
        }),
      );
      const now = sent.updatedAt;
      const loggedAt = logTime(link?.loggedAt, now);
      if (choir) {
        await net(
          upsertChoirPlaylist(
            choir.id,
            {
              code,
              name: rep.name,
              createdAt: createdAt ?? now,
              updatedAt: now,
              songCount: songs.length,
              ...(who.name ? { by: who.name } : {}),
              ownerDeviceId: who.deviceId,
            },
            songs.map((s) => s.filename),
            loggedAt,
          ),
        );
      }
      const next: PlaylistLink = {
        code,
        name: rep.name,
        ...(choir
          ? { choirId: choir.id, choirName: choir.name, loggedAt }
          : {}),
        signature: playlistSignature(songs),
        syncedAt: now,
        owned: true,
        // La huella de lo SUBIDO, no de lo que haya ahora: si se ha tocado
        // mientras subía, queda pendiente otra vez.
        rev: shareRev(rep),
        remoteAt: now,
      };
      this.store.update(id, (r) => ({ ...r, link: next }));
      return 'ok';
    });
  }

  /**
   * ¿La ha cambiado alguien en el coro? Si aquí no hay cambios, entra la suya;
   * si los hay, se pregunta (`conflict`). `force` se queda con la suya.
   */
  pull(
    id: string,
    who: Who,
    opts: { force?: boolean } = {},
  ): Promise<SyncResult> {
    return this.once(id, 'cloud', async () => {
      const rep = this.store.get(id);
      if (!rep?.link) return 'skipped';
      const remote = await net(fetchCloudPlaylist(rep.link.code));
      if (!remote) return 'skipped';
      if (!opts.force && !changedByOthers(rep.link, remote, who.deviceId))
        return 'skipped';
      if (!opts.force && cloudState(rep) !== 'synced') return 'conflict';
      this.take(id, remote);
      return 'ok';
    });
  }

  /** El contenido de la nube, en la lista de aquí. */
  private take(id: string, remote: CloudPlaylist) {
    const theirs = fromShared(remote, {
      id,
      now: Date.now(),
      source: undefined,
    });
    if (!theirs) return;
    this.store.update(id, (r) => ({
      ...r,
      name: theirs.name,
      date: theirs.date ?? r.date,
      items: theirs.items,
    }));
    this.seal(id, remote);
    importApuntesFrom(remote);
  }

  /** Lo que hay ahora aquí es exactamente lo de la nube. */
  private seal(id: string, remote: CloudPlaylist) {
    this.store.update(id, (r) =>
      r.link
        ? {
            ...r,
            link: {
              ...r.link,
              name: r.name,
              signature: playlistSignature(toSelection(r)),
              rev: shareRev(r),
              syncedAt: Date.now(),
              remoteAt: remote.updatedAt,
            },
          }
        : r,
    );
  }

  /**
   * Trae la de un código como playlist NUEVA (la que tenías no se toca). Si ya
   * está aquí y no se ha cambiado —o es la que subió este aparato—, esa
   * misma, al día: sin dos iguales. Lanza un error en castellano si no existe.
   */
  async importCode(
    code: string,
    who: Who,
    hint: { name?: string; choir?: ChoirRef } = {},
  ): Promise<Repertorio> {
    const have = this.store
      .getState()
      .list.find(
        (r) =>
          isPlaylist(r) &&
          r.link?.code === code &&
          (r.link.owned || cloudState(r) === 'synced'),
      );
    if (have) {
      await this.pull(have.id, who);
      this.store.setActive(have.id);
      return this.store.get(have.id)!;
    }
    const data = await net(fetchCloudPlaylist(code));
    if (!data) throw new Error('No existe ese código. ¿Está bien escrito?');
    const now = Date.now();
    const rep = fromShared(data, {
      id: newId(now),
      now,
      source: { kind: 'cloud', ref: code },
      name: hint.name ?? data.name ?? `Playlist ${code}`,
    });
    if (!rep) throw new Error('Esa playlist está vacía');
    const choirId = hint.choir?.id ?? data.choirId;
    const choirName = hint.choir?.name ?? data.choirName;
    const created = this.store.create({
      ...rep,
      link: {
        code,
        ...(choirId ? { choirId, choirName } : {}),
        signature: '',
        syncedAt: now,
        owned: !!data.ownerDeviceId && data.ownerDeviceId === who.deviceId,
      },
    });
    this.seal(created.id, data);
    importApuntesFrom(data);
    return this.store.get(created.id)!;
  }

  /** Le pone otro código (y lo cambia en su coro). Errores en castellano. */
  async changeCode(id: string, code: string): Promise<void> {
    const link = this.store.get(id)?.link;
    if (!link || link.code === code) return;
    const moved = await net(changeCloudPlaylistCode(link.code, code));
    this.store.update(id, (r) =>
      r.link
        ? { ...r, link: { ...r.link, code, remoteAt: moved.updatedAt } }
        : r,
    );
    if (!link.choirId) return;
    const rep = this.store.get(id)!;
    const files = toSelection(rep).map((s) => s.filename);
    await net(
      upsertChoirPlaylist(
        link.choirId,
        {
          code,
          name: rep.name,
          createdAt: moved.createdAt,
          updatedAt: moved.updatedAt,
          songCount: files.length,
          ...(moved.by ? { by: moved.by } : {}),
          ...(moved.ownerDeviceId
            ? { ownerDeviceId: moved.ownerDeviceId }
            : {}),
        },
        files,
        link.loggedAt,
      ),
    );
    await net(removeChoirPlaylist(link.choirId, link.code));
  }

  /** La quita del coro y de la nube. La de aquí se queda como está. */
  async takeDown(id: string): Promise<void> {
    const link = this.store.get(id)?.link;
    if (!link) return;
    await net(deleteCloudPlaylist(link.code));
    if (link.choirId) await net(removeChoirPlaylist(link.choirId, link.code));
    this.store.update(id, (r) => ({ ...r, link: null }));
  }

  /** La última de un coro (el enlace fijo `?coro=`). */
  async importLatest(choirId: string, who: Who): Promise<Repertorio> {
    const choir = await net(fetchChoir(choirId));
    if (!choir) throw new Error('Ese coro ya no existe');
    const latest = choirLatestPlaylist(choir);
    if (!latest) throw new Error(`«${choir.name}» aún no tiene playlists`);
    return this.importCode(latest.code, who, {
      name: latest.name,
      choir: { id: choir.id, name: choir.name },
    });
  }

  // ─── El evento ─────────────────────────────────────────────────────────────

  /**
   * Publica un repertorio en el evento. Con `target` (la playlist se pone en
   * el evento desde este aparato) queda enlazada y los cambios siguientes se
   * publican solos.
   */
  publish(
    id: string,
    pack: Record<string, unknown>,
    to: { choirId: string; ref?: string },
    target?: Omit<PublishedAs, 'choirId' | 'rev' | 'keys'>,
  ): Promise<SyncResult> {
    return this.once(id, 'event', async () => {
      const rep = this.store.get(id);
      if (!rep) return 'skipped';
      const link = target ?? rep.published;
      const mark = (m: { rev: string; keys: string[] }) =>
        this.store.update(id, (r) => ({
          ...r,
          published: { ...(r.published ?? link!), choirId: to.choirId, ...m },
        }));
      // Enlazada desde ya, pero «sin confirmar» (`rev` vacío) hasta que la
      // nube la tenga: si se cierra la app antes, se vuelve a publicar.
      if (target) mark({ rev: '', keys: [] });
      const res = await publishEventPack(
        to.choirId,
        to.ref ?? publishedIdOf(rep),
        pack,
        link ? () => mark(publishedMark(pack)) : undefined,
      );
      return res === 'saved' ? 'ok' : 'offline';
    });
  }
}
