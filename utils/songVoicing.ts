/**
 * Tono y cejilla **de cada uno** (`design.md` §4, «cada uno ve lo suyo»).
 *
 * Manda **«para todos»**: el tono y la cejilla de la canción en el
 * repertorio (lo que toca quien lleva la base, p. ej. la guitarra en SOL
 * C/5). A partir de ahí cada aparato ve lo suyo:
 *
 *  1. **Su parte**, si para su instrumento hay una en esa canción (el piano
 *     en DO): manda esa. Si suena distinto que «todos», un ⚠ de «revisa».
 *  2. Si no usa cejilla (todo lo que no es guitarra, o quien lo elige en
 *     «¿Qué tocas?»): el **tono real**, sin cejilla (SOL C/5 → DO).
 *  3. Si su instrumento **transporta** (trompeta en Si♭: +2), se suma
 *     (también encima de su parte: la parte va en lo que suena).
 *
 * Lógica PURA (`__tests__/songVoicing.test.ts`).
 */
import type { Instrumento } from '@/services/live/protocol';
import type { Notation } from '@/utils/chordNotation';

/** Semitonos sobre el tono de la canción y traste de la cejilla (0 = sin). */
export interface Voicing {
  transpose: number;
  capo: number;
}

/** Lo de ciertos instrumentos en una canción («el piano, en DO»). */
export type Parts = Partial<Record<Instrumento, Voicing>>;

/** «Cejilla»: automática (solo la guitarra), siempre o nunca (tono real). */
export type CapoMode = 'auto' | 'capo' | 'real';

export interface PlayPrefs {
  inst: readonly Instrumento[];
  capoMode?: CapoMode;
  /** Instrumento que transporta (Si♭: +2, Mi♭: −3). */
  shift?: number;
}

export type VoicingSource = 'todos' | 'part' | 'real';

export interface ResolvedVoicing extends Voicing {
  /** De dónde sale lo que ves. */
  source: VoicingSource;
  /** El instrumento cuya parte manda (con `source: 'part'`). */
  inst?: Instrumento;
  /** Lo que se ha sumado por el instrumento que transporta. */
  shift: number;
  /** Tu parte suena en otro tono que «todos»: que alguien lo revise. */
  mismatch: boolean;
}

/** −6…+5: el mismo tono, el camino corto. */
export const wrapSemis = (n: number) => ((((n + 6) % 12) + 12) % 12) - 6;

/** ¿Este aparato ve la cejilla? (sin instrumentos dichos, como siempre). */
export function usesCapo(p: PlayPrefs): boolean {
  if (p.capoMode === 'capo') return true;
  if (p.capoMode === 'real') return false;
  return p.inst.length === 0 || p.inst.includes('guitarra');
}

/** Lo que ve este aparato de una canción. */
export function resolveVoicing(
  base: Voicing,
  parts: Parts | null | undefined,
  prefs: PlayPrefs,
): ResolvedVoicing {
  const inst = prefs.inst.find((i) => parts?.[i]);
  const part = inst ? parts![inst] : undefined;
  const shift = prefs.shift ? wrapSemis(prefs.shift) : 0;
  if (part) {
    const sounds = (v: Voicing) => wrapSemis(v.transpose + v.capo);
    // La parte va en lo que suena (una para todos los vientos): la trompeta
    // en Si♭ le suma lo suyo, como sin parte (antes leía en DO lo que
    // sonaba en DO; revisión de tonos, 16/12/2026).
    return {
      transpose: shift ? wrapSemis(part.transpose + shift) : part.transpose,
      capo: part.capo,
      source: 'part',
      inst,
      shift,
      mismatch: sounds(part) !== sounds(base),
    };
  }
  const real = !usesCapo(prefs) && base.capo > 0;
  const transpose = real ? base.transpose + base.capo : base.transpose;
  return {
    transpose: shift || real ? wrapSemis(transpose + shift) : transpose,
    capo: real ? 0 : base.capo,
    source: real ? 'real' : 'todos',
    shift,
    mismatch: false,
  };
}

// ─── Cómo se escribe ─────────────────────────────────────────────────────────

const SHARP = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const EN_INDEX: Record<string, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};
const ES_INDEX: Record<string, number> = {
  DO: 0,
  RE: 2,
  MI: 4,
  FA: 5,
  SOL: 7,
  LA: 9,
  SI: 11,
};
const ES_NAME: Record<string, string> = {
  C: 'DO',
  D: 'RE',
  E: 'MI',
  F: 'FA',
  G: 'SOL',
  A: 'LA',
  B: 'SI',
};

