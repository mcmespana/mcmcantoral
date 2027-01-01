/**
 * Elegir la canción de una casilla de «Canciones para esta semana» pasa por
 * tres pantallas (la misa, el cantoral abierto para elegir y la canción). Lo
 * que las une viaja en la ruta: qué domingo, qué casilla y, si se venía de
 * una, qué playlist.
 */
import { MASS_MOMENTS, type MassMomentId } from '@/constants/massMoments';

export type MassSlotParams = {
  fecha?: string;
  momento?: string;
  lista?: string;
};

/** La casilla de la ruta, si es una de verdad. */
export function massSlotOf(momento: unknown): MassMomentId | null {
  return MASS_MOMENTS.find((m) => m.id === momento)?.id ?? null;
}
