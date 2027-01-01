/**
 * El texto de una lectura, troceado para leerlo bien: párrafos con su aire, la
 * respuesta del salmo («R/.») aparte y las notas de la web de origen («NOTA:
 * En este ciclo B…») fuera del texto sagrado. Lógica pura.
 */
export interface ReadingParagraph {
  text: string;
  /** La estrofa acaba con la respuesta del salmo. */
  response: boolean;
}

export interface ReadingBlocks {
  paragraphs: ReadingParagraph[];
  /** Notas del editor, sin el «NOTA:». */
  notes: string[];
}

const RESPONSE = /\s*\bR\s*[/.]+\s*$/;
const NOTE = /^nota\s*:\s*/i;

export function readingBlocks(text: string | undefined): ReadingBlocks {
  const paragraphs: ReadingParagraph[] = [];
  const notes: string[] = [];
  for (const raw of (text ?? '').split(/\n\s*\n/)) {
    const p = raw.trim();
    if (!p) continue;
    if (NOTE.test(p)) {
      notes.push(p.replace(NOTE, ''));
      continue;
    }
    const response = RESPONSE.test(p);
    const clean = response ? p.replace(RESPONSE, '') : p;
    if (clean) paragraphs.push({ text: clean, response });
  }
  return { paragraphs, notes };
}

/** El arranque de una lectura, de corrido, para la tarjeta. */
export function readingStart(text: string | undefined, max = 320): string {
  const all = readingBlocks(text)
    .paragraphs.map((p) => p.text.replace(/\s+/g, ' '))
    .join(' ');
  return all.length > max ? all.slice(0, max) : all;
}
