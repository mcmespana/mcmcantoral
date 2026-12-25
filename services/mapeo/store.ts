/**
 * Almacén de los mapeos de direcciones: **sin red primero**, igual que el de
 * los montajes (`services/montaje/store.ts`), porque en el escenario la
 * cobertura va y viene.
 *
 * - Copia en ficheros (`indice.json`, `<id>.json`): se abre al momento.
 * - Cada marca o cambio entra en una **cola** guardada en el disco y se ve ya;
 *   con conexión se manda en una escritura de varias rutas.
 * - Lo que se ve = lo último de Firebase + la cola encima.
 * - Gana el último: una marca de la cola más vieja (por su `at`) que la que
 *   ya hay en Firebase no se manda.
 * - `synced`: el índice ya ha llegado de Firebase en esta sesión (la semilla
 *   de Villancicos espera a esto para no crear dos veces).
 *
 * Disco, Firebase y reloj por constructor (`__tests__/mapeoStore.test.ts`).
 */
import { logger } from '@/utils/logger';
import type { CatalogFiles } from '@/services/catalog/filesTypes';
import {
  clavesFirebase,
  getIn,
  parseIndex,
  parseMapeo,
  progreso,
  setIn,
  type Change,
  type Mapeo,
  type MapeoMeta,
} from './model';

export interface MapeoRemote {
  watchIndex(cb: (raw: unknown) => void): () => void;
  watchDoc(id: string, cb: (raw: unknown) => void): () => void;
  watchConnected(cb: (connected: boolean) => void): () => void;
  /** Escritura de varias rutas de una vez, relativas a `tecnica/mapeos/`. */
  write(updates: Record<string, unknown>): Promise<void>;
}

interface Op extends Change {
  op: string;
  at: number;
}

export interface MapeosState {
  ready: boolean;
  online: boolean;
  /** El índice ya llegó de Firebase en esta sesión. */
  synced: boolean;
  pending: number;
  version: number;
}

export interface MapeoStoreDeps {
  files: CatalogFiles;
  remote: MapeoRemote;
  now?: () => number;
  retryMs?: number;
}

const INDEX = 'indice.json';
const QUEUE = 'cola.json';
const fileOf = (id: string) => `${id.replace(/[^a-zA-Z0-9_-]/g, '_')}.json`;

export class MapeoStore {
  private state: MapeosState = {
    ready: false,
    online: false,
    synced: false,
    pending: 0,
    version: 0,
  };
  private listeners = new Set<() => void>();
  private initPromise: Promise<void> | null = null;
  private indexRaw: unknown = null;
  private docs = new Map<string, unknown>();
  private queue: Op[] = [];
  private watchers = new Map<string, { n: number; off: () => void }>();
  /** Los abiertos cuya copia ha llegado del servidor desde que hay conexión. */
  private alDia = new Set<string>();
  /** Escuchas de un momento, de los que no están abiertos (`refrescar`). */
  private sueltos: (() => void)[] = [];
  private flushing = false;
  private retry: ReturnType<typeof setTimeout> | null = null;
  private seq = 0;
  private writes: Promise<void> = Promise.resolve();
  private cache = new Map<string, { version: number; value: unknown }>();
  private readonly deps: Required<MapeoStoreDeps>;

  constructor(deps: MapeoStoreDeps) {
    this.deps = { now: () => Date.now(), retryMs: 10_000, ...deps };
  }

  getState = (): MapeosState => this.state;

  subscribe = (l: () => void): (() => void) => {
    this.listeners.add(l);
    return () => {
      this.listeners.delete(l);
    };
  };

  private bump(patch: Partial<MapeosState> = {}) {
    this.state = {
      ...this.state,
      pending: this.queue.length,
      ...patch,
      version: this.state.version + 1,
    };
    this.listeners.forEach((l) => l());
  }

  init(): Promise<void> {
    if (!this.initPromise) this.initPromise = this.load();
    return this.initPromise;
  }

  private async load() {
    const { files, remote } = this.deps;
    try {
      const [index, queue] = await Promise.all([
        files.read(INDEX),
        files.read(QUEUE),
      ]);
      if (index) this.indexRaw = JSON.parse(index);
      if (queue) {
        const q = JSON.parse(queue);
        if (Array.isArray(q)) this.queue = q;
      }
    } catch (e) {
      logger.warn('[mapeos] copia local ilegible', e);
    }
    this.bump({ ready: true });
    remote.watchIndex((raw) => {
      this.indexRaw = raw;
      this.save(INDEX, raw);
      this.bump({ synced: true });
    });
    remote.watchConnected((online) => {
      // Lo que otros hicieron mientras no había red aún no ha llegado.
      this.alDia.clear();
      this.bump({ online });
      if (online) void this.flush();
    });
  }

