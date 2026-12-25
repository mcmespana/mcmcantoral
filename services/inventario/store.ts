/**
 * Almacén del inventario técnico: **sin red primero**, como el de los
 * montajes (`services/montaje/store.ts`), pero con un solo documento.
 *
 * - Copia local en disco (`inventario.json`): se abre al momento aunque no
 *   haya cobertura en el almacén técnico.
 * - Cada cambio entra en una **cola** en disco (`cola.json`) y se ve ya.
 *   Con conexión se manda en una sola escritura de varias rutas.
 * - Lo que se ve = lo último de Firebase + la cola encima.
 * - Cada entidad va entera con su hora (`u`): si en Firebase ya hay una más
 *   nueva que la de la cola, la de la cola no se manda (gana la última).
 * - El historial de cada pieza no se guarda aquí: se pide al abrirla.
 *
 * Disco, Firebase y reloj por constructor (`__tests__/inventarioStore.test.ts`).
 */
import { logger } from '@/utils/logger';
import type { CatalogFiles } from '@/services/catalog/filesTypes';
import { getIn, setIn } from '@/services/montaje/model';
import {
  buildIndex,
  type Change,
  type Index,
  type Inventario,
  type LogEntry,
} from './model';
import { parseInventario, parseLog } from './parse';

/** Lo que el almacén necesita de Firebase (rutas relativas a `tecnica/`). */
export interface TecnicaRemote {
  watch(path: string, cb: (raw: unknown) => void): () => void;
  watchConnected(cb: (connected: boolean) => void): () => void;
  /** Escritura de varias rutas de una vez, relativas a `tecnica/`. */
  write(updates: Record<string, unknown>): Promise<void>;
}

export interface InvOp extends Change {
  op: string;
  at: number;
}

export interface InventarioState {
  ready: boolean;
  online: boolean;
  /** ¿Ha llegado ya Firebase alguna vez (o hay copia en disco)? */
  loaded: boolean;
  /** Cambios que aún no han llegado a Firebase. */
  pending: number;
  version: number;
}

export interface InventarioStoreDeps {
  files: CatalogFiles;
  remote: TecnicaRemote;
  now?: () => number;
  retryMs?: number;
}

const DOC = 'inventario.json';
const QUEUE = 'cola.json';

export class InventarioStore {
  private state: InventarioState = {
    ready: false,
    online: false,
    loaded: false,
    pending: 0,
    version: 0,
  };
  private listeners = new Set<() => void>();
  private initPromise: Promise<void> | null = null;
  private docRaw: unknown = null;
  private queue: InvOp[] = [];
  /** ¿Ha llegado la copia del servidor desde que hay conexión? */
  private alDia = false;
  private dejarDeOir: (() => void) | null = null;
  private flushing = false;
  private retry: ReturnType<typeof setTimeout> | null = null;
  private seq = 0;
  private writes: Promise<void> = Promise.resolve();
  private cache = new Map<string, { version: number; value: unknown }>();
  private readonly deps: Required<InventarioStoreDeps>;

  constructor(deps: InventarioStoreDeps) {
    this.deps = { now: () => Date.now(), retryMs: 10_000, ...deps };
  }

  getState = (): InventarioState => this.state;

  subscribe = (l: () => void): (() => void) => {
    this.listeners.add(l);
    return () => {
      this.listeners.delete(l);
    };
  };

  private bump(patch: Partial<InventarioState> = {}) {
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
    let loaded = false;
    try {
      const [doc, queue] = await Promise.all([
        files.read(DOC),
        files.read(QUEUE),
      ]);
      if (doc) {
        this.docRaw = JSON.parse(doc);
        loaded = true;
      }
      if (queue) {
        const q = JSON.parse(queue);
        if (Array.isArray(q)) this.queue = q;
      }
    } catch (e) {
      logger.warn('[inventario] copia local ilegible', e);
    }
    this.bump({ ready: true, loaded });
    this.escuchar();
    remote.watchConnected((online) => {
      // Lo que otros hicieron mientras no había red aún no ha llegado.
      this.alDia = false;
      this.bump({ online });
      if (online) void this.flush();
    });
  }

