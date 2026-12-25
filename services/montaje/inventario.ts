/**
 * Los montajes con el inventario técnico (`13-inventario-tecnico.md` F4,
 * I-07). Lógica PURA: `__tests__/montajeInventario.test.ts`.
 *
 * - Una línea del material puede apuntar a una ficha del inventario («SM58
 *   ×4») o a una pieza concreta (Ricky): `MaterialItem.ref`.
 * - Para coger, esas líneas se agrupan por **dónde están ahora** (zona ›
 *   estancia, y la caja si van dentro), no por el `site` que se escribió.
 * - Una **instalación** (`kind: 'fija'`) está montada mientras lo cogido a la
 *   ida no haya vuelto.
 *
 * No se reexporta desde `services/montaje` (importa el inventario y el
 * inventario importa tipos de aquí): se importa por su ruta.
 */
import {
  cajasDe,
  lugarDe,
  piezaName,
  rutaLugar,
  type CatId,
  type Fila,
  type Index,
  type Pieza,
} from '@/services/inventario';
import {
  dateLabel,
  rowState,
  type CategoryId,
  type ItemRef,
  type MaterialItem,
  type Montaje,
  type MontajeMeta,
} from './model';

// ─── Categorías ──────────────────────────────────────────────────────────────

/** La categoría del inventario → la de la lista del montaje. */
export const CAT_MONTAJE: Record<CatId, CategoryId> = {
  cables: 'cables',
  corriente: 'cables',
  adaptadores: 'cables',
  altavoces: 'audio',
  micros: 'audio',
  mesas: 'audio',
  luces: 'luces',
  video: 'video',
  soportes: 'escenario',
  cajas: 'otros',
  instrumentos: 'instrumentos',
  otros: 'otros',
};

export function catMontaje(cat: string): CategoryId {
  return (CAT_MONTAJE as Record<string, CategoryId>)[cat] ?? 'otros';
}

// ─── Dónde está ahora ────────────────────────────────────────────────────────

export const SIN_SITIO = 'Sin sitio';

/** «Iglesia › Coro» (la zona y la estancia; lo de más abajo, fuera). */
export function sitioCorto(ix: Index, lugarId?: string): string {
  const ruta = rutaLugar(ix, lugarId).map((l) => l.name);
  return ruta.length ? ruta.slice(0, 2).join(' › ') : SIN_SITIO;
}

/**
 * Dónde ir a coger una pieza: si está en otro montaje o instalación, allí
 * («En Misa del Gallo», o el lugar de la instalación); si va en una caja,
 * «Salón de actos › Almacén técnico › Ricky»; si no, su lugar. Lo que tiene
 * ESTE montaje (`selfUso`) no cuenta: si no, al marcarlo saltaría de grupo.
 */
export function sitioDePieza(ix: Index, p: Pieza, selfUso?: string): string {
  const cadena = [p, ...cajasDe(ix, p)];
  for (const x of cadena) {
    const u = (ix.usos.get(x.id) ?? []).find(
      (u) => u.uso !== selfUso && u.qty >= x.qty,
    );
    if (!u) continue;
    if (u.s.k === 'fija' && u.s.lugar && ix.lugar.has(u.s.lugar)) {
      return sitioCorto(ix, u.s.lugar);
    }
    return `En ${u.s.t}`;
  }
  const fuera = cadena[cadena.length - 1];
  const base = sitioCorto(ix, lugarDe(ix, p)?.id);
  return fuera === p ? base : `${base} › ${piezaName(ix, fuera)}`;
}

/**
 * Dónde ir a coger una línea del inventario: la pieza, o el sitio donde hay
 * más unidades de la ficha. `undefined` si ya no existe.
 */
export function sitioDeRef(
  ix: Index,
  ref: ItemRef,
  selfUso?: string,
): string | undefined {
  if (ref.p) {
    const p = ix.pieza.get(ref.p);
    return p ? sitioDePieza(ix, p, selfUso) : undefined;
  }
  const count = new Map<string, number>();
  for (const p of ix.deFicha.get(ref.f) ?? []) {
    if (p.st === 'baja') continue;
    const s = sitioDePieza(ix, p, selfUso);
    count.set(s, (count.get(s) ?? 0) + p.qty);
  }
  let best: string | undefined;
  let max = 0;
  for (const [s, n] of count) {
    if (n > max) {
      best = s;
      max = n;
    }
  }
  return best;
}

/** El montaje con las líneas del inventario en su sitio de ahora. */
export function conSitiosVivos(
  m: Montaje,
  ix: Index,
  selfUso?: string,
): Montaje {
  if (!m.items.some((it) => it.ref)) return m;
  return {
    ...m,
    items: m.items.map((it) => {
      if (!it.ref) return it;
      const site = sitioDeRef(ix, it.ref, selfUso);
      return site && site !== it.site ? { ...it, site } : it;
    }),
  };
}

// ─── Añadir del inventario ───────────────────────────────────────────────────

export function refIgual(a?: ItemRef, b?: ItemRef): boolean {
  return !!a && !!b && a.f === b.f && (a.p ?? '') === (b.p ?? '');
}

