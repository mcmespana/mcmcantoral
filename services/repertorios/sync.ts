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
import {
  changedByOthers,
  cloudState,
  codeReused,
  publishedMark,
  shareRev,
} from './share';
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
  /** Lo que está en marcha, por destino y lista. */
  private running = new Map<string, Promise<unknown>>();
  /** Las que esperan turno sin que nadie las haya pedido. */
  private queued = new Set<string>();
  /** Cuántas veces se ha soltado cada lista (`release`). */
  private releases = new Map<string, number>();
  /** Lo último publicado desde aquí que la nube aún no ha confirmado. */
  private sent = new Map<string, ReturnType<typeof publishedMark>>();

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

  /** De una en una por lista y destino: espera a la que esté en marcha. */
  private async inTurn<T>(
    id: string,
    where: 'cloud' | 'event',
    job: () => Promise<T>,
  ): Promise<T> {
    const key = `${where}:${id}`;
    while (this.running.has(key))
      await this.running.get(key)!.catch(() => undefined);
    const mine = job();
    this.running.set(key, mine);
    try {
      return await mine;
    } finally {
      this.running.delete(key);
    }
  }

  /**
   * Lo mismo, contando cómo va. `auto` (nadie lo ha pedido) no se amontona:
   * basta una en la cola, que llevará lo último. `quiet` no se enseña.
   */
  private async once(
    id: string,
    where: 'cloud' | 'event',
    job: () => Promise<SyncResult>,
    { auto, quiet }: { auto?: boolean; quiet?: boolean } = {},
  ): Promise<SyncResult> {
    const key = `${where}:${id}`;
    if (auto && this.running.has(key)) {
      // Lo que se publica ya viene hecho (`pack`) y en la cola envejece: eso lo
      // hará la siguiente vuelta, al confirmarse la que va.
      if (where === 'event' || this.queued.has(key)) return 'skipped';
      this.queued.add(key);
    }
    return this.inTurn(id, where, async () => {
      this.queued.delete(key);
      if (!quiet) this.mark(id, where, 'busy');
      let out: SyncResult;
      try {
        out = await job();
      } catch (e) {
        out = failure(e, where === 'cloud' ? 'subir' : 'publicar');
      }
      this.mark(id, where, out === 'ok' || out === 'skipped' ? undefined : out);
      return out;
    });
  }

  /**
   * La lista deja de ser la del coro o la del evento (se vacía, se le pone
   * otra misa, se quita): ellos se quedan con la suya. Siempre por aquí y no
   * con un `link: null` a mano: lo que estuviera subiendo en ese momento la
   * volvería a enganchar al acabar, y la siguiente lista pisaría la de todos.
   */
  release(
    id: string,
    from: { cloud?: boolean; event?: boolean },
    change: (r: Repertorio) => Repertorio = (r) => r,
  ): void {
    for (const where of ['cloud', 'event'] as const)
      if (from[where])
        this.releases.set(`${where}:${id}`, this.epoch(id, where) + 1);
    if (from.event) this.sent.delete(id);
    this.store.update(id, (r) => ({
      ...change(r),
      ...(from.cloud ? { link: null } : {}),
      ...(from.event ? { published: null } : {}),
    }));
  }
  private epoch = (id: string, where: 'cloud' | 'event') =>
    this.releases.get(`${where}:${id}`) ?? 0;

  // ─── El coro (o un código suelto) ──────────────────────────────────────────

  /**
   * Sube la lista: a su código si ya lo tiene, o a uno nuevo. `choir` la deja
   * en ese coro; `asNew` la sube aparte aunque ya tuviera enlace; `into`, en el
   * sitio de otra del coro; `force` pisa lo que haya cambiado otra persona (lo
   * ha elegido quien sube).
   */
  upload(
    id: string,
    who: Who,
    opts: {
      choir?: ChoirRef;
      asNew?: boolean;
      into?: string;
      force?: boolean;
      auto?: boolean;
    } = {},
  ): Promise<SyncResult> {
    const job = async (): Promise<SyncResult> => {
      const rep = this.store.get(id);
      if (!rep || !rep.items.some(isSong)) return 'skipped';
      if (opts.auto && cloudState(rep) !== 'push') return 'skipped';
      const epoch = this.epoch(id, 'cloud');
      const was = rep.link?.code;
      const link = opts.asNew || opts.into ? null : (rep.link ?? null);
      const known = opts.into ?? link?.code;
      let createdAt: number | undefined;
      if (known) {
        const remote = await net(fetchCloudPlaylist(known));
        if (
          remote &&
          link &&
          !opts.force &&
          changedByOthers(link, remote, who.deviceId)
        )
          return 'conflict';
        createdAt = remote?.createdAt;
      }
      const code = known ?? (await net(allocateFreeCode()));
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
      // Si mientras subía se ha soltado o se le ha cambiado el código, ya no
      // es esa: no se vuelve a enganchar.
      if (
        this.epoch(id, 'cloud') !== epoch ||
        this.store.get(id)?.link?.code !== was
      )
        return 'ok';
      this.store.update(id, (r) => ({ ...r, link: next }));
      // Un código, una lista: la que estuviera antes en él se queda aquí, suelta
      // (si no, al abrirla se traería esta encima).
      for (const other of this.store.getState().list)
        if (other.id !== id && other.link?.code === code)
          this.release(other.id, { cloud: true });
      return 'ok';
    };
    return this.once(id, 'cloud', job, { auto: opts.auto });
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
    const job = async (): Promise<SyncResult> => {
      const code = this.store.get(id)?.link?.code;
      if (!code) return 'skipped';
      const remote = await net(fetchCloudPlaylist(code));
      // Con la lista de AHORA: mientras contestaba la nube se ha podido tocar.
      const rep = this.store.get(id);
      if (!remote || rep?.link?.code !== code) return 'skipped';
      if (!opts.force && !changedByOthers(rep.link, remote, who.deviceId))
        return 'skipped';
      if (!opts.force && cloudState(rep) !== 'synced') return 'conflict';
      this.take(id, remote);
      return 'ok';
    };
    return this.once(id, 'cloud', job, { quiet: !opts.force });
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
  changeCode(id: string, code: string): Promise<void> {
    return this.inTurn(id, 'cloud', () => this.moveTo(id, code));
  }
  private async moveTo(id: string, code: string): Promise<void> {
    const link = this.store.get(id)?.link;
    if (!link || link.code === code) return;
    const moved = await net(changeCloudPlaylistCode(link.code, code));
    this.store.update(id, (r) =>
      r.link?.code === link.code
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

  /**
   * La quita del coro y de la nube. La de aquí se queda como está, y la de
   * otros que ahora viva en el mismo código, también.
   */
  takeDown(id: string, who?: Who): Promise<void> {
    // Después de lo que esté subiendo: si no, la volvería a poner.
    return this.inTurn(id, 'cloud', async () => {
      const link = this.store.get(id)?.link;
      if (!link) return;
      const remote = await net(fetchCloudPlaylist(link.code));
      const taken = !!remote && codeReused(link, remote, who?.deviceId);
      if (!taken) await net(deleteCloudPlaylist(link.code));
      if (link.choirId && !(taken && remote.choirId === link.choirId))
        await net(removeChoirPlaylist(link.choirId, link.code));
      if (this.store.get(id)?.link?.code === link.code)
        this.release(id, { cloud: true });
    });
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
    to: { choirId: string; ref?: string; auto?: boolean },
    target?: Omit<PublishedAs, 'choirId' | 'rev' | 'keys'>,
  ): Promise<SyncResult> {
    const job = async (): Promise<SyncResult> => {
      const rep = this.store.get(id);
      if (!rep) return 'skipped';
      const epoch = this.epoch(id, 'event');
      // Enlazada desde ya, pero «sin confirmar» (`rev` vacío) hasta que la
      // nube la tenga: si se cierra la app antes, se vuelve a publicar.
      if (target)
        this.store.update(id, (r) => ({
          ...r,
          published: { ...target, choirId: to.choirId, rev: '', keys: [] },
        }));
      const linked = !!target || !!rep.published;
      const mark = publishedMark(pack);
      const saved = () => {
        if (this.sent.get(id) === mark) this.sent.delete(id);
        // Si mientras tanto se ha soltado del evento, ya no es la de todos.
        if (this.epoch(id, 'event') !== epoch) return;
        this.store.update(id, (r) =>
          r.published ? { ...r, published: { ...r.published, ...mark } } : r,
        );
      };
      if (linked) this.sent.set(id, mark);
      try {
        const res = await publishEventPack(
          to.choirId,
          to.ref ?? publishedIdOf(rep),
          pack,
          linked ? saved : undefined,
        );
        return res === 'saved' ? 'ok' : 'offline';
      } catch (e) {
        if (this.sent.get(id) === mark) this.sent.delete(id);
        throw e;
      }
    };
    return this.once(id, 'event', job, { auto: to.auto });
  }

  /**
   * Lo publicado desde aquí que está de camino. Firebase ya lo enseña en este
   * aparato como si estuviera: sin esto parecería que lo ha puesto otra persona.
   */
  unconfirmed = (id: string) => this.sent.get(id);
}
