/**
 * «Empieza la trompeta», «solo de guitarra»: lo que se apuntaba con un 🎺 o
 * un 🎸 al lado del título en la hoja de papel. Es **de la canción** (como
 * un arreglo), no del repertorio, y no se teclea en ningún sitio aparte:
 * sale de lo que la canción ya dice.
 *
 *  1. Los `{arr: …}` y comentarios del `.cho` (lo oficial, para todos):
 *     `{arr: Intro: solo guitarra}` → 🎸 empieza. También la etiqueta de
 *     una partitura: `{start_of_abc: Violín · Intro}` → 🎻 empieza.
 *  2. Los apuntes de la canción (`services/apuntes`): la marca «intro» o
 *     «solo» u «outro» para un instrumento, o un texto como «solo de trompeta».
 *
 * Si va antes de la primera línea de letra, es que **empieza** con eso. Se
 * pinta sin palabras: quien empieza, al principio de la línea; los solos
 * y quien cierra, al final («🎺 … 🎸»). Lógica PURA (`__tests__/songLeads.test.ts`).
 */
import {
  INSTRUMENTOS,
  INSTRUMENTO_LABEL,
  type Instrumento,
} from '@/services/live/protocol';
import { normalizeLine, type Apunte } from '@/services/apuntes/model';

export type LeadKind = 'intro' | 'solo' | 'outro';

export interface SongLeads {
  /** Quién empieza (la melodía de inicio). */
  intro?: Instrumento[];
  /** Quién tiene un solo. */
  solo?: Instrumento[];
  /** Quién cierra (el final instrumental). */
  outro?: Instrumento[];
}

/**
 * La marca corta de cada instrumento. El bajo no tiene emoji propio (el de
 * la guitarra lo confundiría): va con su nombre.
 */
export const INSTRUMENTO_MARK: Record<Instrumento, string> = {
  voz: '🎤',
  guitarra: '🎸',
  bajo: 'bajo',
  percusion: '🥁',
  teclado: '🎹',
  viento: '🎺',
  cuerda: '🎻',
};

/**
 * Cómo se nombra cada instrumento en un texto (ya sin tildes ni mayúsculas).
 * Las voces no: «solo voces» quiere decir «sin instrumentos», no un solo.
 * Repasadas con los `{c: Intro …}` del cantoral real (4/12): abreviaturas
 * («GUIT»), oficios («trompetero») y emojis (🎺 🎻 🎹 🎸 🥁 🎷).
 */
const WORDS: [Instrumento, RegExp][] = [
  [
    'guitarra',
    /\b(guitarras?|guitarrista|guit|punteo|requinto|ukeleles?)\b|\u{1F3B8}/u,
  ],
  ['bajo', /\b(bajos?|bajista)\b/],
  [
    'percusion',
    /\b(percusion|bateria|cajon|bombo|panderetas?|panderos?|tambor(es)?|djembe)\b|\u{1F941}/u,
  ],
  [
    'teclado',
    /\b(teclados?|pianos?|pianista|organo|sinte|sintetizador)\b|\u{1F3B9}/u,
  ],
  [
    'viento',
    /\b(vientos?|trompetas?|trompetero|trompetista|flautas?|flautista|saxo(fon)?|saxofonista|clarinetes?|trombon|oboe|fliscorno|gaitas?)\b|\u{1F3BA}|\u{1F3B7}/u,
  ],
  [
    'cuerda',
    // «Violón» sale en el cantoral por «violín» (sin tilde y con errata).
    /\b(cuerdas?|violin(es)?|violinista|violon|violas?|violonchelos?|chelos?|cellos?|contrabajos?)\b|\u{1F3BB}/u,
  ],
];

const INTRO_WORDS =
  /\b(intro|introduccion|empieza|empiezan|comienza|comienzan|inicio|preludio)\b/;
const OUTRO_WORDS =
  /\b(outro|coda|cierre|cierra|cierran|termina|terminan|final)\b/;
const SOLO_WORDS = /\b(solo|solos|punteo|instrumental|interludio)\b/;

/** Las directivas de texto que se leen (`{arr:}`, comentarios y partituras). */
const NOTE_DIRECTIVE =
  /^\{\s*(arr|c|comment|ci|comment_italic|start_of_abc|soa)\s*:\s*(.*?)\s*\}\s*$/i;