/** La línea que ya apunta a eso (para sumar en vez de repetir). */
export function lineaConRef(
  m: Montaje,
  ref: ItemRef,
): MaterialItem | undefined {
  return m.items.find((it) => refIgual(it.ref, ref));
}

/** La pieza concreta de una fila con nombre propio (Ricky); si no, nada. */
function piezaDeFila(f: Fila): Pieza | undefined {
  return f.title && f.piezas.length === 1 ? f.piezas[0] : undefined;
}

export function refDeFila(f: Fila): ItemRef {
  const p = piezaDeFila(f);
  return { f: f.ficha.id, ...(p ? { p: p.id } : {}) };
}

/** Unidades de una fila y cuántas no tiene otro montaje. */
export function libresDeFila(
  ix: Index,
  f: Fila,
  selfUso?: string,
): { total: number; libres: number } {
  let total = 0;
  let fuera = 0;
  for (const p of f.piezas) {
    if (p.st === 'baja') continue;
    total += p.qty;
    const otros = (ix.usos.get(p.id) ?? [])
      .filter((u) => u.uso !== selfUso)
      .reduce((s, u) => s + u.qty, 0);
    fuera += Math.min(p.qty, otros);
  }
  return { total, libres: Math.max(0, total - fuera) };
}

export type NuevaLinea = Pick<
  MaterialItem,
  'name' | 'units' | 'site' | 'cat' | 'ref'
>;

/** La línea del montaje para una fila del inventario. */
export function lineaDeFila(
  ix: Index,
  f: Fila,
  units: number,
  selfUso?: string,
): NuevaLinea {
  const ref = refDeFila(f);
  return {
    name: f.title ?? f.ficha.name,
    units: Math.max(1, Math.floor(units)),
    site: sitioDeRef(ix, ref, selfUso) ?? SIN_SITIO,
    cat: catMontaje(f.ficha.cat),
    ref,
  };
}

/**
 * Lo que hay que escribir para añadir líneas: las que ya estaban suben de
 * unidades; las nuevas, nuevas.
 */
export function planAnadir(
  m: Montaje,
  lineas: NuevaLinea[],
): { suben: MaterialItem[]; nuevas: NuevaLinea[] } {
  const suben = new Map<string, MaterialItem>();
  const nuevas: NuevaLinea[] = [];
  for (const l of lineas) {
    const ya = l.ref ? lineaConRef(m, l.ref) : undefined;
    if (ya) {
      const cur = suben.get(ya.id) ?? ya;
      suben.set(ya.id, { ...cur, units: cur.units + l.units });
      continue;
    }
    const igual = nuevas.find((n) => refIgual(n.ref, l.ref));
    if (igual) igual.units += l.units;
    else nuevas.push({ ...l });
  }
  return { suben: [...suben.values()], nuevas };
}

// ─── Instalaciones ───────────────────────────────────────────────────────────

export type EstadoInstalacion = 'sin-montar' | 'montada' | 'recogida';

/**
 * Montada: se ha cogido algo a la ida y no ha vuelto todo (lo que no tiene
 * marca de vuelta, o solo una nota). Recogida: todo lo cogido tiene ya su
 * marca de vuelta.
 */
export function estadoInstalacion(m: Montaje): EstadoInstalacion {
  const cogido = m.items.filter((it) => m.marks.ida[it.id]?.s === 'ok');
  if (!cogido.length) return 'sin-montar';
  return cogido.some((it) => rowState(m, 'vuelta', it.id) === 'pending')
    ? 'montada'
    : 'recogida';
}

/** «Iglesia › Coro», o nada si no tiene lugar (o ya no existe). */
export function lugarInstalacion(
  ix: Index,
  meta: Pick<MontajeMeta, 'lugar'>,
): string | undefined {
  return meta.lugar && ix.lugar.has(meta.lugar)
    ? rutaLugar(ix, meta.lugar)
        .map((l) => l.name)
        .join(' › ')
    : undefined;
}

/** «del 1 oct 2026 al 30 jun 2027», «desde 1 oct 2026»… */
export function periodoLabel(
  meta: Pick<MontajeMeta, 'date' | 'hasta'>,
): string | undefined {
  const desde = dateLabel(meta.date);
  const hasta = dateLabel(meta.hasta);
  if (desde && hasta) return `del ${desde} al ${hasta}`;
  if (desde) return `desde el ${desde}`;
  if (hasta) return `hasta el ${hasta}`;
  return undefined;
}

/**
 * La línea de estado de una instalación: «Montada en Iglesia › Coro desde el
 * 1 oct 2026», «Recogida», «Sin montar · Iglesia › Coro, del … al …».
 */
export function lineaInstalacion(
  estado: EstadoInstalacion,
  meta: Pick<MontajeMeta, 'date' | 'hasta' | 'lugar'>,
  ix: Index,
): string {
  const donde = lugarInstalacion(ix, meta);
  const periodo = periodoLabel(meta);
  if (estado === 'montada') {
    return ['Montada', donde ? `en ${donde}` : '', periodo ?? '']
      .filter(Boolean)
      .join(' ');
  }
  if (estado === 'recogida') return 'Recogida';
  const resto = [donde, periodo].filter(Boolean).join(', ');
  return resto ? `Sin montar · ${resto}` : 'Sin montar';
}
