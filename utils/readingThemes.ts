/**
 * De qué hablan las lecturas de un domingo y qué canciones hablan de lo mismo.
 * Lógica pura, sin IA y sin servidor: los temas y sus palabras están en
 * `constants/readingThemes.ts`.
 *
 * Antes se contaban palabras sueltas en común, y «dije», «nadie» o «medio»
 * emparejaban canciones que no tenían nada que ver. Ahora una canción solo
 * encaja si va de un tema FUERTE de ese domingo (o si es, literalmente, el
 * salmo o el pasaje que se lee), y el motivo es ese tema.
 */
import { READING_THEMES } from '@/constants/readingThemes';
import { readingBlocks } from '@/utils/readingText';
import { foldForSearch } from '@/utils/songTags';

export interface ReadingSource {
  text: string;
  /** Peso de esta lectura: el Evangelio manda. */
  weight: number;
  /** «Salmo 22, 1-3»: para reconocer la canción que es ese mismo pasaje. */
  cite?: string;
}

/** Lo que se mira de una canción (`SongEntry` lo cumple). */
export interface ThemeSong {
  filename?: string;
  title?: string;
  /** ChordPro o letra. */
  content?: string;
}

export interface ThemeMatch {
  filename: string;
  score: number;
  /** El motivo, en una o dos palabras («Luz», «Buen Pastor»). */
  why: string;
}

/** Temas del domingo que cuentan: los que llegan a esta parte del primero… */
const STRONG_SHARE = 1 / 3;
/** …y como mucho estos. Con más, encajaría medio cantoral. */
const MAX_THEMES = 5;
/** Cuánto tiene que ir una canción del tema para encajar (0 a 1). */
const MIN_SONG = 0.5;
/** A partir de aquí ya va de eso: insistir más no la hace pegar mejor. */
const FULL_SONG = 0.8;
/** La canción ES el salmo o el pasaje que se lee: por delante de todas. */
const PASSAGE_SCORE = 10;

// ── Contar temas en un texto ────────────────────────────────────────────────

const exact = new Map<string, string[]>();
const prefixes: { prefix: string; id: string }[] = [];
/** Varias palabras seguidas: dicen el doble que una, o la quitan (`not`). */
const phrases: { first: string; rest: string[]; id: string; by: number }[] = [];
function addPhrase(text: string, id: string, by: number) {
  const [first, ...rest] = text.split('_');
  phrases.push({ first, rest, id, by });
}
for (const { id, words, not } of READING_THEMES) {
  not?.split(/\s+/).forEach((w) => addPhrase(w, id, -1));
  for (const w of words.split(/\s+/)) {
    if (w.includes('_')) {
      addPhrase(w, id, 2);
    } else if (w.endsWith('*')) prefixes.push({ prefix: w.slice(0, -1), id });
    else exact.set(w, [...(exact.get(w) ?? []), id]);
  }
}

/** Palabra → temas, recordado: el cantoral repite mucho las mismas. */
const wordThemes = new Map<string, readonly string[]>();
function themesOfWord(word: string): readonly string[] {
  let ids = wordThemes.get(word);
  if (!ids) {
    ids = [
      ...(exact.get(word) ?? []),
      ...prefixes.filter((p) => word.startsWith(p.prefix)).map((p) => p.id),
    ];
    wordThemes.set(word, ids);
  }
  return ids;
}

/** Cuántas veces sale cada tema en un texto (sin acordes ni directivas). */
export function countThemes(text: string): Map<string, number> {
  const out = new Map<string, number>();
  const add = (id: string, by = 1) => out.set(id, (out.get(id) ?? 0) + by);
  const words = foldForSearch(
    text
      .replace(/\{[^}]*\}/g, ' ')
      .replace(/\[[^\]]*\]/g, '')
      .replace(/<[^>]*>/g, ' '),
  )
    .split(/[^\p{L}]+/u)
    .filter(Boolean);
  words.forEach((word, i) => {
    for (const id of themesOfWord(word)) add(id);
    for (const p of phrases)
      if (p.first === word && p.rest.every((w, k) => words[i + 1 + k] === w))
        add(p.id, p.by);
  });
  for (const [id, n] of out) if (n <= 0) out.delete(id);
  return out;
}

/** De 0 a 1: la segunda mención dice mucho más que la décima. */
const saturate = (n: number) => n / (n + 1.5);

// ── El mismo pasaje ─────────────────────────────────────────────────────────

