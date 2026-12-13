/**
 * Códigos y etiquetas del inventario técnico (`13-inventario-tecnico.md`
 * I-08, F3). Funciones puras: devuelven cambios, no escriben.
 *
 * - El código es **texto libre**: sirve cualquier etiqueta comprada (Code128
 *   de cable, EAN…) o los **QR propios** `MCM-0001`, que se imprimen en una
 *   hoja de pegatinas.
 * - **Etiquetar** = ponerle el código a la siguiente unidad sin etiqueta de
 *   una ficha. Si lo que queda es un lote, se separa una unidad con ese
 *   código (el lote baja en uno): así se etiqueta un rollo de 12 XLR
 *   escaneando 12 pegatinas seguidas.
 */
import {
  colorDe,
  logChange,
  lugarDe,
  normCode,
  piezaName,
  putPieza,
  separar,
  setCode,
  type Change,
  type Ctx,
  type Index,
  type Pieza,
  type ZoneColor,
} from './model';

export const QR_PREFIX = 'MCM-';

const QR_RE = /^MCM-(\d+)$/;

/** `MCM-0007` → 7; cualquier otro código → null. */
export function qrNumber(code: string): number | null {
  const m = QR_RE.exec(normCode(code));
  return m ? Number(m[1]) : null;
}

export function qrCode(n: number): string {
  return `${QR_PREFIX}${String(n).padStart(4, '0')}`;
}

/** Los `n` siguientes QR propios libres, después del más alto que haya. */
export function siguientesQR(ix: Index, n: number): string[] {
  let max = 0;
  for (const code of ix.code.keys()) {
    const k = qrNumber(code);
    if (k !== null && k > max) max = k;
  }
  const out: string[] = [];
  for (let k = max + 1; out.length < n; k++) {
    const c = qrCode(k);
    if (!ix.code.has(normCode(c))) out.push(c);
  }
  return out;
}

/** Lo que se lee de una etiqueta, limpio (sin saltos ni espacios raros). */
export function cleanScan(raw: string): string {
  return raw.replace(/[\r\n\t]+/g, ' ').trim();
}

/** La pieza que lleva ese código, si la hay. */
export function porCodigo(ix: Index, raw: string): Pieza | undefined {
  const c = cleanScan(raw);
  return c ? ix.code.get(normCode(c)) : undefined;
}

/** Unidades de una ficha sin etiqueta (sin lo retirado). */
export function sinEtiqueta(ix: Index, fichaId: string): number {
  return (ix.deFicha.get(fichaId) ?? [])
    .filter((p) => p.st !== 'baja' && !p.code)
    .reduce((s, p) => s + p.qty, 0);
}

/**
 * La siguiente unidad sin etiqueta de una ficha: primero las sueltas (por su
 * número), luego el lote más grande.
 */
export function siguienteSinEtiqueta(
  ix: Index,
  fichaId: string,
): Pieza | undefined {
  const libres = (ix.deFicha.get(fichaId) ?? []).filter(
    (p) => p.st !== 'baja' && !p.code,
  );
  const sueltas = libres
    .filter((p) => p.qty === 1)
    .sort((a, b) => (a.n ?? 1e9) - (b.n ?? 1e9) || a.id.localeCompare(b.id));
  if (sueltas.length) return sueltas[0];
  return libres.sort((a, b) => b.qty - a.qty)[0];
}

export interface Etiquetado {
  changes: Change[];
  /** La pieza que lleva ahora el código. */
  piezaId?: string;
  /** El código ya lo lleva otra pieza: no se ha hecho nada. */
  taken?: Pieza;
  /** No quedaba nada sin etiqueta. */
  done?: true;
}

/**
 * Ponerle `code` a una pieza. Si es un lote, se separa una unidad que se
 * lleva el código; si ya tenía código, se cambia.
 */
export function etiquetarPieza(
  ix: Index,
  piezaId: string,
  raw: string,
  ctx: Ctx,
): Etiquetado {
  const p = ix.pieza.get(piezaId);
  const code = cleanScan(raw);
  if (!p || !code) return { changes: [] };
  const other = ix.code.get(normCode(code));
  if (other && other.id !== p.id) return { changes: [], taken: other };
  if (p.qty > 1) {
    const { changes, ids } = separar(ix, p.id, 1, ctx, [code]);
    return { changes, piezaId: ids[0] };
  }
  const r = setCode(ix, p.id, code, ctx);
  return r.taken
    ? { changes: [], taken: r.taken }
    : { changes: r.changes, piezaId: p.id };
}

/** Ponerle `code` a la siguiente unidad sin etiqueta de una ficha. */
export function etiquetarFicha(
  ix: Index,
  fichaId: string,
  raw: string,
  ctx: Ctx,
): Etiquetado {
  const code = cleanScan(raw);
  const other = code ? ix.code.get(normCode(code)) : undefined;
  if (other) return { changes: [], taken: other };
  const next = siguienteSinEtiqueta(ix, fichaId);
  if (!next) return { changes: [], done: true };
  return etiquetarPieza(ix, next.id, code, ctx);
}

export interface Pegatina {
  code: string;
  /** «Ricky», «Shure SM58 #3». */
  title: string;
  /** La ficha, si el título es un mote. */
  sub?: string;
  color?: ZoneColor;
}

export function pegatinaDe(ix: Index, p: Pieza, code = p.code): Pegatina {
  const f = ix.ficha.get(p.f);
  const title = piezaName(ix, p);
  const color = colorDe(ix, lugarDe(ix, p)?.id);
  return {
    code: code ?? '',
    title,
    ...(f && p.alias && f.name !== title ? { sub: f.name } : {}),
    ...(color ? { color } : {}),
  };
}

/**
 * Pegatinas QR para unas piezas: las que no tienen código reciben el
 * siguiente `MCM-…` libre; las que ya lo tienen se reimprimen con el suyo.
 * Los lotes no llevan etiqueta (hay que separarlos antes) y se cuentan
 * aparte.
 */
export function ponerQR(
  ix: Index,
  piezaIds: string[],
  ctx: Ctx,
): { changes: Change[]; pegatinas: Pegatina[]; lotes: number } {
  const ps = [...new Set(piezaIds)]
    .map((id) => ix.pieza.get(id))
    .filter((p): p is Pieza => !!p && p.st !== 'baja');
  const lotes = ps.filter((p) => p.qty > 1).length;
  const sueltas = ps.filter((p) => p.qty === 1);
  const nuevos = siguientesQR(ix, sueltas.filter((p) => !p.code).length);
  const changes: Change[] = [];
  const pegatinas: Pegatina[] = [];
  let k = 0;
  for (const p of sueltas) {
    if (p.code) {
      pegatinas.push(pegatinaDe(ix, p));
      continue;
    }
    const code = nuevos[k++];
    const { code: _c, ...rest } = p;
    changes.push(
      putPieza({ ...rest, code, u: ctx.now }),
      logChange(p.id, {
        id: ctx.makeId(),
        at: ctx.now,
        ...(ctx.by ? { by: ctx.by } : {}),
        k: 'cambio',
        txt: `Código ${code} (pegatina QR)`,
      }),
    );
    pegatinas.push(pegatinaDe(ix, p, code));
  }
  return { changes, pegatinas, lotes };
}
