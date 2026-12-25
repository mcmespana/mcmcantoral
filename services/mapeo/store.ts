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
import {
  AlmacenDocumentos,
  type DocumentosDeps,
  type DocumentosRemote,
  type DocumentosState,
} from '@/services/tecnica/almacenDocumentos';
import type { Op } from '@/services/tecnica/almacenConCola';
import {
  clavesFirebase,
  getIn,
  parseIndex,
  parseMapeo,
  progreso,
  type Change,
  type Mapeo,
  type MapeoMeta,
} from './model';

export type MapeoRemote = DocumentosRemote;
export type MapeosState = DocumentosState;

export class MapeoStore extends AlmacenDocumentos<
  MapeoMeta,
  Mapeo,
  ReturnType<typeof parseIndex>
> {
  constructor(deps: DocumentosDeps) {
    super(deps, 'mapeos');
  }

  protected parseIndex = parseIndex;
  protected parseDoc = parseMapeo;
  protected progreso = (m: Mapeo) => progreso(m);
  protected readonly pctAlCrear = true;

  /** Los mapeos de un montaje. */
  deMontaje(montajeId: string): MapeoMeta[] {
    return this.memo(`dm:${montajeId}`, () => {
      const { active, archived } = this.index();
      return [...active, ...archived].filter((m) => m.montaje === montajeId);
    });
  }

  mapeo(id: string): Mapeo | null {
    return this.documento(id);
  }

  /** ¿La marca de la cola es más vieja que la que ya está en Firebase? */
  protected stale(op: Op<Change>): boolean {
    if (op.scope !== 'datos' || op.path[0] !== 'est') return false;
    if (!this.docs.has(op.id)) return false;
    const remoteAt = getIn(this.docs.get(op.id), [...op.path, 'at']);
    const mine = getIn(op.value, ['at']);
    const at = typeof mine === 'number' ? mine : op.at;
    return typeof remoteAt === 'number' && remoteAt > at;
  }

  /** Los mapeos borrados dejan su huella (`borrado`) en el índice. */
  protected esBorrado(op: Op<Change>): boolean {
    return (
      super.esBorrado(op) ||
      (op.scope === 'lista' &&
        op.path.length === 0 &&
        typeof op.value === 'object' &&
        op.value !== null &&
        'borrado' in op.value)
    );
  }

  /**
   * Las claves, limpias: una columna «Obs.» importada antes del arreglo
   * atascaría la cola para siempre (Firebase rechaza la escritura).
   */
  protected limpiar(updates: Record<string, unknown>) {
    return Object.fromEntries(
      Object.entries(updates).map(([k, v]) => [k, clavesFirebase(v)]),
    );
  }
}
