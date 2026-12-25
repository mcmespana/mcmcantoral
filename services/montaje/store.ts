/**
 * Almacén de los montajes: **sin red primero** (`10-material-y-montaje.md` §8).
 *
 * - Copia local en ficheros (`montajes/indice.json`, `montajes/<id>.json`):
 *   se abre al momento aunque no haya cobertura en el almacén.
 * - Cada cambio (un check, una tarea…) entra en una **cola** guardada en el
 *   disco (`montajes/cola.json`) y se ve ya en la pantalla. Con conexión, se
 *   manda en una sola escritura de varias rutas.
 * - Lo que se ve = lo último de Firebase + la cola encima.
 * - Si dos chocan, gana el último: una marca de la cola más vieja que la que
 *   ya hay en Firebase (por su `at`) no se manda.
 *
 * Disco, Firebase y reloj por constructor (`__tests__/montajeStore.test.ts`).
 */
import {
  AlmacenDocumentos,
  type DocumentosDeps,
  type DocumentosRemote,
  type DocumentosState,
} from '@/services/tecnica/almacenDocumentos';
import type { Op } from '@/services/tecnica/almacenConCola';
import {
  getIn,
  parseIndex,
  peoplePool,
  parseMontaje,
  progressOf,
  type Change,
  type Montaje,
  type MontajeMeta,
} from './model';

export type MontajeRemote = DocumentosRemote;
export type MontajesState = DocumentosState;

export class MontajeStore extends AlmacenDocumentos<MontajeMeta, Montaje> {
  constructor(deps: DocumentosDeps) {
    super(deps, 'montajes');
  }

  protected parseIndex = parseIndex;
  protected parseDoc = parseMontaje;
  protected progreso = progressOf;

  /** Los datos de un montaje con la cola encima (null si aún no hay nada). */
  montaje(id: string): Montaje | null {
    return this.documento(id);
  }

  /** Las personas de los montajes copiados, para autocompletar (memorizado). */
  people(): string[] {
    return this.memo('people', () => peoplePool(this.cached()));
  }

  /** Los montajes que este dispositivo tiene copiados (para autocompletar). */
  cached(): Montaje[] {
    return [...this.docs.keys()]
      .map((id) => this.montaje(id))
      .filter((m): m is Montaje => !!m);
  }

  /** ¿La marca de la cola es más vieja que la que ya está en Firebase? */
  protected stale(op: Op<Change>): boolean {
    if (op.scope !== 'datos') return false;
    const isMark = op.path[0] === 'marks' || op.path[0] === 'taskMarks';
    if (!isMark || !this.docs.has(op.id)) return false;
    const remoteAt = getIn(this.docs.get(op.id), [...op.path, 'at']);
    // La hora de la marca (la del toque); al desmarcar, la del cambio.
    const mine = getIn(op.value, ['at']);
    const at = typeof mine === 'number' ? mine : op.at;
    return typeof remoteAt === 'number' && remoteAt > at;
  }
}
