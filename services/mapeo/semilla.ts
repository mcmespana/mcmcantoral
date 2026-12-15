/**
 * El mapeo de Edificio Hucha (Villancicos Solidarios, 19/12/2026) entra solo
 * la primera vez que alguien abre el área técnica con conexión: se crea con
 * un id fijo (`hucha-2026`) y se cuelga del montaje de Villancicos.
 *
 * - Espera a que los dos índices (mapeos y montajes) hayan llegado de
 *   Firebase: así no se crea dos veces ni sin su montaje.
 * - Si ya existe (o existió: borrar deja la marca `borrado`), no hace nada.
 * - Aunque dos móviles lo crearan a la vez, escriben lo mismo y no tocan
 *   los estados (`est`): no se pierde nada.
 *
 * Lógica PURA: `__tests__/mapeoSemilla.test.ts`.
 */
import type { MontajeMeta } from '@/services/montaje/model';
import { HUCHA_2026_MD } from './hucha2026';
import { leerMapeo } from './importar';
import { crearMapeo, fold, type Change } from './model';

export const SEMILLA_ID = 'hucha-2026';
const FECHA = '2026-12-19';
/** Pasado esto, ya no se siembra (el evento pasó). */
const HASTA = Date.UTC(2027, 1, 1);

/** El montaje de Villancicos 2026, si está. */
export function montajeVillancicos(
  montajes: MontajeMeta[],
): MontajeMeta | undefined {
  const cands = montajes.filter(
    (m) => m.kind !== 'fija' && /villancicos/.test(fold(m.title)),
  );
  return (
    cands.find((m) => m.date === FECHA) ??
    cands.find((m) => m.date?.startsWith('2026-12')) ??
    cands.find((m) => /2026/.test(m.title)) ??
    (cands.length === 1 ? cands[0] : undefined)
  );
}

export function planSemilla(a: {
  mapeosSynced: boolean;
  mapeoIds: Set<string>;
  montajesSynced: boolean;
  montajes: MontajeMeta[];
  now: number;
}): Change[] | null {
  if (!a.mapeosSynced || !a.montajesSynced) return null;
  if (a.mapeoIds.has(SEMILLA_ID) || a.now > HASTA) return null;
  const mont = montajeVillancicos(a.montajes);
  const doc = leerMapeo(HUCHA_2026_MD);
  return crearMapeo(
    {
      id: SEMILLA_ID,
      title: 'Mapeo Edificio Hucha 2026',
      date: mont?.date ?? FECHA,
      place: mont?.place ?? 'Edificio Hucha · Castellón',
      ...(mont && { montaje: mont.id }),
      fuente: '2026 - Mapeo Edificio Hucha (Google Docs)',
      archived: false,
      createdAt: a.now,
      updatedAt: a.now,
    },
    doc,
  );
}

let colsHucha: Map<string, string[]> | null = null;

/**
 * La cabecera original de cada tabla del Hucha: el mapeo sembrado antes del
 * 15/12 no la guardaba y la vista de tabla la quiere tal cual.
 */
export function colsSemilla(id: string, sid: string): string[] | undefined {
  if (id !== SEMILLA_ID) return undefined;
  colsHucha ??= new Map(
    leerMapeo(HUCHA_2026_MD).secciones.map((s) => [s.id, s.cols ?? []]),
  );
  return colsHucha.get(sid);
}
