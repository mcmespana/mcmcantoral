/**
 * Lo común a los almacenes del área técnica (montajes, mapeos e inventario):
 * **sin red primero**, con una cola de cambios en el disco.
 *
 * - Cada cambio entra en la **cola** (`cola.json`) y se ve ya en la pantalla.
 *   Con conexión, se manda entera en una sola escritura de varias rutas.
 * - Si dos chocan, gana el último: lo de la cola más viejo que lo que ya hay
 *   en Firebase no se manda (`stale`, cada almacén sabe cuál es su hora).
 *
 * Quien hereda pone de dónde lee (`load`), cómo se pone al día antes de mandar
 * (`refrescar`) y a qué ruta va cada cambio (`ruta`). Disco, Firebase y reloj
 * llegan por constructor.
 */
import { logger } from '@/utils/logger';
import type { CatalogFiles } from '@/services/catalog/filesTypes';
import { setIn } from '@/services/montaje/model';

export const QUEUE = 'cola.json';

/** Un cambio: `value` en `path` (`null` borra). */
interface CambioBase {
  path: string[];
  value: unknown;
}

/** Un cambio en la cola, con su identificador y su hora. */
export type Op<C> = C & { op: string; at: number };

export interface EstadoBase {
  ready: boolean;
  online: boolean;
  /** Cambios que aún no han llegado a Firebase. */
  pending: number;
  version: number;
}

export interface DepsAlmacen<R> {
  files: CatalogFiles;
  remote: R;
  now?: () => number;
  /** Reintento tras un fallo al mandar (ms). */
  retryMs?: number;
}

/**
 * Añadir una ruta a la escritura. Una ruta y otra que cuelga de ella no
 * pueden ir en la misma: la de dentro manda sobre lo que se escribió antes.
 */
export function juntarRuta(
  updates: Record<string, unknown>,
  key: string,
  value: unknown,
): void {
  for (const k of Object.keys(updates)) {
    if (k.startsWith(`${key}/`)) delete updates[k];
  }
  const parent = Object.keys(updates).find((k) => key.startsWith(`${k}/`));
  if (parent) {
    updates[parent] =
      setIn(updates[parent], key.slice(parent.length + 1).split('/'), value) ??
      null;
  } else {
    updates[key] = value;
  }
}

export abstract class AlmacenConCola<
  C extends CambioBase,
  S extends EstadoBase,
  R extends { write(updates: Record<string, unknown>): Promise<void> },
  /** Lo que `refrescar` le cuenta a `completar`. */
  Fresco,
> {
  protected queue: Op<C>[] = [];
  protected readonly deps: Required<DepsAlmacen<R>>;
  private listeners = new Set<() => void>();
  private initPromise: Promise<void> | null = null;
  private flushing = false;
  private retry: ReturnType<typeof setTimeout> | null = null;
  private seq = 0;
  private writes: Promise<void> = Promise.resolve();
  private cache = new Map<string, { version: number; value: unknown }>();

  constructor(
    deps: DepsAlmacen<R>,
    /** Para los avisos del registro: `[montajes] …`. */
    protected readonly nombre: string,
    protected state: S,
  ) {
    this.deps = { now: () => Date.now(), retryMs: 10_000, ...deps };
  }

  /** Leer el disco y empezar a escuchar a Firebase. */
  protected abstract load(): Promise<void>;
  /** Traer del servidor lo que va a tocar la cola, antes de mandarla. */
  protected abstract refrescar(): Promise<Fresco>;
  /** ¿Lo de la cola es más viejo que lo que ya está en Firebase? */
  protected abstract stale(op: Op<C>): boolean;
  /** La ruta de un cambio en Firebase, relativa a la raíz del almacén. */
  protected abstract ruta(op: Op<C>): string;
  /** Lo que acompaña a los cambios en la misma escritura (hora, progreso…). */
  protected completar(
    _updates: Record<string, unknown>,
    _mandados: Op<C>[],
    _fresco: Fresco,
  ): void {}
  /** Último repaso a la escritura. */
  protected limpiar(updates: Record<string, unknown>): Record<string, unknown> {
    return updates;
  }
  /** Ya está en Firebase, pero aún no ha salido de la cola. */
  protected trasMandar(_mandados: Op<C>[]): void {}

  getState = (): S => this.state;

  subscribe = (l: () => void): (() => void) => {
    this.listeners.add(l);
    return () => {
      this.listeners.delete(l);
    };
  };

  protected bump(patch: Partial<S> = {}) {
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

  protected leerCola(text: string | null) {
    if (!text) return;
    const q = JSON.parse(text);
    if (Array.isArray(q)) this.queue = q;
  }

  protected memo<T>(key: string, make: () => T): T {
    const hit = this.cache.get(key);
    if (hit && hit.version === this.state.version) return hit.value as T;
    const value = make();
    this.cache.set(key, { version: this.state.version, value });
    return value;
  }

  /** Meter cambios: se ven ya y se mandan en cuanto haya conexión. */
  apply(changes: C[]): void {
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

  protected save(name: string, value: unknown) {
    const text = JSON.stringify(value ?? null);
    this.writes = this.writes
      .then(() => this.deps.files.write(name, text))
      .catch((e) =>
        logger.warn(`[${this.nombre}] no se pudo guardar ${name}`, e),
      );
  }

  /** Mandar la cola entera en una escritura. */
  async flush(): Promise<void> {
    if (this.flushing || !this.state.online || !this.queue.length) return;
    this.flushing = true;
    if (this.retry) {
      clearTimeout(this.retry);
      this.retry = null;
    }
    const fresco = await this.refrescar();
    if (!this.state.online) {
      this.flushing = false;
      return;
    }
    const batch = [...this.queue];
    const mandados = batch.filter((op) => !this.stale(op));
    const updates: Record<string, unknown> = {};
    for (const op of mandados) juntarRuta(updates, this.ruta(op), op.value);
    this.completar(updates, mandados, fresco);
    try {
      if (Object.keys(updates).length)
        await this.deps.remote.write(this.limpiar(updates));
      this.trasMandar(mandados);
      const sent = new Set(batch.map((o) => o.op));
      this.queue = this.queue.filter((o) => !sent.has(o.op));
      this.save(QUEUE, this.queue);
      this.bump();
    } catch (e) {
      logger.warn(
        `[${this.nombre}] no se pudo mandar la cola; se reintenta`,
        e,
      );
      this.retry = setTimeout(() => {
        this.retry = null;
        void this.flush();
      }, this.deps.retryMs);
    } finally {
      this.flushing = false;
    }
    // Lo que entró mientras se mandaba.
    if (this.queue.length && this.state.online && !this.retry) {
      void this.flush();
    }
  }

  /** Para los tests: esperar a que el disco esté al día. */
  settled(): Promise<void> {
    return this.writes;
  }
}
