/**
 * Las notas que bailan en la pantalla de actualización
 * (`components/OTADancingNotes.tsx`).
 *
 * Todo sale de una tabla fija (nada de `Math.random` en el render: las notas
 * no cambian de sitio al repintar) y de los tokens de la app: los tamaños, de
 * la escala tipográfica; las distancias, de `spacing`; el tempo, de
 * `durations`. `noteFrame` es el cálculo de un fotograma y es un worklet: lo
 * ejecuta el hilo de UI.
 */
import { durations } from '@/constants/animations';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';

export const NOTE_GLYPHS = ['♪', '♫', '♬', '♩'] as const;

/** Qué color de la paleta decorativa lleva cada nota. */
export type NoteTone = 'accent' | 'ember' | 'soft' | 'deep';

export interface NoteSpec {
  glyph: (typeof NOTE_GLYPHS)[number];
  tone: NoteTone;
  /** Dónde cae, como fracción del ancho (0 = izquierda, 1 = derecha). */
  x: number;
  /** Cuándo va en su subida al empezar (0–1): reparte las notas por la pantalla. */
  phase: number;
  /** Tamaño del glifo (pt). */
  size: number;
  /** Lo que tarda en cruzar la pantalla de abajo arriba (ms). */
  riseMs: number;
  /** Cuánto se balancea a los lados (pt). */
  sway: number;
  /** Cuántos balanceos da en una subida (entero: el bucle no da tirones). */
  turns: number;
  /** Cuánto se inclina (grados). */
  tilt: number;
  /** Opacidad máxima. */
  opacity: number;
}

/** El tamaño de partida: un `h2`. Las notas son múltiplos de él. */
const UNIT = typography.h2.fontSize ?? 0;
/** Subida más rápida: ocho «latidos» de `durations.hero`. */
const RISE_BASE_MS = durations.hero * 8;
const SWAY = spacing.md;

const n = (
  glyph: NoteSpec['glyph'],
  tone: NoteTone,
  x: number,
  phase: number,
  scale: number,
  slow: number,
  sway: number,
  turns: number,
  tilt: number,
  opacity: number,
): NoteSpec => ({
  glyph,
  tone,
  x,
  phase,
  size: Math.round(UNIT * scale),
  riseMs: Math.round(RISE_BASE_MS * slow),
  sway: SWAY * sway,
  turns,
  tilt,
  opacity,
});

/** Doce notas: pocas para ir ligero, las justas para que parezca una fiesta. */
export const NOTE_SPECS: readonly NoteSpec[] = [
  n('♪', 'accent', 0.08, 0.0, 1.6, 1.0, 1.0, 3, 14, 0.85),
  n('♫', 'ember', 0.24, 0.35, 2.2, 1.5, 1.4, 3, 10, 0.7),
  n('♬', 'soft', 0.42, 0.7, 1.2, 1.2, 0.8, 4, 18, 0.75),
  n('♩', 'deep', 0.58, 0.15, 1.8, 1.8, 1.2, 3, 12, 0.6),
  n('♪', 'ember', 0.74, 0.55, 2.6, 1.3, 1.6, 3, 8, 0.65),
  n('♫', 'accent', 0.9, 0.9, 1.4, 1.0, 0.9, 4, 16, 0.85),
  n('♬', 'deep', 0.16, 0.6, 2.8, 1.9, 1.5, 3, 9, 0.5),
  n('♩', 'soft', 0.34, 0.1, 1.1, 1.1, 0.7, 5, 20, 0.8),
  n('♪', 'accent', 0.5, 0.45, 2.0, 1.6, 1.3, 3, 11, 0.7),
  n('♫', 'deep', 0.66, 0.85, 1.3, 1.25, 1.0, 4, 15, 0.7),
  n('♬', 'ember', 0.82, 0.25, 2.4, 1.7, 1.5, 3, 10, 0.6),
  n('♩', 'accent', 0.97, 0.5, 1.5, 1.4, 0.8, 4, 17, 0.75),
];

export interface NoteFrame {
  translateX: number;
  translateY: number;
  rotate: number;
  scale: number;
  opacity: number;
}

/**
 * El fotograma de una nota en el punto `q` (0–1) de su subida: sube de abajo
 * arriba, se balancea (seno), se inclina y «late» un poco de tamaño. Aparece y
 * desaparece con un fundido, así que al dar la vuelta el bucle no se ve.
 */
export function noteFrame(
  spec: NoteSpec,
  q: number,
  height: number,
  staticFrame = false,
): NoteFrame {
  'worklet';
  const angle = 2 * Math.PI * spec.turns * q;
  const travel = height + spec.size * 2;
  const rise = height - q * travel;
  let fade = 1;
  if (!staticFrame) {
    if (q < 0.12) fade = q / 0.12;
    else if (q > 0.85) fade = (1 - q) / 0.15;
  }
  return {
    translateX: Math.sin(angle) * spec.sway,
    translateY: rise,
    rotate: Math.sin(angle + 1) * spec.tilt,
    scale: 1 + 0.1 * Math.sin(angle * 2),
    opacity: spec.opacity * (staticFrame ? 0.6 : fade),
  };
}
