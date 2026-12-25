/**
 * Un almacén de documentos del área técnica: un índice (`lista`) y un
 * documento por entrada (`datos/<id>`). Lo usan los montajes y los mapeos.
 *
 * - Copia local en ficheros (`indice.json`, `<id>.json`): se abre al momento
 *   aunque no haya cobertura.
 * - Lo que se ve = lo último de Firebase + la cola encima.
 */
import { logger } from '@/utils/logger';
import { setIn, type Change } from '@/services/montaje/model';
import {
  AlmacenConCola,
  QUEUE,
  type DepsAlmacen,
  type EstadoBase,
  type Op,
} from './almacenConCola';

/** Lo que el almacén necesita de Firebase. */
export interface DocumentosRemote {
  watchIndex(cb: (raw: unknown) => void): () => void;
  watchDoc(id: string, cb: (raw: unknown) => void): () => void;
  watchConnected(cb: (connected: boolean) => void): () => void;
  /** Escritura de varias rutas de una vez, relativas a la raíz. */
  write(updates: Record<string, unknown>): Promise<void>;
}

export interface DocumentosState extends EstadoBase {
  /** El índice ya llegó de Firebase en esta sesión (no solo del disco). */
  synced: boolean;
}

export type DocumentosDeps = DepsAlmacen<DocumentosRemote>;

const INDEX = 'indice.json';
const fileOf = (id: string) => `${id.replace(/[^a-zA-Z0-9_-]/g, '_')}.json`;

export abstract class AlmacenDocumentos<
  Meta extends { id: string },
  Doc,
  Indice extends { active: Meta[]; archived: Meta[] } = {
    active: Meta[];
    archived: Meta[];
  },
> extends AlmacenConCola<
  Change,
  DocumentosState,
  DocumentosRemote,
  Set<string>
> {
  protected docs = new Map<string, unknown>();
  private indexRaw: unknown = null;
  private watchers = new Map<string, { n: number; off: () => void }>();
  /** Los abiertos cuya copia ha llegado del servidor desde que hay conexión. */
  private alDia = new Set<string>();
  /** Escuchas de un momento, de los que no están abiertos (`refrescar`). */
  private sueltos: (() => void)[] = [];

  constructor(deps: DocumentosDeps, nombre: string) {
    super(deps, nombre, {
      ready: false,
      online: false,
      synced: false,
      pending: 0,
      version: 0,
    });
  }

  protected abstract parseIndex(raw: unknown): Indice;
  protected abstract parseDoc(id: string, raw: unknown): Doc;
  /** Lo hecho de un documento, que va en el índice (`pct`). */
  protected abstract progreso(doc: Doc): object;
  /** ¿También al escribir la entrada entera del índice (al crearla)? */
  protected readonly pctAlCrear: boolean = false;

  protected async load() {
    const { files, remote } = this.deps;
    try {
      const [index, queue] = await Promise.all([
        files.read(INDEX),
        files.read(QUEUE),
      ]);
      if (index) this.indexRaw = JSON.parse(index);
      this.leerCola(queue);
    } catch (e) {
      logger.warn(`[${this.nombre}] copia local ilegible`, e);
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

  /** El índice con la cola encima. */
  index(): Indice {
    return this.memo('index', () => {
      let raw = this.indexRaw;
      for (const op of this.queue) {
        if (op.scope === 'lista')
          raw = setIn(raw, [op.id, ...op.path], op.value);
      }
      return this.parseIndex(raw);
    });
  }

  meta(id: string): Meta | null {
    const { active, archived } = this.index();
    return [...active, ...archived].find((m) => m.id === id) ?? null;
  }

  /** Un documento con la cola encima (null si aún no hay nada). */
  protected documento(id: string): Doc | null {
    return this.memo(`m:${id}`, () => {
      let raw = this.docs.get(id);
      let touched = raw !== undefined;
      for (const op of this.queue) {
        if (op.scope === 'datos' && op.id === id) {
          raw = setIn(raw, op.path, op.value);
          touched = true;
        }
      }
      return touched ? this.parseDoc(id, raw) : null;
    });
  }

  /**
   * Abrir un documento: su copia del disco al momento y Firebase en directo
   * mientras esté abierto. Devuelve con qué cerrarlo.
   */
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
  protected async refrescar(): Promise<Set<string>> {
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
  protected trasMandar(ops: Op<Change>[]) {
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

  protected ruta(op: Op<Change>): string {
    return [op.scope, op.id, ...op.path].join('/');
  }

  /** ¿Este cambio borra el documento entero del índice? */
  protected esBorrado(op: Op<Change>): boolean {
    return op.scope === 'lista' && op.path.length === 0 && op.value === null;
  }

  /** La hora de cada documento tocado y lo que lleva hecho, en el índice. */
  protected completar(
    updates: Record<string, unknown>,
    mandados: Op<Change>[],
    alDia: Set<string>,
  ) {
    const now = this.deps.now();
    const borrados = new Set(
      mandados.filter((op) => this.esBorrado(op)).map((op) => op.id),
    );
    for (const id of new Set(mandados.map((op) => op.id))) {
      if (borrados.has(id)) continue;
      // Lo hecho, solo con la copia al día: con la cola sola (tras reiniciar)
      // o una copia vieja, pisaría el bueno.
      const doc = alDia.has(id) ? this.documento(id) : null;
      const pct = doc ? this.progreso(doc) : undefined;
      const entero = updates[`lista/${id}`];
      if (entero && typeof entero === 'object') {
        Object.assign(entero, {
          updatedAt: now,
          ...(this.pctAlCrear && pct ? { pct } : {}),
        });
        continue;
      }
      updates[`lista/${id}/updatedAt`] = now;
      if (pct) updates[`lista/${id}/pct`] = pct;
    }
  }
}
