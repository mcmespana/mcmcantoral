/**
 * **Revisión de tono de las partituras** (usuario, 16/12/2026: «no sé en qué
 * tono he escrito las partituras y alguna puede estar mal»).
 *
 * La regla (`mcmapp-cantoral/scripts/admin/README.md`, «En qué tono se
 * guarda»): una partitura se guarda en el **tono de los acordes** (lo que pisa
 * la guitarra, como si no hubiera cejilla) y en **nota real** (no la de la
 * trompeta en Si♭). La hoja le suma después el tono, la cejilla y el
 * instrumento de cada uno (`abcTransposeFor`, `utils/songDocument.ts`, y
 * `resolveVoicing`). Así, si mañana la cejilla 3 pasa a ser la 4, no hay que
 * reescribir nada.
 *
 * Aquí se mira la **armadura** (`K:`) de cada partitura contra el tono de los
 * acordes de la canción y, si no cuadra, se dice por qué parece que está
 * así (escrita en lo que suena con la cejilla, o para trompeta en Si♭…) y
 * cuánto hay que moverla. Se compara la armadura, no la tónica: La menor y Do
 * mayor son la misma (muchos programas dicen «Do mayor» a lo que está en La
 * menor).
 *
 * El tono «de verdad» son los **acordes**, no el `{key:}`: la hoja sube la
 * partitura lo mismo que los acordes (más la cejilla). Si el `{key:}` no
 * cuadra con los acordes, también se avisa y se compara con los acordes.
 *
 * Lo mismo en el admin (`scripts/tonos_abc.py` y `abcToneCheck` en
 * `static/partituras.js` de `mcmapp-cantoral`), con los mismos casos de
 * prueba. Lógica PURA (`__tests__/abcToneCheck.test.ts`).
 */
import { transposeAbc } from '@/utils/abcCompose';
import { passingChord } from '@/utils/chordNotation';

const LETTER_PC: Record<string, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};
/** Semitonos de la tónica del modo a la de su mayor (misma armadura). */
const MODE_TO_MAJOR: Record<string, number> = {
  '': 0,
  maj: 0,
  ion: 0,
  m: 3,
  min: 3,
  aeo: 3,
  dor: 10,
  phr: 8,
  lyd: 7,
  mix: 5,
  loc: 1,
};
const ES_MAJOR = [
  'Do',
  'Re♭',
  'Re',
  'Mi♭',
  'Mi',
  'Fa',
  'Fa♯',
  'Sol',
  'La♭',
  'La',
  'Si♭',
  'Si',
];
const ES_MINOR = [
  'Do',
  'Do♯',
  'Re',
  'Mi♭',
  'Mi',
  'Fa',
  'Fa♯',
  'Sol',
  'Sol♯',
  'La',
  'Si♭',
  'Si',
];

const mod12 = (n: number) => ((n % 12) + 12) % 12;
/** −6…+5: el camino corto. */
export const wrap12 = (n: number) => mod12(n + 6) - 6;

export interface ParsedKey {
  /** Tónica (0 = Do). */
  pc: number;
  minor: boolean;
  /** La tónica de su mayor: lo que define la armadura. */
  major: number;
}

/**
 * Un tono de canción o de ABC: «G», «Am», «Bb», «F#m», «Ddor», «Sol», «Lam»,
 * «Si♭». `null` si no se entiende (o `K:none`).
 */
