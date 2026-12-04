/**
 * «Tararéalo o tócalo» → ABC (`05-apuntes-y-partituras.md` §5, paso 4d).
 * Sin IA y sin red: el afinador ya sabe sacar el tono nota a nota
 * (`utils/tuner/detectPitch.ts`); aquí se trocea esa línea de tonos en notas,
 * se cuadra al tempo (como el metrónomo) y sale ABC para revisar y corregir.
 *
 * Para una sola voz (una trompeta, una flauta, alguien tarareando). Lógica
 * PURA: entra una lista de lecturas `{ time, midi }` y sale texto
 * (`__tests__/abcFromPitch.test.ts`). La parte que escucha va aparte.
 *
 * Cómo:
 *  1. Cada lectura se redondea a su semitono; los picos sueltos (una lectura
 *     distinta entre dos iguales) se quitan.
 *  2. Lecturas seguidas con la misma nota = una nota; sin tono (`null`) =
 *     silencio. Lo que dura menos de `minNoteMs` se lo come lo de antes.
 *  3. Se cuadra a semicorcheas del tempo dado, desde la primera nota.
 *  4. Se escribe en ABC con la armadura de la tonalidad, las alteraciones
 *     que arrastra cada compás, barras cada `M:` y ligaduras (`-`) para lo
 *     que cruza una barra.
 */

export interface PitchSample {
  /** ms desde que se empezó a escuchar. */
  time: number;
  /** MIDI (fraccionario vale) o `null` si no suena nada claro. */
  midi: number | null;
}

export interface HeardNote {
  /** MIDI entero o `null` = silencio. */
  midi: number | null;
  start: number;
  end: number;
}

/** Una nota ya cuadrada: empieza y dura en semicorcheas. */
export interface GridNote {
  midi: number | null;
  start: number;
  len: number;
}

export interface AbcFromPitchOptions {
  /** Negras por minuto. */
  bpm: number;
  /** Tonalidad para la armadura («G», «Em», «Bb»…). De serie, C. */
  key?: string;
  /** Compás. De serie, 4/4. */
  meter?: [number, number];
  /** Lo más corto que cuenta como nota (ms). De serie, 90. */
  minNoteMs?: number;
}

const SHARP_ORDER = 'FCGDAEB';
const FLAT_ORDER = 'BEADGCF';
const KEY_FIFTHS: Record<string, number> = {
  C: 0,
  G: 1,
  D: 2,
  A: 3,
  E: 4,
  B: 5,
  'F#': 6,
  'C#': 7,
  F: -1,
  Bb: -2,
  Eb: -3,
  Ab: -4,
  Db: -5,
  Gb: -6,
  Cb: -7,
  Am: 0,
  Em: 1,
  Bm: 2,
  'F#m': 3,
  'C#m': 4,
  'G#m': 5,
  'D#m': 6,
  'A#m': 7,
  Dm: -1,
  Gm: -2,
  Cm: -3,
  Fm: -4,
  Bbm: -5,
  Ebm: -6,
  Abm: -7,
};

/** Las que no tienen armadura propia, por su nombre de siempre. */
const ENHARMONIC: Record<string, string> = {
  'G#': 'Ab',
  'D#': 'Eb',
  'A#': 'Bb',
  'E#': 'F',
  'B#': 'C',
  Fb: 'E',
  Dbm: 'C#m',
  Gbm: 'F#m',
  Cbm: 'Bm',
  'E#m': 'Fm',
  'B#m': 'Cm',
  Fbm: 'Em',
};

/** «m», «menor», «min» o «-» detrás de la nota (no «maj», «mayor», «mix»). */
const MINOR = /^\s*(?:menor\b|min\b|m(?!aj|ay|ix)|-)/i;

/**
 * «G», «Em», «F#m», «Sol», «Lam», «Re menor», «Si♭», «Sol#» → la tonalidad
 * en ABC (o C si no se entiende).
 */
