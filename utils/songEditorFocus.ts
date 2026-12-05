/**
 * Edición rápida desde la hoja (`11` §1): el toque largo da la línea del
 * ChordPro entero (`data-line`) y el editor, en Acordes, pinta solo el cuerpo
 * (sin la cabecera). Esto traduce una a otra.
 */
import { splitSongHeader } from '@/utils/songEditor';

/**
 * La línea del cuerpo que corresponde a la línea `line` (texto, como llega
 * por la ruta) del ChordPro `content`; null si no hay, no es un número o
 * cae en la cabecera.
 */
export function bodyLineOf(content: string, line?: string): number | null {
  if (line === undefined || !/^\d+$/.test(line)) return null;
  const total = content.replace(/\r\n?/g, '\n').split('\n').length;
  const inBody = splitSongHeader(content).body.split('\n').length;
  const i = Number(line) - (total - inBody);
  return i >= 0 && i < inBody ? i : null;
}
