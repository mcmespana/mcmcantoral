/**
 * Las piezas de la fiesta de los aciertitos, SIN pantalla: qué emojis caen,
 * por dónde, con qué prisa y con qué cara. Todo sale de un `rand` que se le
 * pasa (en la pantalla, `Math.random`; en los tests, una semilla), así la
 * parte aleatoria se puede comprobar sin ver nada moverse.
 *
 * Lo dibuja `components/aciertitos/`; lo prueba `__tests__/aciertitosParty.test.ts`.
 */

/** Lo que llueve en una fiesta. Sin sentido a posta. */
export const FIESTA: readonly string[] = [
  '🎉',
  '🎊',
  '🥳',
  '🎈',
  '✨',
  '⭐',
  '🌈',
  '💖',
  '🍕',
  '🦄',
  '🪩',
  '🍦',
  '🐥',
  '🤩',
  '😂',
  '🙌',
  '🔥',
  '🍀',
  '🌟',
  '🧁',
  '🎶',
  '🕺',
  '💃',
  '🐸',
  '🍾',
  '🏆',
];

/** Las caras de la carita grande (cambia a una al tocarla). */
export const FACES: readonly string[] = [
  '😀',
  '😄',
  '😁',
  '😆',
  '🥳',
  '🤩',
  '😎',
  '🥹',
  '😍',
  '🤗',
  '🤪',
  '😜',
  '😸',
  '🫠',
];

/** Las gracias que sabe hacer cualquier emoji al tocarlo. */
export const TRICKS = [
  'spin',
  'jump',
  'squish',
  'wobble',
  'grow',
  'flip',
] as const;
export type Trick = (typeof TRICKS)[number];

/** Cuánta fiesta: la pequeña (un toque) y la grande (apuntar uno). */
export type PartySize = 'mini' | 'mega';

export const PARTY_COUNTS: Record<
  PartySize,
  { rain: number; radial: number; ms: number }
> = {
  mini: { rain: 14, radial: 0, ms: 3000 },
  mega: { rain: 48, radial: 14, ms: 4000 },
};

/** Un generador con semilla (mulberry32): mismos números, misma fiesta. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Un número estable a partir de un texto (para que cada tarjeta tenga «su» gracia). */
export function hashOf(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function pick<T>(list: readonly T[], rand: () => number): T {
  return list[Math.floor(rand() * list.length) % list.length];
}

/** Entre `min` y `max`. */
export const between = (rand: () => number, min: number, max: number) =>
  min + rand() * (max - min);

export interface RainPiece {
  emoji: string;
  /** Por dónde cae, de 0 (izquierda) a 1 (derecha) del ancho. */
  x: number;
  size: number;
  delay: number;
  duration: number;
  /** Cuánto se bambolea de lado a lado (pt). */
  sway: number;
  /** Vueltas que da mientras cae (negativas: al revés). */
  turns: number;
}

/**
 * La lluvia: `count` emojis que caen cada uno a su aire y que terminan todos
 * antes de `budget` ms (cuando la capa se quita sola, que no se corte ninguno
 * a mitad de caída).
 */
export function makeRain(
  count: number,
  rand: () => number,
  budget = PARTY_COUNTS.mega.ms,
): RainPiece[] {
  return Array.from({ length: count }, () => {
    const duration = Math.round(
      between(rand, 1500, Math.min(2700, budget - 800)),
    );
    return {
      emoji: pick(FIESTA, rand),
      x: between(rand, 0.02, 0.98),
      size: Math.round(between(rand, 24, 52)),
      delay: Math.round(
        between(rand, 0, Math.min(900, budget - duration - 300)),
      ),
      duration,
      sway: Math.round(between(rand, 8, 44)),
      turns: Math.round(between(rand, -3, 3) * 2) / 2,
    };
  });
}

export interface RadialPiece {
  emoji: string;
  /** Hacia dónde sale, en radianes. */
  angle: number;
  /** Hasta dónde llega, como fracción del lado menor de la pantalla. */
  reach: number;
  size: number;
  turns: number;
}

/** El estallido: `count` emojis que salen del centro en estrella. */
export function makeRadial(count: number, rand: () => number): RadialPiece[] {
  const offset = rand() * Math.PI * 2;
  return Array.from({ length: count }, (_, i) => ({
    emoji: pick(FIESTA, rand),
    angle: offset + (i / count) * Math.PI * 2 + between(rand, -0.12, 0.12),
    reach: between(rand, 0.28, 0.5),
    size: Math.round(between(rand, 28, 46)),
    turns: Math.round(between(rand, -2, 2) * 2) / 2,
  }));
}

export interface Floater {
  emoji: string;
  /** Posición en el fondo, de 0 a 1 de ancho y de alto. */
  x: number;
  y: number;
  size: number;
  /** Lo que sube y baja (pt) y lo que tarda en hacerlo (ms). */
  bob: number;
  period: number;
  /** Lo que se inclina (grados). */
  tilt: number;
  delay: number;
}

/** Los emojis que flotan por el fondo sin hacer nada de provecho. */
export function makeFloaters(count: number, rand: () => number): Floater[] {
  return Array.from({ length: count }, () => ({
    emoji: pick(FIESTA, rand),
    x: between(rand, 0.02, 0.92),
    y: between(rand, 0.02, 0.96),
    size: Math.round(between(rand, 26, 56)),
    bob: Math.round(between(rand, 10, 30)),
    period: Math.round(between(rand, 1800, 4200)),
    tilt: Math.round(between(rand, 8, 28)),
    delay: Math.round(between(rand, 0, 1500)),
  }));
}