export function abcKey(key: string | undefined): string {
  const k = (key ?? '').trim();
  const es = /^(do|re|mi|fa|sol|la|si)\s*([#b♯♭]?)/i.exec(k);
  const en = /^([A-G])([#b♯♭]?)/.exec(k);
  const m = es ?? en;
  if (!m) return 'C';
  const letter = es
    ? { do: 'C', re: 'D', mi: 'E', fa: 'F', sol: 'G', la: 'A', si: 'B' }[
        es[1].toLowerCase() as 'do'
      ]
    : m[1];
  const minor = MINOR.test(k.slice(m[0].length)) ? 'm' : '';
  let name = letter + acc(m[2]) + minor;
  name = ENHARMONIC[name] ?? name;
  return name in KEY_FIFTHS ? name : 'C';
}

/**
 * Para escribir las notas: la armadura (quintas: + sostenidos, − bemoles) y,
 * en menor, la sensible (un semitono bajo la tónica), que va con sostenido
 * aunque la armadura lleve bemoles (Do♯ en Re menor, no Re♭).
 */
export function keySpelling(key: string | undefined): {
  fifths: number;
  leading?: number;
} {
  const k = abcKey(key);
  const fifths = KEY_FIFTHS[k] ?? 0;
  if (!k.endsWith('m')) return { fifths };
  const tonic =
    (LETTER_PC[k[0]] + (k[1] === '#' ? 1 : k[1] === 'b' ? -1 : 0) + 12) % 12;
  return { fifths, leading: (tonic + 11) % 12 };
}

function acc(a: string): string {
  return a === '♯' ? '#' : a === '♭' ? 'b' : a;
}

/** 1–2: de lecturas a notas oídas (con silencios). */
export function segmentPitch(
  samples: readonly PitchSample[],
  minNoteMs = 90,
): HeardNote[] {
  if (!samples.length) return [];
  const r = samples.map((s) =>
    s.midi == null || !Number.isFinite(s.midi) ? null : Math.round(s.midi),
  );
  // Picos sueltos: una lectura distinta entre dos iguales.
  for (let i = 1; i < r.length - 1; i++) {
    if (r[i - 1] === r[i + 1] && r[i] !== r[i - 1]) r[i] = r[i - 1];
  }
  const out: HeardNote[] = [];
  for (let i = 0; i < r.length; i++) {
    const t = samples[i].time;
    const next = samples[i + 1]?.time ?? t + avgStep(samples);
    const last = out[out.length - 1];
    if (last && last.midi === r[i]) last.end = next;
    else out.push({ midi: r[i], start: t, end: next });
  }
  // Lo que no llega a nota se une a lo de antes (o a lo de después, si es lo
  // primero), y luego se juntan las vecinas iguales.
  // Un silencio corto entre dos notas iguales (picado, respirar) las deja
  // como DOS notas: se lo queda la primera, pero ya no se junta con la otra.
  const merged: (HeardNote & { cut?: boolean })[] = [];
  for (const n of out) {
    const prev = merged[merged.length - 1];
    if (n.end - n.start < minNoteMs && prev) {
      prev.end = n.end;
      if (n.midi == null && prev.midi != null) prev.cut = true;
    } else if (prev && prev.midi === n.midi && !prev.cut) prev.end = n.end;
    else merged.push({ ...n });
  }
  if (merged.length > 1 && merged[0].end - merged[0].start < minNoteMs) {
    merged[1].start = merged[0].start;
    merged.shift();
  }
  return merged.map(({ midi, start, end }) => ({ midi, start, end }));
}

function avgStep(s: readonly PitchSample[]): number {
  if (s.length < 2) return 50;
  return (s[s.length - 1].time - s[0].time) / (s.length - 1);
}

/** 3: cuadrar a semicorcheas desde la primera nota (sin silencios al borde). */
export function quantize(notes: readonly HeardNote[], bpm: number): GridNote[] {
  const first = notes.findIndex((n) => n.midi != null);
  if (first < 0) return [];
  let lastIdx = notes.length - 1;
  while (lastIdx > first && notes[lastIdx].midi == null) lastIdx--;
  const t0 = notes[first].start;
  const grid = 60000 / Math.max(20, bpm) / 4;
  const out: GridNote[] = [];
  for (let i = first; i <= lastIdx; i++) {
    const n = notes[i];
    const s = Math.round((n.start - t0) / grid);
    const e = Math.round((n.end - t0) / grid);
    if (e <= s) continue;
    const prev = out[out.length - 1];
    // Huecos que deja el redondeo: se alarga lo de antes.
    if (prev && prev.start + prev.len < s) prev.len = s - prev.start;
    const start = prev ? Math.max(s, prev.start + prev.len) : s;
    if (e <= start) continue;
    // Dos notas iguales seguidas son dos (las separó un silencio corto);
    // dos silencios, uno.
    if (prev && prev.midi == null && n.midi == null) prev.len = e - prev.start;
    else out.push({ midi: n.midi, start, len: e - start });
  }
  return out;
}

const LETTER_PC: Record<string, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};
const WHITE: Record<number, string> = {
  0: 'C',
  2: 'D',
  4: 'E',
  5: 'F',
  7: 'G',
  9: 'A',
  11: 'B',
};
const SHARP_OF: Record<number, string> = {
  1: 'C',
  3: 'D',
  6: 'F',
  8: 'G',
  10: 'A',
};
const FLAT_OF: Record<number, string> = {
  1: 'D',
  3: 'E',
  6: 'G',
  8: 'A',
  10: 'B',
};

/**
 * La nota en ABC (sin duración) con la armadura (`fifths`) y lo que ya va
 * alterado en el compás (`bar`, que se actualiza). C4 (60) = «C». Las
 * teclas negras van con bemol si la armadura es de bemoles, salvo la
 * sensible de una tonalidad menor (`leading`, ver `keySpelling`).
 */
export function abcPitch(
  midi: number,
  fifths: number,
  bar: Record<string, number>,
  leading?: number,
): string {
  const pc = ((midi % 12) + 12) % 12;
  let letter: string;
  let alt: number;
  if (pc in WHITE) {
    letter = WHITE[pc];
    alt = 0;
  } else if (fifths < 0 && pc !== leading) {
    letter = FLAT_OF[pc];
    alt = -1;
  } else {
    letter = SHARP_OF[pc];
    alt = 1;
  }
  const octave = Math.round((midi - alt - LETTER_PC[letter]) / 12) - 1;
  const name =
    octave >= 5
      ? letter.toLowerCase() + "'".repeat(octave - 5)
      : letter + ','.repeat(Math.max(0, 4 - octave));
  const sig =
    fifths > 0 && SHARP_ORDER.slice(0, fifths).includes(letter)
      ? 1
      : fifths < 0 && FLAT_ORDER.slice(0, -fifths).includes(letter)
        ? -1
        : 0;
  const current = name in bar ? bar[name] : sig;
  if (current === alt) return name;
  bar[name] = alt;
  return (alt === 1 ? '^' : alt === -1 ? '_' : '=') + name;
}

/** Lo que se escribe con una sola figura, en semicorcheas (de mayor a menor). */
const REPRESENTABLE = [16, 12, 8, 6, 4, 3, 2, 1];

/** Semicorcheas → lo que va detrás de la nota con `L:1/8`. */
function lenToken(sixteenths: number): string {
  if (sixteenths === 2) return '';
  if (sixteenths % 2 === 0) return String(sixteenths / 2);
  if (sixteenths === 1) return '/';
  return `${sixteenths}/2`;
}

/** 4: notas cuadradas → la música en ABC (sin cabecera). */
export function gridToAbcMusic(
  notes: readonly GridNote[],
  opts: { key?: string; meter?: [number, number] } = {},
): string {
  const { fifths, leading } = keySpelling(opts.key);
  const [num, den] = opts.meter ?? [4, 4];
  const barLen = Math.max(1, Math.round((num * 16) / den));
  const beat = den === 8 ? 6 : 4;
  let bar: Record<string, number> = {};
  const parts: string[] = [];
  let pos = 0;
  for (const n of notes) {
    let left = n.len;
    let at = n.start;
    while (left > 0) {
      const inBar = barLen - (at % barLen);
      // Solo duraciones que se pueden escribir con una figura (con puntillo
      // como mucho); las demás, en trozos ligados.
      const take = REPRESENTABLE.find((r) => r <= Math.min(left, inBar)) ?? 1;
      const name =
        n.midi == null ? 'z' : abcPitch(n.midi, fifths, bar, leading);
      const tie = n.midi != null && take < left ? '-' : '';
      // Un espacio al empezar cada pulso (las corcheas de un pulso, juntas).
      const sep = parts.length && (at % beat === 0 || take >= beat) ? ' ' : '';
      parts.push(sep + name + lenToken(take) + tie);
      at += take;
      left -= take;
      pos = at;
      if (at % barLen === 0) {
        parts.push(' |');
        bar = {};
      }
    }
  }
  let music = parts.join('').trim();
  if (pos % barLen === 0) music = music.replace(/\s*\|$/, '');
  return music ? `${music} |]` : '';
}

/** Todo: lecturas del afinador → ABC completo, para revisar. */
export function abcFromPitch(
  samples: readonly PitchSample[],
  opts: AbcFromPitchOptions,
): string {
  const notes = quantize(segmentPitch(samples, opts.minNoteMs), opts.bpm);
  const music = gridToAbcMusic(notes, opts);
  if (!music) return '';
  const [num, den] = opts.meter ?? [4, 4];
  return [
    'X:1',
    `M:${num}/${den}`,
    'L:1/8',
    `Q:1/4=${Math.round(opts.bpm)}`,
    `K:${abcKey(opts.key)}`,
    music,
  ].join('\n');
}