const BOOKS: Record<string, string> = {
  is: 'isaias',
  os: 'oseas',
  ha: 'habacuc',
  mt: 'mateo',
  mc: 'marcos',
  lc: 'lucas',
  jn: 'juan',
  sal: 'salmo',
};
const PASSAGE =
  /\b(salmo|sal|isaias|is|oseas|os|habacuc|ha|mateo|mt|marcos|mc|lucas|lc|juan|jn)\.? (\d+)/;
/** En el cantoral van con el número de la Biblia; en la misa, con el otro. */
const PSALM_IN_MASS: Record<string, string> = {
  'salmo 23': 'salmo 22',
  'salmo 42': 'salmo 41',
};

/** «Is 43», «Isaías 43, 1-7» → `isaias 43`. Las cartas de san Juan, no. */
function passageOf(text: string | undefined): string | null {
  const folded = foldForSearch(text ?? '');
  const m = folded.includes('apostol') ? null : PASSAGE.exec(folded);
  return m ? `${BOOKS[m[1]] ?? m[1]} ${m[2]}` : null;
}

// ── Emparejar ───────────────────────────────────────────────────────────────

/** Los temas de una canción no cambian con el domingo: se cuentan una vez. */
const songCounts = new WeakMap<ThemeSong, Map<string, number>>();
/** El título cuenta como dos menciones más: dice de qué va. */
function themesOfSong(song: ThemeSong): Map<string, number> {
  let counts = songCounts.get(song);
  if (!counts) {
    const title = `${song.title ?? ''}\n`;
    counts = countThemes(title + title + (song.content ?? ''));
    songCounts.set(song, counts);
  }
  return counts;
}

/** Cuánto va una canción de un tema (0 a 1): cuántas veces y qué parte es. */
function songStrength(counts: Map<string, number>, id: string): number {
  const n = counts.get(id) ?? 0;
  if (n < 2) return 0;
  let all = 0;
  for (const v of counts.values()) all += v;
  return saturate(n) * (0.5 + 0.5 * Math.min(1, (2 * n) / all));
}

/** Los temas de un domingo, del que más al que menos, con su fuerza. */
export function readingThemes(
  sources: readonly ReadingSource[],
  songs: readonly ThemeSong[],
): { id: string; label: string; strength: number }[] {
  // «Amor» sale en un tercio del cantoral: dice menos que «pastor».
  const common = new Map<string, number>();
  for (const song of songs)
    for (const [id, n] of themesOfSong(song))
      if (n >= 2) common.set(id, (common.get(id) ?? 0) + 1);

  const strength = new Map<string, number>();
  for (const src of sources) {
    const text = readingBlocks(src.text)
      .paragraphs.map((p) => p.text)
      .join('\n');
    for (const [id, n] of countThemes(text))
      strength.set(id, (strength.get(id) ?? 0) + src.weight * saturate(n));
  }
  const themes = READING_THEMES.flatMap(({ id, label }) => {
    const s = strength.get(id);
    if (!s) return [];
    const share = (common.get(id) ?? 0) / Math.max(1, songs.length);
    return [{ id, label, strength: s / (1 + 3 * share) }];
  }).sort((a, b) => b.strength - a.strength);
  return themes
    .filter((t) => t.strength >= STRONG_SHARE * themes[0].strength)
    .slice(0, MAX_THEMES);
}

/**
 * Las canciones que encajan con las lecturas: filename → puntos y motivo. Solo
 * entran las que van de verdad de un tema fuerte del domingo.
 */
export function matchReadings(
  sources: readonly ReadingSource[],
  songs: readonly ThemeSong[],
): Map<string, ThemeMatch> {
  const out = new Map<string, ThemeMatch>();
  if (!sources.length) return out;
  const themes = readingThemes(sources, songs);
  const passages = new Set(
    sources.map((s) => passageOf(s.cite)).filter((p) => p !== null),
  );
  for (const song of songs) {
    if (!song.filename) continue;
    const counts = themesOfSong(song);
    let score = 0;
    let best = { points: 0, label: '' };
    for (const t of themes) {
      const s = songStrength(counts, t.id);
      if (s < MIN_SONG) continue;
      const points = Math.min(s, FULL_SONG) * t.strength;
      score += points;
      if (points > best.points) best = { points, label: t.label };
    }
    const own = passageOf(song.title);
    if (own && passages.has(PSALM_IN_MASS[own] ?? own)) {
      score += PASSAGE_SCORE;
      best.label = own.startsWith('salmo')
        ? 'Salmo del día'
        : 'Lectura del día';
    }
    if (score > 0)
      out.set(song.filename, {
        filename: song.filename,
        score,
        why: best.label,
      });
  }
  return out;
}
