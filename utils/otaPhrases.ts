/**
 * Frases de la pantalla de actualización (`components/OTAUpdatingOverlay.tsx`).
 *
 * Solo frasecitas musicales, cortas y cálidas: nada técnico (ni «descargando»
 * ni «versión»). Rotan despacio mientras la app se actualiza. En modo Navidad
 * (`useCantoralConfig().effectiveMode === 'navidad'`) se cuelan villancicos
 * entre las de siempre.
 *
 * Las reglas (≤ 35 caracteres, sin repetidas, sin exclamaciones, sin palabras
 * técnicas) las vigila `__tests__/otaPhrases.test.ts`.
 */
import type { CantoralMode } from '@/utils/cantoralConfig';

export const OTA_PHRASES: readonly string[] = [
  'Afinando las cuerdas…',
  'Pasando la página del cantoral…',
  'Un compás de espera…',
  'Calentando la voz…',
  'Buscando el tono…',
  'Ensayando el estribillo…',
  'Colocando la cejilla…',
  'Que no se nos vaya el ritmo…',
  'Dando el tono a todos…',
  'Marcando el compás…',
  'Entrando todos a la vez…',
  'Un silencito antes del canto…',
];

export const OTA_CHRISTMAS_PHRASES: readonly string[] = [
  'Afinando la zambomba…',
  'Ensayando el villancico…',
  'Sacándole brillo a la pandereta…',
  'Cantando bajito al Niño…',
  'Calentando voces para Nochebuena…',
  'Colgando notas del árbol…',
  'Villancicos con mucho corazón…',
];

/** Las frases que entran en juego según el modo del cantoral. */
export function phrasesFor(mode: CantoralMode): readonly string[] {
  return mode === 'navidad'
    ? [...OTA_CHRISTMAS_PHRASES, ...OTA_PHRASES]
    : OTA_PHRASES;
}

/**
 * Mezcla Fisher-Yates de una copia. `rand` se inyecta para poder testearlo
 * (`Math.random` por defecto).
 */
export function shufflePhrases(
  phrases: readonly string[],
  rand: () => number = Math.random,
): string[] {
  const out = [...phrases];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * El orden en que se enseñan durante una misma pantalla, sin repetir hasta
 * agotarlas. En Navidad alterna villancico y frase de siempre, empezando por
 * el villancico, para que se note el modo desde la primera.
 */
export function orderPhrases(
  mode: CantoralMode,
  rand: () => number = Math.random,
): string[] {
  const base = shufflePhrases(OTA_PHRASES, rand);
  if (mode !== 'navidad') return base;
  const carols = shufflePhrases(OTA_CHRISTMAS_PHRASES, rand);
  const out: string[] = [];
  for (let i = 0; i < Math.max(carols.length, base.length); i++) {
    if (i < carols.length) out.push(carols[i]);
    if (i < base.length) out.push(base[i]);
  }
  return out;
}

/** La frase que toca en la posición `index` (da la vuelta al llegar al final). */
export function phraseAt(order: readonly string[], index: number): string {
  return order[((index % order.length) + order.length) % order.length];
}