  private escuchar(alLlegar?: () => void) {
    this.dejarDeOir?.();
    this.dejarDeOir = this.deps.remote.watch('inventario', (raw) => {
      this.docRaw = raw;
      this.alDia = this.state.online;
      this.save(DOC, raw);
      this.bump({ loaded: true });
      alLlegar?.();
    });
  }

  /**
   * Al volver la red, la copia es la de antes del corte: con ella no se sabe
   * si otro ha cambiado algo después (`stale`). Volver a escuchar la pide de
   * nuevo, como en `services/montaje/store.ts`; si no contesta en `retryMs`,
   * se sigue sin ella.
   */
  private refrescar(): Promise<void> {
    return new Promise((resolve) => {
      const timer = setTimeout(resolve, this.deps.retryMs);
      this.escuchar(() => {
        clearTimeout(timer);
        resolve();
      });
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

  /** El inventario con la cola encima. */
  inventario(): Inventario {
    return this.memo('inv', () => {
      let raw = this.docRaw;
      for (const op of this.queue) {
        if (op.path[0] === 'inventario')
          raw = setIn(raw, op.path.slice(1), op.value);
      }
      return parseInventario(raw);
    });
  }

  /** El índice (mapas para buscar rápido), memorizado. */
  index(): Index {
    return this.memo('ix', () => buildIndex(this.inventario()));
  }

  /** Las líneas del historial de una pieza que aún están en la cola. */
  pendingLog(piezaId: string): LogEntry[] {
    return this.memo(`log:${piezaId}`, () => {
      const raw: Record<string, unknown> = {};
      for (const op of this.queue) {
        if (op.path[0] === 'historial' && op.path[1] === piezaId && op.path[2])
          raw[op.path[2]] = op.value;
      }
      return parseLog(raw);
    });
  }

  /** El historial de una pieza desde Firebase (mientras esté abierta). */
  watchLog(piezaId: string, cb: (log: LogEntry[]) => void): () => void {
    return this.deps.remote.watch(`historial/${piezaId}`, (raw) =>
      cb(parseLog(raw)),
    );
  }

  // ─── Escritura ───────────────────────────────────────────────────────────

  /** Meter cambios: se ven ya y se mandan en cuanto haya conexión. */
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
      .catch((e) => logger.warn(`[inventario] no se pudo guardar ${name}`, e));
  }

  /** ¿Lo de la cola es más viejo que lo que ya está en Firebase? */
  private stale(op: InvOp): boolean {
    if (op.path[0] !== 'inventario' || op.path.length !== 3) return false;
    const remoteU = getIn(this.docRaw, [...op.path.slice(1), 'u']);
    const mine = getIn(op.value, ['u']);
    const at = typeof mine === 'number' ? mine : op.at;
    return typeof remoteU === 'number' && remoteU > at;
  }

  /** Mandar la cola entera en una escritura. */
  async flush(): Promise<void> {
    if (this.flushing || !this.state.online || !this.queue.length) return;
    this.flushing = true;
    if (this.retry) {
      clearTimeout(this.retry);
      this.retry = null;
    }
    if (!this.alDia) await this.refrescar();
    if (!this.state.online) {
      this.flushing = false;
      return;
    }
    const batch = [...this.queue];
    const updates: Record<string, unknown> = {};
    for (const op of batch) {
      if (this.stale(op)) continue;
      const key = op.path.join('/');
      // Una ruta y otra que cuelga de ella no pueden ir en la misma
      // escritura: la de dentro manda sobre lo de antes.
      for (const k of Object.keys(updates)) {
        if (k.startsWith(`${key}/`)) delete updates[k];
      }
      const parent = Object.keys(updates).find((k) => key.startsWith(`${k}/`));
      if (parent) {
        updates[parent] =
          setIn(
            updates[parent],
            key.slice(parent.length + 1).split('/'),
            op.value,
          ) ?? null;
      } else {
        updates[key] = op.value;
      }
    }
    try {
      if (Object.keys(updates).length) await this.deps.remote.write(updates);
      const sent = new Set(batch.map((o) => o.op));
      this.queue = this.queue.filter((o) => !sent.has(o.op));
      this.save(QUEUE, this.queue);
      this.bump();
    } catch (e) {
      logger.warn('[inventario] no se pudo mandar la cola; se reintenta', e);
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

  /** Para los tests: esperar a que el disco esté al día. */
  settled(): Promise<void> {
    return this.writes;
  }
}