const plain = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/** Qué dice un texto: qué instrumentos y si es entrada o solo. */
export function readLeadText(text: string): {
  kind: LeadKind | null;
  inst: Instrumento[];
} {
  const t = plain(text);
  const inst = WORDS.filter(([, re]) => re.test(t)).map(([i]) => i);
  const kind = INTRO_WORDS.test(t)
    ? 'intro'
    : OUTRO_WORDS.test(t)
      ? 'outro'
      : SOLO_WORDS.test(t)
        ? 'solo'
        : null;
  return { kind, inst };
}

/** Primera línea con letra (las de antes son la entrada). */
export function firstLyricLine(content: string): number {
  const lines = content.split(/\r?\n/);
  const i = lines.findIndex((l) => normalizeLine(l) !== '');
  return i < 0 ? lines.length : i;
}

/** Las marcas de una canción: de su `.cho` y de sus apuntes. */
export function leadsFromSong(
  content: string | null | undefined,
  apuntes: readonly Apunte[] = [],
): SongLeads {
  const found: Record<LeadKind, Set<Instrumento>> = {
    intro: new Set(),
    solo: new Set(),
    outro: new Set(),
  };
  const text = content ?? '';
  const start = firstLyricLine(text);
  const add = (kind: LeadKind | null, inst: Instrumento[], line: number) => {
    if (!kind || !inst.length) return;
    const k = kind === 'solo' && line < start ? 'intro' : kind;
    inst.forEach((i) => found[k].add(i));
  };

  text.split(/\r?\n/).forEach((raw, line) => {
    const m = NOTE_DIRECTIVE.exec(raw.trim());
    if (!m) return;
    const r = readLeadText(m[2]);
    // Un `{arr: Guitarra}` antes de la letra también es «empieza».
    add(r.kind ?? (line < start ? 'intro' : null), r.inst, line);
  });

  for (const a of apuntes) {
    const layerInst = a.layer.startsWith('inst:')
      ? (a.layer.slice(5) as Instrumento)
      : null;
    if (a.kind === 'marca') {
      const kind =
        a.text === 'intro' || a.text === 'solo' || a.text === 'outro'
          ? a.text
          : null;
      add(kind, layerInst ? [layerInst] : [], a.line);
    } else if (a.kind === 'texto') {
      const r = readLeadText(a.text);
      add(
        r.kind,
        r.inst.length ? r.inst : layerInst ? [layerInst] : [],
        a.line,
      );
    }
  }

  const list = (s: Set<Instrumento>) => INSTRUMENTOS.filter((i) => s.has(i));
  const intro = list(found.intro);
  const solo = list(found.solo);
  const outro = list(found.outro);
  return {
    ...(intro.length ? { intro } : {}),
    ...(solo.length ? { solo } : {}),
    ...(outro.length ? { outro } : {}),
  };
}

export function hasLeads(l: SongLeads | null | undefined): boolean {
  return !!(l?.intro?.length || l?.solo?.length || l?.outro?.length);
}

const marks = (list: Instrumento[] | undefined) =>
  (list ?? []).map((i) => INSTRUMENTO_MARK[i]).join(' ');

/** Lo que va delante del título (quien empieza). */
export const introMarks = (l: SongLeads | null | undefined) => marks(l?.intro);
/** Lo que va detrás (los solos y quien cierra). */
export const soloMarks = (l: SongLeads | null | undefined) =>
  [marks(l?.solo), marks(l?.outro)].filter(Boolean).join(' ');

/** «🎺 Feliz Navidad 🎸». */
export function titleWithLeads(
  title: string,
  l: SongLeads | null | undefined,
): string {
  return [introMarks(l), title, soloMarks(l)].filter(Boolean).join(' ');
}

/** Para el lector de pantalla: «empieza viento; solo de guitarras». */
export function leadsA11y(l: SongLeads | null | undefined): string {
  const names = (list: Instrumento[]) =>
    list.map((i) => INSTRUMENTO_LABEL[i].toLowerCase()).join(' y ');
  return [
    l?.intro?.length ? `empieza ${names(l.intro)}` : null,
    l?.solo?.length ? `solo de ${names(l.solo)}` : null,
    l?.outro?.length ? `cierra ${names(l.outro)}` : null,
  ]
    .filter(Boolean)
    .join('; ');
}