/** «G», «Am», «Bb», «F#m» (o «Sol», «Lam»): nota y si es menor. */
export function parseKey(
  key: string | null | undefined,
): { index: number; minor: boolean } | null {
  const k = (key ?? '').trim();
  if (!k) return null;
  const es = /^(do|re|mi|fa|sol|la|si)([#b♭♯]?)(.*)$/i.exec(k);
  const en = /^([A-G])([#b♭♯]?)(.*)$/.exec(k);
  const m = es ?? en;
  if (!m) return null;
  const base = es ? ES_INDEX[m[1].toUpperCase()] : EN_INDEX[m[1]];
  const acc = m[2] === '#' || m[2] === '♯' ? 1 : m[2] ? -1 : 0;
  return {
    index: (((base + acc) % 12) + 12) % 12,
    minor: /^m(?!aj)/i.test(m[3]),
  };
}

/**
 * El tono a `semis` semitonos, como se lee en el atril: en español y en
 * MAYÚSCULAS («SOL», «LAm», «SI♭»), o en inglés («G», «Am», «B♭»).
 */
export function keyName(
  key: string | null | undefined,
  semis: number,
  notation: Notation = 'ES',
): string {
  const p = parseKey(key);
  if (!p) return '';
  const name = SHARP[(((p.index + semis) % 12) + 12) % 12];
  const root = name[0];
  const acc = name[1] === '#' ? '#' : name[1] === 'b' ? '♭' : '';
  const r = notation === 'ES' ? ES_NAME[root] : root;
  return `${r}${acc}${p.minor ? 'm' : ''}`;
}

/** «C/3»: la cejilla en corto. */
export const capoLabel = (capo: number) => (capo > 0 ? `C/${capo}` : '');

/** «+5», «−1» (con el menos de verdad). */
export const semisLabel = (n: number) =>
  n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '';

// ─── La segunda línea de una fila ────────────────────────────────────────────

/**
 * Cómo se pinta cada trozo: `plain`, como la canción; `changed`, cambiado
 * para todos; `mine`, solo para tu instrumento; `semis`, el transporte;
 * `warn`, revisa.
 */
export type TokenTone = 'plain' | 'changed' | 'mine' | 'semis' | 'warn';

export interface VoicingToken {
  text: string;
  tone: TokenTone;
}

/** «SOL · C/3 · +5», con lo que ha cambiado y lo que es tuyo, marcado. */
export function voicingTokens(input: {
  /** El tono de la canción (`{key:}`). */
  key?: string | null;
  /** Su cejilla de siempre. */
  songCapo?: number;
  base: Voicing;
  view: ResolvedVoicing;
  notation?: Notation;
}): VoicingToken[] {
  const { base, view } = input;
  const mine = view.source !== 'todos' || view.shift !== 0;
  const out: VoicingToken[] = [];
  const key = keyName(input.key, view.transpose, input.notation);
  if (key) {
    out.push({
      text: key,
      tone: mine ? 'mine' : base.transpose ? 'changed' : 'plain',
    });
  }
  if (view.capo > 0) {
    out.push({
      text: capoLabel(view.capo),
      tone: mine
        ? 'mine'
        : view.capo !== (input.songCapo ?? 0)
          ? 'changed'
          : 'plain',
    });
  }
  // Los semitonos son de la hoja de todos; a quien ve lo suyo (tono real,
  // su parte) solo le sirve el tono.
  if (view.transpose && !mine) {
    out.push({ text: semisLabel(view.transpose), tone: 'semis' });
  }
  if (view.mismatch) out.push({ text: '⚠', tone: 'warn' });
  return out;
}

/** Lo mismo para el lector de pantalla. */
export function voicingA11y(tokens: VoicingToken[], view: ResolvedVoicing) {
  const words = tokens
    .filter((t) => t.tone !== 'warn')
    .map((t) => t.text.replace(/^C\//, 'cejilla '))
    .join(', ');
  const why =
    view.source === 'part'
      ? ', tu parte'
      : view.source === 'real'
        ? ', tono real sin cejilla'
        : view.shift
          ? ', transportado para tu instrumento'
          : '';
  return `${words}${why}${view.mismatch ? ', revisa: suena distinto que el resto' : ''}`;
}

// ─── Guardar las partes ──────────────────────────────────────────────────────

const INSTS: readonly Instrumento[] = [
  'voz',
  'guitarra',
  'bajo',
  'percusion',
  'teclado',
  'viento',
  'cuerda',
];

/** Lee las partes guardadas o recibidas (lo que no cuadra, fuera). */
export function parseParts(raw: unknown): Parts | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const out: Parts = {};
  for (const inst of INSTS) {
    const v = (raw as Record<string, unknown>)[inst];
    if (!v || typeof v !== 'object') continue;
    const { transpose, capo } = v as Record<string, unknown>;
    out[inst] = {
      transpose:
        typeof transpose === 'number' && Number.isFinite(transpose)
          ? wrapSemis(Math.round(transpose))
          : 0,
      capo:
        typeof capo === 'number' && capo > 0 && capo < 12
          ? Math.round(capo)
          : 0,
    };
  }
  return Object.keys(out).length ? out : undefined;
}

/** Pone (o quita, con `null`) la parte de un instrumento. */
export function withPart(
  parts: Parts | null | undefined,
  inst: Instrumento,
  v: Voicing | null,
): Parts | undefined {
  const next: Parts = { ...(parts ?? {}) };
  if (v) next[inst] = { transpose: wrapSemis(v.transpose), capo: v.capo };
  else delete next[inst];
  return Object.keys(next).length ? next : undefined;
}

// ─── Una fila de la Lista ────────────────────────────────────────────────────

export interface RowVoicing {
  tokens: VoicingToken[];
  label: string;
}

/** La segunda línea de una canción en una lista, como la ve este aparato. */
export function rowVoicing(i: {
  key?: string | null;
  songCapo?: number;
  /** «Para todos»: semitonos y cejilla cambiada (sin = la de la canción). */
  transpose?: number;
  capoOverride?: number | null;
  parts?: Parts | null;
  prefs: PlayPrefs;
  notation?: Notation;
}): RowVoicing | undefined {
  const base: Voicing = {
    transpose: i.transpose ?? 0,
    capo: i.capoOverride ?? i.songCapo ?? 0,
  };
  const view = resolveVoicing(base, i.parts, i.prefs);
  const tokens = voicingTokens({
    key: i.key,
    songCapo: i.songCapo,
    base,
    view,
    notation: i.notation,
  });
  return tokens.length
    ? { tokens, label: voicingA11y(tokens, view) }
    : undefined;
}
