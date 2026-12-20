/**
 * Aciertitos del equipo técnico: lo que salió BIEN en un año, el hermano
 * alegre de los fallitos (`services/fallitos`). Una lista por año, que se
 * apunta, se corrige, se pasa de año o se borra. No hay «arreglado»: un
 * acierto no se arregla, se celebra.
 *
 * Firebase: `tecnica/aciertitos/<id>` = `{ y, t, e, by?, at, o }` (año,
 * texto, pegatina —un emoji que se sortea al apuntarlo y se queda—,
 * iniciales de quien lo apuntó, cuándo y orden). Plano a propósito: cada
 * cambio es una sola ruta y dos móviles no se pisan.
 *
 * Lógica PURA: `__tests__/aciertitosModel.test.ts`.
 */
import { applyUpdates } from '@/services/fallitos/model';

export interface Aciertito {
  id: string;
  year: number;
  text: string;
  /** La pegatina de la tarjeta (un emoji). */
  sticker: string;
  /** Iniciales de quien lo apuntó. */
  by?: string;
  at: number;
  order: number;
}

/** Lo que se escribe: `<id>` o `<id>/<campo>` → valor (`null` borra). */
export type AciertitoUpdates = Record<string, unknown>;

/** Los cambios en local: lo mismo que los fallitos (misma forma plana). */
export const applyAciertitoUpdates = applyUpdates;

const MAX_TEXT = 500;

/**
 * Las pegatinas que pueden tocar. Caritas, fiesta, comida, bichos y cosas
 * sin sentido: cuanto más random, mejor.
 */
export const STICKERS: readonly string[] = [
  '😀',
  '😄',
  '😁',
  '🥳',
  '🤩',
  '😎',
  '🥹',
  '😍',
  '🤗',
  '😇',
  '🤠',
  '🫠',
  '🎉',
  '🎊',
  '🎈',
  '🪩',
  '🌈',
  '⭐',
  '🌟',
  '✨',
  '💖',
  '🍀',
  '🦄',
  '🍕',
  '🍦',
  '🧁',
  '🍾',
  '🐥',
  '🐸',
  '🐶',
  '🐙',
  '🦖',
  '🦆',
  '🌻',
  '🌞',
  '🏆',
  '🥇',
  '👏',
  '🙌',
  '🫶',
  '💃',
  '🕺',
  '🔥',
  '🚀',
];

/** Una pegatina al azar (`rand` en [0, 1), por si hay que fijarlo en un test). */
export function pickSticker(rand: () => number = Math.random): string {
  return STICKERS[Math.floor(rand() * STICKERS.length) % STICKERS.length];
}

const isObj = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v);

/** Lo que llega de Firebase, limpio (lo que no se entiende, fuera). */
export function parseAciertitos(raw: unknown): Aciertito[] {
  if (!isObj(raw)) return [];
  const out: Aciertito[] = [];
  for (const [id, v] of Object.entries(raw)) {
    if (!isObj(v)) continue;
    const text = typeof v.t === 'string' ? v.t.trim().slice(0, MAX_TEXT) : '';
    const year = typeof v.y === 'number' ? Math.trunc(v.y) : NaN;
    if (!text || !(year > 2000 && year < 3000)) continue;
    const at = typeof v.at === 'number' ? v.at : 0;
    out.push({
      id,
      year,
      text,
      // Sin pegatina (o ilegible), una por defecto: nunca una tarjeta triste.
      sticker:
        typeof v.e === 'string' && v.e.trim()
          ? v.e.trim().slice(0, 8)
          : STICKERS[0],
      ...(typeof v.by === 'string' && v.by ? { by: v.by.slice(0, 4) } : {}),
      at,
      order: typeof v.o === 'number' ? v.o : at,
    });
  }
  return out;
}

/** Los años con aciertitos, y el de ahora aunque esté vacío; el más nuevo, primero. */
export function yearsOf(list: Aciertito[], now: number): number[] {
  const years = new Set(list.map((a) => a.year));
  years.add(new Date(now).getFullYear());
  return [...years].sort((a, b) => b - a);
}

/** Los de un año, el último que se apuntó arriba (se ve lo que se acaba de hacer). */
export function ofYear(list: Aciertito[], year: number): Aciertito[] {
  return list.filter((a) => a.year === year).sort((a, b) => b.order - a.order);
}

/** Un id que ordena por tiempo y no choca entre móviles. */
export function aciertitoId(now: number, rand: () => number = Math.random) {
  return `a${now.toString(36)}${Math.floor(rand() * 1e6)
    .toString(36)
    .padStart(4, '0')}`;
}

/** Apuntar uno (o varios, uno por línea) al final del año, cada uno con su pegatina. */
export function apuntar(
  list: Aciertito[],
  year: number,
  text: string,
  o: { by?: string; now: number; rand?: () => number },
): AciertitoUpdates {
  const lines = text
    .split('\n')
    .map((l) => l.replace(/^\s*[-•*]\s*/, '').trim())
    .filter(Boolean);
  const last = list
    .filter((a) => a.year === year)
    .reduce((m, a) => Math.max(m, a.order), 0);
  const out: AciertitoUpdates = {};
  lines.forEach((t, i) => {
    out[aciertitoId(o.now + i, o.rand)] = {
      y: year,
      t: t.slice(0, MAX_TEXT),
      e: pickSticker(o.rand),
      ...(o.by ? { by: o.by } : {}),
      at: o.now,
      o: Math.max(last, o.now) + i + 1,
    };
  });
  return out;
}

export function corregir(id: string, text: string): AciertitoUpdates {
  const t = text.trim().slice(0, MAX_TEXT);
  return t ? { [`${id}/t`]: t } : {};
}

/** Pasarlo a otro año. */
export function moverDeAño(id: string, year: number): AciertitoUpdates {
  return { [`${id}/y`]: year };
}

export function borrar(id: string): AciertitoUpdates {
  return { [id]: null };
}
