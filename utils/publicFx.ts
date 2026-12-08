/**
 * Nieve y guirnalda de la letra para el público (`/letra`): dónde cae cada
 * copo y dónde cuelga cada bombilla. Determinista (misma semilla → mismo
 * dibujo), para que el HTML exportado y el de la app coincidan y para
 * poder probarlo (`__tests__/publicLyrics.test.ts`). Lógica PURA.
 */
import { PublicFx } from '@/constants/publicScreen';

/** Generador pseudoaleatorio pequeño y estable (mulberry32). */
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

export interface Flake {
  /** Posición horizontal (%). */
  left: number;
  /** Diámetro (px): los grandes están «cerca», caen antes y sin desenfoque. */
  size: number;
  /** Duración de la caída (s). */
  fall: number;
  /** Desfase (s): negativo, para que al abrir ya esté nevando. */
  delay: number;
  /** Deriva lateral total (px) y vaivén (px). */
  drift: number;
  sway: number;
  opacity: number;
  /** Desenfoque (px): profundidad. */
  blur: number;
}

export function snowflakes(count: number, seed = 1912): Flake[] {
  const rnd = seeded(seed);
  const out: Flake[] = [];
  for (let i = 0; i < count; i++) {
    // Tres planos: lejos (pequeños, lentos, borrosos), medio y cerca.
    const depth = rnd();
    const near = depth > 0.8;
    const far = depth < 0.45;
    const size = near ? 6 + rnd() * 4 : far ? 2 + rnd() * 2 : 3.5 + rnd() * 2.5;
    const span = PublicFx.fallMaxS - PublicFx.fallMinS;
    const fall = near
      ? PublicFx.fallMinS + rnd() * span * 0.35
      : far
        ? PublicFx.fallMinS + span * 0.55 + rnd() * span * 0.45
        : PublicFx.fallMinS + span * 0.3 + rnd() * span * 0.4;
    out.push({
      left: rnd() * 100,
      size: Math.round(size * 10) / 10,
      fall: Math.round(fall * 10) / 10,
      delay: -Math.round(rnd() * fall * 10) / 10,
      drift: Math.round((rnd() - 0.5) * 120),
      sway: Math.round(10 + rnd() * 24),
      opacity:
        Math.round((far ? 0.35 + rnd() * 0.25 : 0.6 + rnd() * 0.4) * 100) / 100,
      blur: far ? 1.5 : near ? 0 : 0.5,
    });
  }
  return out;
}

export interface Bulb {
  /** Posición horizontal (%). */
  x: number;
  /** Cuánto cuelga (0–1) en la curva del cable. */
  sag: number;
  /** Color (índice en la paleta de bombillas). */
  color: number;
  /** Ciclo de parpadeo y desfase (s). */
  twinkle: number;
  delay: number;
}

/**
 * Bombillas de la guirnalda para un ancho dado: el cable hace ondas entre
 * los «clavos» y cada bombilla cuelga donde cae en su onda.
 */
export function garland(
  width: number,
  palette: number,
  seed = 2612,
): { bulbs: Bulb[]; waves: number } {
  const rnd = seeded(seed);
  const n = Math.max(6, Math.round((width / 100) * PublicFx.bulbsPer100));
  const waves = Math.max(2, Math.round(n / 4));
  const bulbs: Bulb[] = [];
  const span = PublicFx.twinkleMaxS - PublicFx.twinkleMinS;
  for (let i = 0; i < n; i++) {
    const x = ((i + 0.5) / n) * 100;
    // Seno de la onda: 0 en los clavos, 1 en el punto más bajo.
    const sag = Math.abs(Math.sin((x / 100) * waves * Math.PI));
    const twinkle = PublicFx.twinkleMinS + rnd() * span;
    bulbs.push({
      x: Math.round(x * 100) / 100,
      sag: Math.round(sag * 100) / 100,
      color: i % Math.max(1, palette),
      twinkle: Math.round(twinkle * 10) / 10,
      delay: -Math.round(rnd() * twinkle * 10) / 10,
    });
  }
  return { bulbs, waves };
}
