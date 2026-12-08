/**
 * La letra para el público (`/letra`): la canción en bloques de letra limpia,
 * sin acordes, sin partituras y sin notas de arreglo, cada uno con el índice
 * de su sección en `buildSheet` —el mismo que usa quien dirige para «Ahora
 * hacemos el estribillo» (`LiveState.section`, `utils/liveSections.ts`)—, así
 * que la pantalla pública puede resaltar la estrofa que se está cantando.
 *
 * Y, para la futura vista en diapositivas (16:9, letra enorme en una
 * pantalla o un proyector), `lyricSlides` parte esos bloques en trozos de
 * pocas líneas. Lógica PURA (`__tests__/publicLyrics.test.ts`).
 */
import {
  buildSheet,
  type SectionKind,
  type SheetLine,
} from '@/utils/songSheet';
import { parseChordPro } from '@/utils/songDocument';

export interface LyricBlock {
  /** Índice de la sección en `buildSheet` (el de `LiveState.section`). */
  index: number;
  kind: SectionKind;
  /** «Estribillo», «Estrofa 2», «Puente»… o `null` si no lleva nombre. */
  label: string | null;
  lines: string[];
}

/** Deshace el `escapeHtml` del parseo y quita cualquier etiqueta suelta. */
function cleanText(s: string): string {
  return s
    .replace(/<[^>]*>/g, '')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

function lineText(line: SheetLine): string | null {
  if (line.kind !== 'lyrics') return null;
  const text = cleanText(
    line.atoms
      .map((a) =>
        a.segs
          // Las anotaciones (`[*CLAP]`) van en el hueco del acorde: fuera.
          .map((s) => s.text)
          .join(''),
      )
      .join(''),
  );
  return text || null;
}

function labelFor(kind: SectionKind, label: string | null, n: number | null) {
  if (label) return cleanText(label);
  switch (kind) {
    case 'chorus':
      return 'Estribillo';
    case 'bridge':
      return 'Puente';
    case 'verse':
      return n ? `Estrofa ${n}` : null;
    default:
      return null;
  }
}

/**
 * Los bloques de letra de una canción. Las secciones sin letra (intro,
 * instrumental, una partitura) no salen; las repetidas, sí y enteras: quien
 * canta desde la calle no tiene que buscar el estribillo más arriba.
 */
export function lyricBlocks(chordPro: string | null | undefined): LyricBlock[] {
  if (!chordPro || !chordPro.trim()) return [];
  try {
    const { song } = parseChordPro(chordPro);
    if (!song) return [];
    const model = buildSheet(song, { notation: 'EN' });
    const out: LyricBlock[] = [];
    model.sections.forEach((s, index) => {
      const lines = s.lines
        .map(lineText)
        .filter((t): t is string => t !== null);
      if (!lines.length) return;
      out.push({
        index,
        kind: s.kind,
        label: labelFor(s.kind, s.label, s.number),
        lines,
      });
    });
    return out;
  } catch {
    return [];
  }
}

/**
 * El bloque que hay que resaltar para la sección `section` que marca quien
 * dirige (o `-1` si ninguna). Si la sección marcada no tiene letra (una
 * intro), ninguno.
 */
export function activeBlock(
  blocks: readonly LyricBlock[],
  section: number | null | undefined,
): number {
  if (section == null || section < 0) return -1;
  return blocks.findIndex((b) => b.index === section);
}

// ─── Diapositivas (vista futura 16:9) ─────────────────────────────────────────

export interface LyricSlide {
  /** Posición del bloque del que sale. */
  block: number;
  /** Índice de sección (`buildSheet`), para seguir a quien dirige. */
  section: number;
  kind: SectionKind;
  label: string | null;
  lines: string[];
  /** Trozo `part` de `parts` del mismo bloque (1 de 1 si cabe entero). */
  part: number;
  parts: number;
}

/**
 * Parte los bloques en diapositivas de como mucho `maxLines` líneas,
 * repartidas a partes iguales (un bloque de 5 con máximo 4 → 3 + 2, no 4 + 1:
 * una línea sola en una diapositiva se lee como un error).
 */
export function lyricSlides(
  blocks: readonly LyricBlock[],
  maxLines = 4,
): LyricSlide[] {
  const max = Math.max(1, Math.floor(maxLines));
  const out: LyricSlide[] = [];
  blocks.forEach((b, block) => {
    const parts = Math.max(1, Math.ceil(b.lines.length / max));
    const base = Math.floor(b.lines.length / parts);
    let extra = b.lines.length % parts;
    let at = 0;
    for (let part = 1; part <= parts; part++) {
      const size = base + (extra > 0 ? 1 : 0);
      if (extra > 0) extra--;
      out.push({
        block,
        section: b.index,
        kind: b.kind,
        label: b.label,
        lines: b.lines.slice(at, at + size),
        part,
        parts,
      });
      at += size;
    }
  });
  return out;
}
