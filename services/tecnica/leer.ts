/**
 * Leer de Firebase sin fiarse de lo que llegue: lo que no encaja se ignora.
 * Lo usan los montajes y el inventario.
 */
export type Raw = Record<string, unknown>;

export const isObj = (v: unknown): v is Raw =>
  !!v && typeof v === 'object' && !Array.isArray(v);

export function str(v: unknown, max = 500): string | undefined {
  return typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : undefined;
}

export function num(v: unknown): number | undefined {
  return typeof v === 'number' && Number.isFinite(v) ? v : undefined;
}

/** Lo que RTDB devuelve como objeto o como array, en entradas `[clave, valor]`. */
export function entries(v: unknown): [string, unknown][] {
  if (Array.isArray(v)) return v.map((x, i) => [String(i), x]);
  return isObj(v) ? Object.entries(v) : [];
}
