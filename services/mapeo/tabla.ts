/**
 * La vista de tabla (`14-mapeo-de-direcciones.md` §6): cada sección como en
 * el documento original, con sus columnas en su orden y con su nombre, y
 * editable celda a celda con el lápiz.
 *
 * - Si la sección guarda su cabecera (`cols`, desde el 15/12), se usa tal
 *   cual: cada columna va al campo que le toca (`campoDeCabecera`) o a
 *   `extra` con su nombre.
 * - Si no (mapeos importados antes), las columnas conocidas que se usan y
 *   después las nuevas.
 * - Las tablas sueltas (DCA, mute groups…) van por posición (`vals`).
 *
 * Lógica PURA: `__tests__/mapeoTabla.test.ts`.
 */
import { campoDeCabecera } from './importar';
import { CAMPOS, type Canal, type CampoCanal, type Seccion } from './model';

export interface Columna {
  key: string;
  label: string;
  /** Un campo conocido del canal. */
  campo?: CampoCanal;
  /** Una columna nueva (`extra`), por su nombre. */
  extra?: string;
  /** Una celda de tabla suelta, por su posición. */
  idx?: number;
}

export function columnas(
  s: Seccion,
  canales: Canal[],
  /** La cabecera, si la sección no la guarda (la semilla del Hucha). */
  colsDeRespaldo?: string[],
): Columna[] {
  const filas = canales.filter((c) => c.s === s.id);
  if (s.k === 'tabla') {
    const n = Math.max(
      s.cols?.length ?? 0,
      ...filas.map((c) => c.vals?.length ?? 0),
    );
    return Array.from({ length: n }, (_, i) => ({
      key: `v${i}`,
      label: s.cols?.[i] || `Columna ${i + 1}`,
      idx: i,
    }));
  }
  const out: Columna[] = [];
  const usados = new Set<string>();
  const cab = s.cols ?? colsDeRespaldo;
  if (cab?.length) {
    cab.forEach((h, i) => {
      const campo = campoDeCabecera(h);
      if (campo) {
        // Dos columnas al mismo campo se guardaron juntas: una sola.
        if (usados.has(campo)) return;
        usados.add(campo);
        out.push({ key: campo, label: h, campo });
      } else {
        const nombre = h || `Columna ${i + 1}`;
        usados.add(`x:${nombre}`);
        out.push({ key: `x:${nombre}`, label: nombre, extra: nombre });
      }
    });
  } else {
    for (const f of CAMPOS) {
      if (f.id === 'origen' || filas.some((c) => c[f.id])) {
        usados.add(f.id);
        out.push({ key: f.id, label: f.label, campo: f.id });
      }
    }
  }
  // Las columnas nuevas que no estén ya (también lo añadido a mano).
  for (const c of filas) {
    for (const k of Object.keys(c.extra ?? {})) {
      if (usados.has(`x:${k}`)) continue;
      usados.add(`x:${k}`);
      out.push({ key: `x:${k}`, label: k, extra: k });
    }
  }
  return out;
}

export function celda(c: Canal, col: Columna): string {
  if (col.idx !== undefined) return c.vals?.[col.idx] ?? '';
  if (col.extra !== undefined) return c.extra?.[col.extra] ?? '';
  if (col.campo) return c[col.campo] ?? '';
  return '';
}

/** El canal con esa celda cambiada (vacío = sin dato). */
export function conCelda(c: Canal, col: Columna, valor: string): Canal {
  const v = valor.trim();
  if (col.idx !== undefined) {
    const vals = [...(c.vals ?? [])];
    while (vals.length <= col.idx) vals.push('');
    vals[col.idx] = v;
    return { ...c, vals, ...(col.idx === 0 && { origen: v }) };
  }
  if (col.extra !== undefined) {
    const extra = { ...(c.extra ?? {}) };
    if (v) extra[col.extra] = v;
    else delete extra[col.extra];
    const { extra: _old, ...rest } = c;
    return Object.keys(extra).length ? { ...rest, extra } : rest;
  }
  if (col.campo === 'origen') return { ...c, origen: v };
  if (col.campo) return { ...c, [col.campo]: v || undefined };
  return c;
}

/** Ancho de una columna (en caracteres) para que la tabla respire. */
export function anchoDe(col: Columna, filas: Canal[]): number {
  const largos = filas.map((c) => celda(c, col).length);
  const max = Math.max(col.label.length, ...largos, 2);
  return Math.min(Math.max(max, 3), 34);
}
