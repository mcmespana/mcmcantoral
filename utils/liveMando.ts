/**
 * Cómo se reparte el **modo mando** (`components/live/LiveMando.tsx`) según
 * el sitio. Puro, para los tests.
 *
 *  - Ancho (iPad en vertical u horizontal, móvil en horizontal): dos
 *    columnas, la Lista a la izquierda y la consola a la derecha, como en el
 *    Atril acoplado.
 *  - Estrecho (móvil en vertical): una cosa cada vez, «Directo» o «Lista»,
 *    con un selector arriba. Las flechas, siempre abajo (zona del pulgar).
 */

/** Desde aquí caben las dos columnas (el iPad mini en vertical mide 744). */
export const MANDO_COLUMNS_MIN = 640;
const LIST_MIN = 300;
const LIST_MAX = 440;

export type MandoLayout =
  | { columns: true; listWidth: number }
  | { columns: false };

export function mandoLayout(width: number): MandoLayout {
  if (width < MANDO_COLUMNS_MIN) return { columns: false };
  const listWidth = Math.round(
    Math.min(LIST_MAX, Math.max(LIST_MIN, width * 0.42)),
  );
  return { columns: true, listWidth };
}

/** «12 te siguen», «1 te sigue», «Nadie te sigue aún». */
export function followersLine(n: number): string {
  if (n <= 0) return 'Nadie te sigue aún';
  return `${n} ${n === 1 ? 'te sigue' : 'te siguen'}`;
}
