/**
 * Escribir una partitura sin saber ABC, dentro de la app (cola 4d): lo que
 * hace el teclado de piano (añadir nota, silencio, compás, quitar lo último)
 * y meter el bloque `{start_of_abc: Violín · Intro}` … `{end_of_abc}` en el
 * `.cho` del editor. Lo mismo que la pestaña 🎼 Partitura del admin del
 * cantoral (`mcmapp-cantoral/scripts/admin/static/partituras.js`), en
 * TypeScript. Lógica PURA (`__tests__/abcCompose.test.ts`).
 */
import { abcKey, abcPitch, keySpelling } from '@/utils/abcFromPitch';

const isHeader = (l: string) => /^[A-Za-z]:/.test(l.trim());

function headerValue(src: string, letter: string): string {
  const m = new RegExp(`^${letter}:\\s*(.*)$`, 'm').exec(src);
  return m ? m[1].trim() : '';
}

/**
 * Cabecera de una partitura nueva, en el tono de la canción y en 4/4: con
 * compás, el teclado pone las barras solo (`appendNote`) y la partitura
 * reparte los compases por renglones en vez de apelotonarse en uno.
 */
export function newAbc(songKey: string | undefined): string {
  return `X:1\nM:4/4\nL:1/8\nK:${abcKey(songKey)}\n`;
}

/** Lo que dura un compás, en redondas (`M:3/4` → 3/4); 0 si no hay compás. */
function meterOf(src: string): number {
  const m = headerValue(src, 'M');
  if (m === 'C') return 1;
  if (m === 'C|') return 1;
  const f = /^(\d+)\s*\/\s*(\d+)/.exec(m);
  return f ? Number(f[1]) / Number(f[2]) : 0;
}

/** Lo que llevamos del compás en curso (desde la última barra), en redondas. */
function barSoFar(src: string): number {
  const music = src
    .split('\n')
    .filter((l) => !isHeader(l))
    .join(' ')
    .replace(/"[^"]*"/g, '')
    .replace(/![^!]*!/g, '');
  return groupLength(music.slice(music.lastIndexOf('|') + 1), src);
}