  // ─── Lectura ─────────────────────────────────────────────────────────────

  private memo<T>(key: string, make: () => T): T {
    const hit = this.cache.get(key);
    if (hit && hit.version === this.state.version) return hit.value as T;
    const value = make();
    this.cache.set(key, { version: this.state.version, value });
    return value;
  }

  index(): ReturnType<typeof parseIndex> {
    return this.memo('index', () => {
      let raw = this.indexRaw;
      for (const op of this.queue) {
        if (op.scope === 'lista')
          raw = setIn(raw, [op.id, ...op.path], op.value);
      }
      return parseIndex(raw);
    });
  }

  meta(id: string): MapeoMeta | null {
    const { active, archived } = this.index();
    return [...active, ...archived].find((m) => m.id === id) ?? null;
  }

  /** Los mapeos de un montaje. */
  deMontaje(montajeId: string): MapeoMeta[] {
    return this.memo(`dm:${montajeId}`, () => {
      const { active, archived } = this.index();
      return [...active, ...archived].filter((m) => m.montaje === montajeId);
    });
  }

  mapeo(id: string): Mapeo | null {
    return this.memo(`m:${id}`, () => {
      let raw = this.docs.get(id);
      let touched = raw !== undefined;
      for (const op of this.queue) {
        if (op.scope === 'datos' && op.id === id) {
          raw = setIn(raw, op.path, op.value);
          touched = true;
        }
      }
      return touched ? parseMapeo(id, raw) : null;
    });
  }

  open(id: string): () => void {
    const w = this.watchers.get(id);
    if (w) {
      w.n += 1;
    } else {
      void this.deps.files.read(fileOf(id)).then(
        (text) => {
          if (text && !this.docs.has(id)) {
            this.docs.set(id, JSON.parse(text));
            this.bump();
          }
        },
        () => {},
      );
      this.watchers.set(id, { n: 1, off: this.escuchar(id) });
    }
    return () => {
      const cur = this.watchers.get(id);
      if (!cur) return;
      cur.n -= 1;
      if (cur.n <= 0) {
        cur.off();
        this.watchers.delete(id);
        this.alDia.delete(id);
      }
    };
  }

  private escuchar(id: string, alLlegar?: (raw: unknown) => void): () => void {
    return this.deps.remote.watchDoc(id, (raw) => {
      this.docs.set(id, raw ?? {});
      this.save(fileOf(id), raw ?? {});
      if (this.watchers.has(id)) this.alDia.add(id);
      this.bump();
      alLlegar?.(raw);
    });
  }

  /**
   * Traer del servidor lo que va a tocar la cola: al volver la red, la copia
   * es la de antes del corte y con ella ni se sabe si otro ha marcado
   * después ni cuánto hay hecho. Volver a escuchar lo pide de nuevo (un
   * `get` de Firebase devolvería la copia vieja). Devuelve los que ya valen;
   * si uno no contesta en `retryMs`, se sigue sin él.
   */
  private async refrescar(): Promise<Set<string>> {
    const ids = new Set<string>();
    const enteros = new Set<string>();
    for (const op of this.queue) {
      if (!op.path.length) enteros.add(op.id);
      if (op.scope === 'datos') ids.add(op.id);
    }
    const listos = new Set<string>();
    await Promise.all(
      [...ids].map((id) => {
        // Recién creado (o borrado): está entero en la cola.
        if (this.alDia.has(id) || enteros.has(id)) {
          listos.add(id);
          return undefined;
        }
        return new Promise<void>((resolve) => {
          const timer = setTimeout(resolve, this.deps.retryMs);
          const llega = (raw: unknown) => {
            if (raw) listos.add(id);
            clearTimeout(timer);
            resolve();
          };
          const abierto = this.watchers.get(id);
          if (abierto) {
            abierto.off();
            abierto.off = this.escuchar(id, llega);
          } else {
            const off = this.escuchar(id, llega);
            this.sueltos.push(off);
          }
        });
      }),
    );
    this.sueltos.splice(0).forEach((off) => off());
    return listos;
  }

  /**
   * Lo mandado, también en la copia de los que están cerrados: nadie los
   * escucha, y al abrirlos otra vez sin red saldrían sin esos cambios.
   */
  private guardarMandado(ops: Op[]) {
    const ids = new Set<string>();
    for (const op of ops) {
      if (op.scope !== 'datos' || this.watchers.has(op.id)) continue;
      if (op.path.length && !this.docs.has(op.id)) continue;
      this.docs.set(
        op.id,
        setIn(this.docs.get(op.id), op.path, op.value) ?? {},
      );
      ids.add(op.id);
    }
    for (const id of ids) this.save(fileOf(id), this.docs.get(id));
  }

