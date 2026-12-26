/**
 * Buscar una canción por un trozo de su letra. La letra ya está en el catálogo
 * del móvil, así que se busca aquí, sin red. Lógica PURA
 * (`__tests__/lyricSearch.test.ts`).
 *
 * Se compara sin tildes, sin signos y sin alargamientos («ALELUUUYA»), por
 * principio de palabra: «amor» no saca «clamor». Vale un trozo seguido aunque
 * salte de línea, o varias palabras sueltas de la misma línea.
 */
import { plainLyrics } from '@/utils/plainLyrics';
import { foldForSearch } from '@/utils/songTags';

/** Con menos letras casan casi todas las canciones. */
export const MIN_LYRIC_QUERY = 3;

/** Palabras que se enseñan antes de la buscada si la línea es larga. */
const WORDS_BEFORE = 3;

interface LyricLine {
  text: string;
  /** Normalizada y con un espacio delante, para casar principios de palabra. */
  folded: string;
}

interface LyricIndex {
  lines: LyricLine[];
  /** Todas las líneas seguidas. */
  folded: string;
}

export function foldLyrics(text: string): string {
  return foldForSearch(text)
    .replace(/([a-z])\1{2,}/g, '$1')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

// Preparar todas las letras cuesta; se hace en la primera búsqueda y se
// guarda por contenido, así una canción corregida se prepara de nuevo.
const cache = new Map<string, LyricIndex>();

function lyricIndex(content: string): LyricIndex {
  const known = cache.get(content);
  if (known) return known;
  const lines = plainLyrics(content)
    .split('\n')
    .map((text) => ({ text, folded: ` ${foldLyrics(text)}` }))
    .filter((line) => line.folded.length > 1);
  const index = { lines, folded: lines.map((l) => l.folded).join('') };
  cache.set(content, index);
  return index;
}

/** La línea donde empieza lo buscado y el trozo que casa; `null` si no está. */
function findLine(
  content: string | undefined,
  query: string,
): { line: LyricLine; at: number } | null {
  const q = foldLyrics(query);
  if (!content || q.length < MIN_LYRIC_QUERY) return null;
  const { lines, folded } = lyricIndex(content);

  let at = folded.indexOf(` ${q}`);
  if (at >= 0) {
    for (const line of lines) {
      if (at < line.folded.length) return { line, at };
      at -= line.folded.length;
    }
  }
  const words = q.split(' ');
  if (words.length < 2) return null;
  const line = lines.find((l) =>
    words.every((w) => l.folded.includes(` ${w}`)),
  );
  if (!line) return null;
  return {
    line,
    at: Math.min(...words.map((w) => line.folded.indexOf(` ${w}`))),
  };
}

export function matchesLyrics(
  content: string | undefined,
  query: string,
): boolean {
  return findLine(content, query) !== null;
}

/**
 * La línea de la letra donde está lo buscado, para enseñarla en el resultado.
 * Hay estrofas escritas en una sola línea: si lo buscado cae lejos, se corta
 * por delante con «…».
 */
export function lyricSnippet(
  content: string | undefined,
  query: string,
): string | undefined {
  const found = findLine(content, query);
  if (!found) return undefined;
  const { line, at } = found;
  const foldedBefore = line.folded.slice(0, at).split(' ').filter(Boolean);
  const words = line.text.split(' ');
  // Una palabra escrita puede ser varias normalizadas («Dios-nuestro») o
  // ninguna («—»): se avanza por la letra hasta pasar las que van delante.
  let start = 0;
  let passed = 0;
  while (start < words.length && passed < foldedBefore.length) {
    passed += foldLyrics(words[start]).split(' ').filter(Boolean).length;
    if (passed > foldedBefore.length) break;
    start += 1;
  }
  const from = start - WORDS_BEFORE;
  return from > 1 ? `…${words.slice(from).join(' ')}` : line.text;
}