/** Lo que va alterado en el compás en curso (desde la última barra). */
function barAccidentals(src: string): Record<string, number> {
  const music = src
    .split('\n')
    .filter((l) => !isHeader(l))
    .join('\n')
    .replace(/"[^"]*"/g, '')
    .replace(/![^!]*!/g, '');
  const bar = music.slice(music.lastIndexOf('|') + 1);
  const acc: Record<string, number> = {};
  const rx = /(\^\^|\^|__|_|=)?([A-Ga-g])([,']*)/g;
  let m: RegExpExecArray | null;
  while ((m = rx.exec(bar))) {
    if (!m[1]) continue;
    acc[m[2] + m[3]] =
      { '^^': 2, '^': 1, __: -2, _: -1, '=': 0 }[m[1] as '^'] ?? 0;
  }
  return acc;
}

/** La nota `midi` tal como se escribe al final de `src`. */
export function noteAt(src: string, midi: number): string {
  const { fifths, leading } = keySpelling(headerValue(src, 'K'));
  return abcPitch(midi, fifths, barAccidentals(src), leading);
}

function unit(src: string): number {
  const m = /^(\d+)\s*\/\s*(\d+)/.exec(headerValue(src, 'L'));
  return m ? Number(m[1]) / Number(m[2]) : 1 / 8;
}

/** Duración en redondas (1/4 = negra) → lo que va detrás de la nota. */
export function durToken(dur: number, src: string): string {
  const r = dur / unit(src);
  const near = (x: number) => Math.abs(x - Math.round(x)) < 1e-9;
  if (Math.abs(r - 1) < 1e-9) return '';
  if (near(r)) return String(Math.round(r));
  for (const d of [2, 4, 8, 16]) {
    if (near(r * d)) {
      const k = Math.round(r * d);
      return k === 1 ? '/'.repeat(Math.log2(d)) : `${k}/${d}`;
    }
  }
  return '';
}

function groupLength(group: string, src: string): number {
  const u = unit(src);
  let total = 0;
  const rx = /(?:\^\^|\^|__|_|=)?[A-Ga-gz][,']*(\d*)(\/*)(\d*)/g;
  let m: RegExpExecArray | null;
  while ((m = rx.exec(group))) {
    let len = m[1] ? Number(m[1]) : 1;
    if (m[2]) len /= m[3] ? Number(m[3]) : 2 ** m[2].length;
    total += len * u;
  }
  return total;
}

/**
 * Añade una nota (`midi`) o un silencio (`null`) de `dur` redondas. Las más
 * cortas que una negra se juntan hasta completar el pulso (las corcheas van
 * unidas por su barra); las demás, separadas.
 */
export function appendNote(
  src: string,
  midi: number | null,
  dur: number,
): string {
  const base = src.replace(/\s+$/, '');
  const token = (midi == null ? 'z' : noteAt(base, midi)) + durToken(dur, base);
  const lastLine = base.split('\n').pop() ?? '';
  if (isHeader(lastLine)) return `${base}\n${token}`;
  const group = (/[^\s|]*$/.exec(lastLine) ?? [''])[0];
  const len = groupLength(group, base);
  const glue = group && dur < 1 / 4 && len > 0 && len < 1 / 4 - 1e-9;
  const out = base + (glue ? '' : ' ') + token;
  // Compás completo: la barra va sola (quien no sabe solfeo no la pone).
  const meter = meterOf(out);
  return meter && barSoFar(out) >= meter - 1e-9 ? `${out} |` : out;
}

/** Fin de compás (nunca dos seguidos). */
export function appendBar(src: string): string {
  const base = src.replace(/\s+$/, '');
  if (/\|\]?$/.test(base) || isHeader(base.split('\n').pop() ?? '')) {
    return base + (isHeader(base.split('\n').pop() ?? '') ? '\n' : '');
  }
  return `${base} |`;
}

/** Quita lo último (nota, silencio o barra); la cabecera no se toca. */
export function undoLast(src: string): string {
  let base = src.replace(/\s+$/, '');
  // Una barra que cierra un compás completo la puso el teclado: ⌫ quita la
  // nota con ella (una barra puesta a mano a medio compás se quita sola).
  if (/[^|\]\s]\s*\|$/.test(base)) {
    const before = base.replace(/\s*\|$/, '');
    const meter = meterOf(base);
    if (meter && barSoFar(before) >= meter - 1e-9) base = before;
  }
  if (isHeader(base.split('\n').pop() ?? '')) return `${base}\n`;
  const out = base
    .replace(/(\|\]?|(?:\^\^|\^|__|_|=)?[A-Ga-gz][,']*\d*\/*\d*-?)$/, '')
    .replace(/[ \t]+$/, '');
  return isHeader(out.split('\n').pop() ?? '') ? `${out}\n` : out;
}

/** ¿Hay alguna nota (o silencio) después de la cabecera? */
export function hasMusic(src: string): boolean {
  return src
    .split('\n')
    .filter((l) => !isHeader(l))
    .some((l) => /[A-Ga-gz]/.test(l));
}

/** Cierra la partitura con `|]` si no lo lleva. */
export function finishAbc(src: string): string {
  const base = src.replace(/\s+$/, '');
  if (/\|\]$/.test(base)) return base;
  return /\|$/.test(base) ? `${base}]` : `${base} |]`;
}

/** Cambia la música (lo que no es cabecera) por `music`. */
export function replaceMusic(src: string, music: string): string {
  const head = src.split('\n').filter((l) => isHeader(l) && l.trim());
  return [...head, music].join('\n');
}

const META =
  /^\{\s*(title|t|subtitle|st|artist|author|key|capo|tempo|time|tags|subcategoria|tambien_en|duracion|comentario|youtube|audio|spotify|drive|link|ritmo|album|tiempo_liturgico|fuente)\s*:/i;

/** Dónde va: al empezar, en un punto de la canción (un solo) o al final. */
export type AbcPlace = 'intro' | 'here' | 'outro';

const ABC_START = /^\{\s*(start_of_abc|soa)\b/i;
const ABC_END = /^\{\s*(end_of_abc|eoa)\s*\}$/i;

/**
 * Las líneas de letra del `.cho` (sin acordes ni directivas), para elegir
 * «antes de qué línea» va un solo. `line` es el índice en
 * `content.split('\n')`, como `data-line` en la hoja.
 */
export function lyricLines(content: string): { line: number; text: string }[] {
  const out: { line: number; text: string }[] = [];
  let inAbc = false;
  content.split('\n').forEach((raw, line) => {
    const t = raw.trim();
    if (ABC_START.test(t)) inAbc = true;
    if (inAbc) {
      if (ABC_END.test(t)) inAbc = false;
      return;
    }
    if (!t || t.startsWith('{')) return;
    const text = t
      .replace(/\[[^\]]*\]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (text) out.push({ line, text });
  });
  return out;
}

/**
 * Mete el bloque en el `.cho`: `intro`, antes de la primera línea de letra
 * (después de la cabecera y de las partituras que ya haya); `here`, justo
 * antes de la línea `line` (un solo en medio); `outro`, al final, separado
 * por una línea en blanco.
 */
export function placeAbcBlock(
  content: string,
  label: string,
  abc: string,
  place: AbcPlace,
  line?: number,
): string {
  const lines = content.split('\n');
  const block = [
    `{start_of_abc: ${label}}`,
    ...abc.replace(/\s+$/, '').split('\n'),
    '{end_of_abc}',
  ];
  let at: number;
  if (place === 'here' && line !== undefined) {
    at = Math.max(0, Math.min(line, lines.length));
  } else if (place === 'intro' || place === 'here') {
    at = lines.length;
    let inAbc = false;
    for (let i = 0; i < lines.length; i++) {
      const t = lines[i].trim();
      if (ABC_START.test(t)) inAbc = true;
      if (inAbc) {
        if (ABC_END.test(t)) inAbc = false;
        continue;
      }
      if (!t || META.test(t)) continue;
      at = i;
      break;
    }
  } else {
    at = lines.length;
    while (at > 0 && !lines[at - 1].trim()) at--;
    if (at > 0) block.unshift('');
  }
  lines.splice(at, 0, ...block);
  return lines.join('\n');
}

// ─── En qué tono está escrita ─────────────────────────────────────────────────
// Las partituras se guardan en el tono de los acordes (el `{key:}`, sin
// cejilla): la hoja les suma después el tono y la cejilla de cada uno
// (`abcTransposeFor`, `utils/songDocument.ts`). Quien la graba o la escribe
// suele hacerlo en lo que suena (Do con cejilla 2 → Re), así que al ponerla se
// pregunta y se baja. Lo mismo que el admin (`abcStoreShift`, `partituras.js`).

const PC_OF: Record<string, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};
const MAJOR_AT = [
  'C',
  'Db',
  'D',
  'Eb',
  'E',
  'F',
  'F#',
  'G',
  'Ab',
  'A',
  'Bb',
  'B',
];
const MINOR_AT = [
  'Cm',
  'C#m',
  'Dm',
  'Ebm',
  'Em',
  'Fm',
  'F#m',
  'Gm',
  'G#m',
  'Am',
  'Bbm',
  'Bm',
];
const ES_AT = [
  'Do',
  'Do♯',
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
const ES_MINOR_AT = [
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
/** −6…+5: el camino corto, para no irse de octava. */
const wrap = (n: number) => mod12(n + 6) - 6;

function tonicOf(key: string): { pc: number; minor: boolean } {
  const k = abcKey(key);
  return {
    pc: mod12(PC_OF[k[0]] + (k[1] === '#' ? 1 : k[1] === 'b' ? -1 : 0)),
    minor: k.endsWith('m'),
  };
}

/** El tono de la canción `semis` más arriba, para leerlo: «Re», «Mi♭», «Lam». */
export function keyLabel(songKey: string | undefined, semis = 0): string {
  if (!songKey || !songKey.trim()) return '';
  const { pc, minor } = tonicOf(songKey);
  const i = mod12(pc + semis);
  return minor ? `${ES_MINOR_AT[i]}m` : ES_AT[i];
}

/** Semitonos para pasar lo escrito al tono de los acordes. */
export function storeShift(
  written: 'acordes' | 'sonando',
  capo: number | undefined,
): number {
  return written === 'sonando' && capo && capo > 0 ? wrap(-capo) : 0;
}

/** «D7/F#» `semis` más arriba, con bemoles si la armadura nueva es de bemoles. */
function transposeChord(chord: string, semis: number, flats: boolean): string {
  const SH = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const FL = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
  return chord.replace(/(^|\/)([A-G])([#b]?)/g, (_m, pre, l, a) => {
    const pc = mod12(PC_OF[l] + (a === '#' ? 1 : a === 'b' ? -1 : 0) + semis);
    return pre + (flats ? FL : SH)[pc];
  });
}

/** La armadura de cada modo, en quintas desde la de su mayor (`Ddor` = Re − 2). */
const MODES: Record<string, number> = {
  lyd: 1,
  ion: 0,
  mix: -1,
  dor: -2,
  aeo: -3,
  phr: -4,
  loc: -5,
};
/** Las notas naturales por quintas, desde Fa (−1). */
const BY_FIFTHS = 'FCGDAEB';

/** El `K:` de antes y el de `n` semitonos más arriba, con sus armaduras. */
function moveKey(kVal: string, n: number) {
  const modal =
    /^([A-G])([#b]?)(\s*)((lyd|ion|mix|dor|aeo|phr|loc)[a-z]*)/i.exec(kVal);
  if (!modal) {
    const { pc, minor } = tonicOf(kVal);
    const name = (minor ? MINOR_AT : MAJOR_AT)[mod12(pc + n)];
    // «D minor»: el modo va suelto, y el nombre nuevo ya lo lleva.
    const head =
      /^\S+(?:\s+(?:maj[a-z]*|min[a-z]*|m\b))?/i.exec(kVal)?.[0] ?? '';
    return { head, name, old: keySpelling(kVal), neu: keySpelling(name) };
  }
  const [head, letter, acc, gap, word] = modal;
  const mode = MODES[modal[5].toLowerCase()];
  const fifths =
    BY_FIFTHS.indexOf(letter) -
    1 +
    (acc === '#' ? 7 : acc === 'b' ? -7 : 0) +
    mode;
  // Cada semitono son siete quintas; la armadura, la de menos alteraciones.
  const next = wrap(fifths + 7 * n);
  const tonic = next - mode + 1;
  const name =
    BY_FIFTHS[((tonic % 7) + 7) % 7] +
    (tonic >= 7 ? '#' : tonic < 0 ? 'b' : '') +
    gap +
    word;
  return { head, name, old: { fifths }, neu: { fifths: next } };
}

/**
 * La partitura `semis` semitonos más arriba (o abajo): armadura, notas (con
 * las alteraciones de la armadura y del compás) y cifrados. Para lo que
 * escribe el teclado o la grabación; lo raro (`[K:…]` en medio) se queda.
 */
export function transposeAbc(src: string, semis: number): string {
  // Seis arriba son seis arriba: por el camino corto bajaban, y subir y volver
  // a bajar la dejaba una octava más abajo.
  const n = semis % 12 === 6 ? 6 : wrap(semis);
  if (!n) return src;
  const lines = src.split('\n');
  const kLine = lines.findIndex((l) => /^K:/.test(l.trim()));
  const kVal = kLine >= 0 ? headerValue(src, 'K') : 'C';
  const { head, name: newKey, old, neu: spelling } = moveKey(kVal, n);
  // Sin `K:` se lee como Do, también después de moverla.
  const neu = kLine >= 0 ? spelling : keySpelling('C');
  const sigOf = (letter: string) =>
    old.fifths > 0 && 'FCGDAEB'.slice(0, old.fifths).includes(letter)
      ? 1
      : old.fifths < 0 && 'BEADGCF'.slice(0, -old.fifths).includes(letter)
        ? -1
        : 0;
  const ACC: Record<string, number> = {
    '^^': 2,
    '^': 1,
    __: -2,
    _: -1,
    '=': 0,
  };
  let oldBar: Record<string, number> = {};
  let newBar: Record<string, number> = {};
  // Con las notas no van los adornos, ni `[V:1 name=Flauta]`, ni lo de tras un %.
  const token =
    /("[^"]*")|(![^!]*!|\[[A-Za-z]:[^\]]*\]|%.*)|(\|)|(\^\^|\^|__|_|=)?([A-Ga-g])([,']*)/g;
  const out = lines.map((line, i) => {
    if (i === kLine) return head ? line.replace(head, newKey) : line;
    if (isHeader(line) || /^\s*%/.test(line)) return line;
    return line.replace(token, (m, q, deco, bar, acc, letter, oct) => {
      if (q) return `"${transposeChord(q.slice(1, -1), n, neu.fifths < 0)}"`;
      if (deco) return m;
      if (bar) {
        oldBar = {};
        newBar = {};
        return m;
      }
      const up = letter.toUpperCase();
      const name = letter + oct;
      const alt =
        acc !== undefined
          ? ACC[acc]
          : name in oldBar
            ? oldBar[name]
            : sigOf(up);
      if (acc !== undefined) oldBar[name] = ACC[acc];
      let octave = letter === up ? 4 : 5;
      for (const c of oct) octave += c === "'" ? 1 : -1;
      const midi = (octave + 1) * 12 + PC_OF[up] + alt;
      return abcPitch(midi + n, neu.fifths, newBar, neu.leading);
    });
  });
  return out.join('\n');
}