  // ─── Escritura ───────────────────────────────────────────────────────────

  apply(changes: Change[]): void {
    if (!changes.length) return;
    const at = this.deps.now();
    for (const c of changes) {
      this.seq += 1;
      this.queue.push({ ...c, op: `${at.toString(36)}-${this.seq}`, at });
    }
    this.save(QUEUE, this.queue);
    this.bump();
    void this.flush();
  }

  private save(name: string, value: unknown) {
    const text = JSON.stringify(value ?? null);
    this.writes = this.writes
      .then(() => this.deps.files.write(name, text))
      .catch((e) => logger.warn(`[mapeos] no se pudo guardar ${name}`, e));
  }

  /** ¿La marca de la cola es más vieja que la que ya está en Firebase? */
  private stale(op: Op): boolean {
    if (op.scope !== 'datos' || op.path[0] !== 'est') return false;
    if (!this.docs.has(op.id)) return false;
    const remoteAt = getIn(this.docs.get(op.id), [...op.path, 'at']);
    const mine = getIn(op.value, ['at']);
    const at = typeof mine === 'number' ? mine : op.at;
    return typeof remoteAt === 'number' && remoteAt > at;
  }

  async flush(): Promise<void> {
    if (this.flushing || !this.state.online || !this.queue.length) return;
    this.flushing = true;
    if (this.retry) {
      clearTimeout(this.retry);
      this.retry = null;
    }
    const alDia = await this.refrescar();
    if (!this.state.online) {
      this.flushing = false;
      return;
    }
    const batch = [...this.queue];
    const mandados: Op[] = [];
    const updates: Record<string, unknown> = {};
    const touched = new Set<string>();
    const deleted = new Set<string>();
    for (const op of batch) {
      if (this.stale(op)) continue;
      mandados.push(op);
      const key = [op.scope, op.id, ...op.path].join('/');
      for (const k of Object.keys(updates)) {
        if (k.startsWith(`${key}/`)) delete updates[k];
      }
      const parent = Object.keys(updates).find((k) => key.startsWith(`${k}/`));
      if (parent) {
        updates[parent] = setIn(
          updates[parent],
          key.slice(parent.length + 1).split('/'),
          op.value,
        );
        if (updates[parent] === undefined) updates[parent] = null;
      } else {
        updates[key] = op.value;
      }
      if (
        op.scope === 'lista' &&
        op.path.length === 0 &&
        (op.value === null ||
          (typeof op.value === 'object' && 'borrado' in (op.value as object)))
      ) {
        deleted.add(op.id);
      }
      touched.add(op.id);
    }
    const now = this.deps.now();
    for (const id of touched) {
      if (deleted.has(id)) continue;
      const covered = updates[`lista/${id}`];
      // El progreso, solo con la copia al día: con la cola sola (tras
      // reiniciar) o una copia vieja, pisaría el bueno.
      const m = alDia.has(id) ? this.mapeo(id) : null;
      const pct = m ? progreso(m) : undefined;
      if (covered && typeof covered === 'object') {
        Object.assign(covered as Record<string, unknown>, {
          updatedAt: now,
          ...(pct && { pct }),
        });
        continue;
      }
      updates[`lista/${id}/updatedAt`] = now;
      if (pct) updates[`lista/${id}/pct`] = pct;
    }
    try {
      // Las claves, limpias: una columna «Obs.» importada antes del arreglo
      // atascaría la cola para siempre (Firebase rechaza la escritura).
      if (Object.keys(updates).length)
        await this.deps.remote.write(
          Object.fromEntries(
            Object.entries(updates).map(([k, v]) => [k, clavesFirebase(v)]),
          ),
        );
      this.guardarMandado(mandados);
      const sent = new Set(batch.map((o) => o.op));
      this.queue = this.queue.filter((o) => !sent.has(o.op));
      this.save(QUEUE, this.queue);
      this.bump();
    } catch (e) {
      logger.warn('[mapeos] no se pudo mandar la cola; se reintenta', e);
      this.retry = setTimeout(() => {
        this.retry = null;
        void this.flush();
      }, this.deps.retryMs);
    } finally {
      this.flushing = false;
    }
    if (this.queue.length && this.state.online && !this.retry) {
      void this.flush();
    }
  }

  settled(): Promise<void> {
    return this.writes;
  }
}
