/**
 * Los tiempos (ms) y los rebotes de la fiesta de los aciertitos, con nombre.
 * `__tests__/noLooseMotion.test.ts` no deja duraciones sueltas: aquí cada
 * número dice qué es. Aquí rebota todo a propósito (es una celebración, la
 * excepción que prevé `design.md`): amortiguación baja = más boing.
 */

// ── Gracias al tocar un emoji (`useTrick`) ──
export const SPIN_MS = 650;
export const FLIP_MS = 750;
export const HOP_UP_MS = 170;
export const SQUASH_MS = 70;
export const STRETCH_MS = 100;
export const JELLY_IN_MS = 90;
export const WOBBLE_EDGE_MS = 60;
export const WOBBLE_STEP_MS = 110;
export const GROW_HOLD_MS = 260;
export const PULSE_MS = 120;

/** Los muelles de esas gracias: duración y amortiguación (0 = no para nunca, 1 = sin rebote). */
export const LAND_SPRING_MS = 450;
export const LAND_DAMPING = 0.3;
export const JELLY_SPRING_MS = 550;
export const JELLY_DAMPING = 0.2;
export const GROW_SPRING_MS = 450;
export const GROW_DAMPING = 0.4;
export const SETTLE_SPRING_MS = 400;
export const SETTLE_DAMPING = 0.6;

// ── Temblor de la pantalla (`useShake`) ──
export const SHAKE_EDGE_MS = 40;
export const SHAKE_STEP_MS = 80;
export const SHAKE_END_MS = 50;

// ── La fiesta (`PartyLayer`) ──
export const RADIAL_MS = 1300;
export const STAMP_IN_MS = 250;
export const STAMP_HOLD_MS = 1100;
export const STAMP_REDUCED_HOLD_MS = 700;
export const STAMP_OUT_MS = 380;
export const STAMP_POP_MS = 700;
export const STAMP_POP_DAMPING = 0.35;
export const STAMP_WIGGLE_EDGE_MS = 90;
export const STAMP_WIGGLE_STEP_MS = 180;
export const RAINBOW_DELAY_MS = 250;
export const RAINBOW_MS = 1700;