export function parseKeyName(
  name: string | null | undefined,
): ParsedKey | null {
  const k = String(name ?? '')
    .trim()
    .replace(/♯/g, '#')
    .replace(/♭/g, 'b');
  if (!k) return null;
  const es = /^(do|re|mi|fa|sol|la|si)([#b]?)\s*(.*)$/i.exec(k);
  const en = /^([A-G])([#b]?)\s*(.*)$/.exec(k);
  const m = es ?? en;
  if (!m) return null;
  const ES: Record<string, string> = {
    do: 'C',
    re: 'D',
    mi: 'E',
    fa: 'F',
    sol: 'G',
    la: 'A',
    si: 'B',
  };
  const letter = es ? ES[m[1].toLowerCase()] : m[1];
  const pc = mod12(
    LETTER_PC[letter] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0),
  );
  const rest = m[3].trim();
  const mode = /^maj/i.test(rest)
    ? 'maj'
    : /^m(?!aj)/.test(rest) || /^min/i.test(rest)
      ? 'm'
      : (/^(ion|aeo|dor|phr|lyd|mix|loc)/i.exec(rest)?.[1].toLowerCase() ?? '');
  return {
    pc,
    minor: mode === 'm' || mode === 'aeo',
    major: mod12(pc + MODE_TO_MAJOR[mode]),
  };
}

/** «Mi♭», «Lam» (en español, como en el admin). */
export function keyLabelEs(pc: number, minor: boolean): string {
  return minor ? `${ES_MINOR[mod12(pc)]}m` : ES_MAJOR[mod12(pc)];
}

/** El `K:` de una partitura (el primero de la cabecera); `''` si no lleva. */
export function abcKeyOf(abc: string): string {
  const m = /^\s*K:\s*([^%\n]*)/m.exec(abc);
  return m ? m[1].trim() : '';
}

// ─── El tono de los acordes ──────────────────────────────────────────────────

/** Grado (semitonos sobre la tónica mayor) → calidad del acorde diatónico. */
const DIATONIC: Record<number, 'maj' | 'min' | 'dim'> = {
  0: 'maj',
  2: 'min',
  4: 'min',
  5: 'maj',
  7: 'maj',
  9: 'min',
  11: 'dim',
};

const START = /^\s*\{\s*(?:start_of_abc|soa)\b/i;
const END = /^\s*\{\s*(?:end_of_abc|eoa)\s*\}\s*$/i;

/** Los acordes `[X]` de la letra (no los de dentro de las partituras). */
export function songChords(content: string | null | undefined): string[] {
  const out: string[] = [];
  let inAbc = false;
  for (const line of String(content ?? '').split(/\r?\n/)) {
    if (!inAbc && START.test(line)) {
      inAbc = true;
      continue;
    }
    if (inAbc) {
      if (END.test(line)) inAbc = false;
      continue;
    }
    if (/^\s*\{/.test(line)) continue;
    const rx = /\[([^\]]+)\]/g;
    let m: RegExpExecArray | null;
    while ((m = rx.exec(line))) out.push(m[1].trim());
  }
  return out;
}

function chordInfo(
  chord: string,
): { root: number; q: 'maj' | 'min' | 'dim' | 'any' } | null {
  const m = /^([A-G])([#b]?)(.*)$/.exec(
    (passingChord(chord) ?? chord).replace(/♯/g, '#').replace(/♭/g, 'b'),
  );
  if (!m) return null;
  const rest = m[3].split('/')[0];
  const q = /^(dim|°|o(?![a-z]))/.test(rest)
    ? 'dim'
    : /^m(?!aj)/.test(rest)
      ? 'min'
      : /^(5|sus)/.test(rest)
        ? 'any'
        : 'maj';
  return {
    root: mod12(LETTER_PC[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0)),
    q,
  };
}

/** Lo bien que casan los acordes con cada tono mayor (12 puntuaciones). */
export function chordKeyScores(chords: readonly string[]): number[] {
  const infos = chords.map(chordInfo).filter((x) => x !== null);
  return Array.from({ length: 12 }, (_, t) => {
    let s = 0;
    infos.forEach((c) => {
      const want = DIATONIC[mod12(c.root - t)];
      if (!want) return;
      s += c.q === want || c.q === 'any' ? 2 : 0;
    });
    const tonic = (c: (typeof infos)[number] | undefined, w: number) =>
      c && c.q !== 'dim'
        ? (mod12(c.root - t) === 0 && c.q !== 'min') ||
          (mod12(c.root - t) === 9 && c.q !== 'maj')
          ? w
          : 0
        : 0;
    return s + tonic(infos[infos.length - 1], 4) + tonic(infos[0], 2);
  });
}

/**
 * El tono que dicen los acordes (la tónica de su mayor: la armadura) y si
 * está claro (hacen falta unos cuantos acordes). `null` sin acordes.
 */
export function chordKey(
  chords: readonly string[],
): { major: number; scores: number[] } | null {
  if (chords.filter((c) => chordInfo(c)).length < 4) return null;
  const scores = chordKeyScores(chords);
  let best = 0;
  scores.forEach((s, i) => {
    if (s > scores[best]) best = i;
  });
  return { major: best, scores };
}

// ─── Las notas de la partitura ──────────────────────────────────────────────

/** Armadura (quintas: +sostenidos, −bemoles) de una mayor. */
const fifthsOf = (major: number) => wrap12(major * 7);

/**
 * Las notas que suenan (clase de altura, 0 = Do) con la armadura del `K:`
 * y las alteraciones del compás. Sin cifrados, adornos ni cabeceras.
 */
export function abcNotePcs(abc: string, major: number): number[] {
  const f = fifthsOf(major);
  const sig = (l: string) =>
    f > 0 && 'FCGDAEB'.slice(0, f).includes(l)
      ? 1
      : f < 0 && 'BEADGCF'.slice(0, -f).includes(l)
        ? -1
        : 0;
  const ACC: Record<string, number> = {
    '^^': 2,
    '^': 1,
    __: -2,
    _: -1,
    '=': 0,
  };
  const music = abc
    .split('\n')
    .filter((l) => !/^\s*[A-Za-z]:/.test(l) && !/^\s*%/.test(l))
    .join('\n')
    .replace(/"[^"]*"/g, ' ')
    .replace(/![^!]*!/g, ' ')
    .replace(/\[[A-Za-z]:[^\]]*\]/g, ' ');
  const out: number[] = [];
  let bar: Record<string, number> = {};
  const rx = /(\|)|(\^\^|\^|__|_|=)?([A-Ga-g])/g;
  let m: RegExpExecArray | null;
  while ((m = rx.exec(music))) {
    if (m[1]) {
      bar = {};
      continue;
    }
    const L = m[3].toUpperCase();
    if (m[2] !== undefined) bar[L] = ACC[m[2]];
    out.push(mod12(LETTER_PC[L] + (L in bar ? bar[L] : sig(L))));
  }
  return out;
}

const MAJOR_SCALE = [0, 2, 4, 5, 7, 9, 11];
/** Cuántas notas caen en la escala mayor de `major`. */
const fit = (pcs: readonly number[], major: number) =>
  pcs.filter((p) => MAJOR_SCALE.includes(mod12(p - major))).length;

// ─── La revisión ────────────────────────────────────────────────────────────

/** Por qué parece que está así. */
export type ToneReason =
  | 'sonando' // en lo que suena con la cejilla
  | 'sib' // para trompeta / clarinete en Si♭ (+2)
  | 'sonando+sib'
  | 'mib' // para saxo alto en Mi♭ (−3)
  | 'sonando+mib';

/**
 * Qué hacer: nada; moverla `fix` semitonos; solo está mal la armadura (las
 * notas ya casan con los acordes: cambiar el `K:`, no moverla); o mirar cuál
 * de los dos tonos (el `{key:}` o el de los acordes) es el bueno.
 */
export type ToneAction = 'none' | 'transpose' | 'armadura' | 'mirar-tono';

export interface ToneCheck {
  ok: boolean;
  action: ToneAction;
  /** «Mi♭» (lo que dice su `K:`; «Do» si no lleva). */
  written: string;
  /** «Do»: en el que debería estar (el de los acordes). */
  expected: string;
  /** Semitonos de lo que debería a lo que está (−6…+5). */
  off: number;
  /** Semitonos para arreglarla (con `action: 'transpose'`; si no, 0). */
  fix: number;
  reasons: ToneReason[];
  /** No lleva `K:` (se lee como Do). */
  noKey: boolean;
  /** El `{key:}` no cuadra con los acordes: `{declared: 'Fa', chords: 'Do'}`. */
  keyMismatch?: { declared: string; chords: string };
  /** Lo que se le dice a quien la revisa. */
  text: string;
}

/** El tono de los acordes con que se compara (el `{key:}` o, si no cuadra, el de los acordes). */
export function songToneRef(
  songKey: string | null | undefined,
  content: string | null | undefined,
): {
  major: number;
  minor: boolean;
  /** La mayor del `{key:}` (si lo hay). */
  declared?: number;
  keyMismatch?: { declared: string; chords: string };
} | null {
  const declared = parseKeyName(songKey);
  const guess = chordKey(songChords(content));
  if (!declared) {
    return guess ? { major: guess.major, minor: false } : null;
  }
  if (
    guess &&
    guess.major !== declared.major &&
    guess.scores[declared.major] < guess.scores[guess.major] * 0.8
  ) {
    return {
      major: guess.major,
      minor: declared.minor,
      declared: declared.major,
      keyMismatch: {
        declared: keyLabelEs(declared.pc, declared.minor),
        chords: keyLabelEs(
          declared.minor ? guess.major + 9 : guess.major,
          declared.minor,
        ),
      },
    };
  }
  return {
    major: declared.major,
    minor: declared.minor,
    declared: declared.major,
  };
}

const semis = (n: number) =>
  `${Math.abs(n)} ${Math.abs(n) === 1 ? 'semitono' : 'semitonos'}`;

/**
 * ¿Está esta partitura en el tono de los acordes de la canción? `capo`: la
 * cejilla de la canción (el `{capo:}`); `content`, el `.cho` (para mirar
 * los acordes). `null` si la canción no dice tono ni tiene acordes con que
 * adivinarlo, o si la partitura no tiene tono (`K:none`).
 *
 * Antes de proponer moverla se miran sus **notas**: si ya casan con el tono
 * de los acordes tan bien como con su armadura, lo que está mal es el `K:`
 * (se copió de un `{key:}` equivocado), no la música (salvo que esté justo lo
 * que sube la cejilla). Y si su armadura es
 * la del `{key:}` pero los acordes dicen otro, no se adivina: se pide mirar.
 */
export function abcToneCheck(
  abc: string,
  songKey: string | null | undefined,
  capo: number | null | undefined,
  content?: string | null,
): ToneCheck | null {
  const ref = songToneRef(songKey, content);
  if (!ref) return null;
  const kName = abcKeyOf(abc);
  const noKey = !kName;
  const k = noKey ? null : parseKeyName(kName);
  if (!noKey && !k) return null; // `K:none`, percusión…
  const wk = k ?? { pc: 0, minor: false, major: 0 };
  const off = wrap12(wk.major - ref.major);
  const c = capo && capo > 0 ? capo : 0;
  const reasons: ToneReason[] = [];
  let action: ToneAction = 'none';
  if (off !== 0) {
    const pcs = abcNotePcs(abc, wk.major);
    const better = fit(pcs, ref.major) - fit(pcs, wk.major);
    // Con pocas notas distintas casa igual con los dos tonos: si está justo
    // lo que sube la cejilla, está escrita en lo que suena.
    const sounding = c > 0 && off === wrap12(c);
    if (pcs.length && (better > 0 || (better === 0 && !sounding))) {
      action = 'armadura';
    } else if (ref.keyMismatch && wk.major === ref.declared) {
      action = 'mirar-tono';
    } else {
      action = 'transpose';
      if (sounding) reasons.push('sonando');
      if (off === 2) reasons.push('sib');
      if (c && off === wrap12(c + 2)) reasons.push('sonando+sib');
      if (off === -3) reasons.push('mib');
      if (c && off === wrap12(c - 3)) reasons.push('sonando+mib');
    }
  }
  const minor = wk.minor;
  const written = keyLabelEs(wk.pc, minor);
  const expected = keyLabelEs(minor ? ref.major + 9 : ref.major, minor);
  const WHY: Record<ToneReason, string> = {
    sonando: `parece escrita en lo que suena con la cejilla ${c}`,
    sib: 'parece escrita para trompeta o clarinete en Si♭',
    'sonando+sib': `parece escrita en lo que suena con la cejilla ${c} y para trompeta en Si♭`,
    mib: 'parece escrita para saxo alto en Mi♭',
    'sonando+mib': `parece escrita en lo que suena con la cejilla ${c} y para saxo alto en Mi♭`,
  };
  let text: string;
  if (off === 0) {
    text = `En ${written}, el tono de los acordes.`;
  } else if (action === 'armadura') {
    text = `La armadura dice ${written}, pero las notas ya casan con ${expected} (el tono de los acordes): revisa solo el K:, no la muevas.`;
  } else if (action === 'mirar-tono') {
    text = `Está en ${written}, como dice el {key:}, pero los acordes parecen estar en ${expected}. Mira cuál de los dos es el bueno antes de moverla.`;
  } else {
    const why = reasons.length
      ? ` (${reasons.map((r) => WHY[r]).join('; o ')})`
      : '';
    text = `Está en ${written} y debería estar en ${expected}${why}. ${
      off < 0 ? 'Súbela' : 'Bájala'
    } ${semis(off)}.`;
  }
  if (noKey) text += ' No lleva K: (se lee como Do).';
  if (ref.keyMismatch && action !== 'mirar-tono') {
    text += ` Ojo: el {key:} dice ${ref.keyMismatch.declared} pero los acordes están en ${ref.keyMismatch.chords}: corrige el {key:}.`;
  }
  return {
    ok: off === 0 && !ref.keyMismatch,
    action,
    written,
    expected,
    off,
    fix: action === 'transpose' ? -off : 0,
    reasons,
    noKey,
    keyMismatch: ref.keyMismatch,
    text,
  };
}

// ─── Subir o bajar una partitura del `.cho` ─────────────────────────────────

/** Dónde está cada partitura en el `.cho` (líneas de `{start_of_abc}` y `{end_of_abc}`). */
export function abcBlockRanges(
  content: string,
): { start: number; end: number; label: string }[] {
  const out: { start: number; end: number; label: string }[] = [];
  let open: { start: number; label: string } | null = null;
  content.split('\n').forEach((line, i) => {
    if (!open) {
      const m =
        /^\s*\{\s*(?:start_of_abc|soa)\b\s*(?::\s*(.*?))?\s*\}\s*$/i.exec(line);
      if (m) open = { start: i, label: (m[1] ?? '').trim() };
      return;
    }
    if (END.test(line)) {
      out.push({ start: open.start, end: i, label: open.label });
      open = null;
    }
  });
  return out;
}

/**
 * El `.cho` con la partitura `index` (por orden) `n` semitonos más arriba
 * (o abajo): armadura, notas y cifrados (`transposeAbc`). Lo demás, igual.
 */
export function transposeAbcBlock(
  content: string,
  index: number,
  n: number,
): string {
  const r = abcBlockRanges(content)[index];
  if (!r || !wrap12(n)) return content;
  const lines = content.split('\n');
  const body = lines.slice(r.start + 1, r.end).join('\n');
  const next = transposeAbc(body, n);
  if (next === body) return content;
  lines.splice(r.start + 1, r.end - r.start - 1, ...next.split('\n'));
  return lines.join('\n');
}
