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
import { getIn, setIn } from '@/services/montaje/model';
import {
  AlmacenConCola,
  QUEUE,
  type DepsAlmacen,
  type EstadoBase,
  type Op,
} from '@/services/tecnica/almacenConCola';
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

export interface InventarioState extends EstadoBase {
  /** ¿Ha llegado ya Firebase alguna vez (o hay copia en disco)? */
  loaded: boolean;
}

const DOC = 'inventario.json';

export class InventarioStore extends AlmacenConCola<
  Change,
  InventarioState,
  TecnicaRemote,
  void
> {
  private docRaw: unknown = null;
  /** ¿Ha llegado la copia del servidor desde que hay conexión? */
  private alDia = false;
  private dejarDeOir: (() => void) | null = null;

  constructor(deps: DepsAlmacen<TecnicaRemote>) {
    super(deps, 'inventario', {
      ready: false,
      online: false,
      loaded: false,
      pending: 0,
      version: 0,
    });
  }

  protected async load() {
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
      this.leerCola(queue);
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
  protected async refrescar(): Promise<void> {
    if (this.alDia) return;
    await new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, this.deps.retryMs);
      this.escuchar(() => {
        clearTimeout(timer);
        resolve();
      });
    });
  }

  // ─── Lectura ─────────────────────────────────────────────────────────────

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

  protected ruta(op: Op<Change>): string {
    return op.path.join('/');
  }

  /** ¿Lo de la cola es más viejo que lo que ya está en Firebase? */
  protected stale(op: Op<Change>): boolean {
    if (op.path[0] !== 'inventario' || op.path.length !== 3) return false;
    const remoteU = getIn(this.docRaw, [...op.path.slice(1), 'u']);
    const mine = getIn(op.value, ['u']);
    const at = typeof mine === 'number' ? mine : op.at;
    return typeof remoteU === 'number' && remoteU > at;
  }
}
