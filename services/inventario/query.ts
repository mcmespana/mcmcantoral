/**
 * Buscar, filtrar y agrupar el inventario
 * (`13-inventario-tecnico.md` I-12): todo en el móvil, sobre el inventario
 * entero (son pocas cosas y así va al momento).
 *
 * - Texto sin tildes y por palabras (todas tienen que salir): nombre, marca,
 *   modelo, tipo, campos, mote, código, nota, dónde está y de quién es.
 * - Facetas combinables (Y entre facetas, O dentro de una), con recuentos
 *   que no cuentan su propia faceta (para ver cuántos habría).
 * - Una fila = una ficha en un grupo (si sus piezas están en varios sitios
 *   y se agrupa por sitio, sale en cada uno con lo suyo).
 *
 * Lógica PURA: `__tests__/inventarioQuery.test.ts`.
 */
import {
  ESTADOS,
  ESTADOS_AVISO,
  colorDe,
  estadoLabel,
  piezaName,
  rutaLugar,
  type Estado,
  type Ficha,
  type Index,
  type Lugar,
  type Pieza,
  type ZoneColor,
} from './model';
import {
  CATEGORIES,
  categoryOf,
  isCajaTipo,
  specsLine,
  tipoOf,
} from './taxonomy';
import { dondeAhora, enEvento, lugarAhora } from './salidas';

export type Flag =
  | 'sinCodigo'
  | 'conCodigo'
  | 'sinSitio'
  | 'cajas'
  | 'fuera'
  | 'noAparece'
  | 'lotes';

export const FLAG_LABEL: Record<Flag, string> = {
  sinCodigo: 'Sin código',
  conCodigo: 'Con código',
  sinSitio: 'Sin sitio',
  cajas: 'Cajas',
  fuera: 'Fuera',
  noAparece: 'No aparece',
  lotes: 'En lote',
};

export interface Filtro {
  q: string;
  cats: string[];
  /** Lugares (con lo de debajo). */
  lugares: string[];
  /** Cajas (con lo de dentro, también lo de sus cajas). */
  cajas: string[];
  estados: Estado[];
  /** `'org'` = de la organización. */
  duenos: string[];
  flags: Flag[];
}

export const NO_FILTER: Filtro = {
  q: '',
  cats: [],
  lugares: [],
  cajas: [],
  estados: [],
  duenos: [],
  flags: [],
};

export const isEmptyFilter = (f: Filtro) =>
  !f.q.trim() &&
  !f.cats.length &&
  !f.lugares.length &&
  !f.cajas.length &&
  !f.estados.length &&
  !f.duenos.length &&
  !f.flags.length;

export function fold(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

// ─── Texto de búsqueda ───────────────────────────────────────────────────────

const textCache = new WeakMap<Index, Map<string, string>>();

/** Todo lo buscable de una pieza, sin tildes (memorizado por índice). */
export function searchText(ix: Index, p: Pieza): string {
  let m = textCache.get(ix);
  if (!m) {
    m = new Map();
    textCache.set(ix, m);
  }
  const hit = m.get(p.id);
  if (hit !== undefined) return hit;
  const f = ix.ficha.get(p.f);
  const parts = [
    f?.name,
    f?.marca,
    f?.modelo,
    f ? categoryOf(f.cat).label : '',
    f ? tipoOf(f.cat, f.tipo)?.label : '',
    f ? specsLine(f.cat, f.tipo, f.specs) : '',
    f?.note,
    p.alias,
    p.code,
    p.note,
    p.n ? `#${p.n}` : '',
    dondeAhora(ix, p),
    p.dueno ? ix.dueno.get(p.dueno)?.name : '',
    p.st !== 'bien' ? estadoLabel(p.st) : '',
  ];
  const text = fold(parts.filter(Boolean).join(' · '));
  m.set(p.id, text);
  return text;
}

function tokens(q: string): string[] {
  return fold(q)
    .split(/\s+/)
    .map((t) => t.trim())
    .filter(Boolean);
}

// ─── Filtrar ─────────────────────────────────────────────────────────────────

type Facet = 'cats' | 'lugares' | 'cajas' | 'estados' | 'duenos' | 'flags';

function inCajas(ix: Index, p: Pieza, cajas: Set<string>): boolean {
  let cur: Pieza | undefined = p;
  for (let i = 0; cur?.dentro && i < 12; i++) {
    if (cajas.has(cur.dentro)) return true;
    cur = ix.pieza.get(cur.dentro);
  }
  return cajas.has(p.id);
}

function flagOk(ix: Index, p: Pieza, flag: Flag): boolean {
  switch (flag) {
    case 'sinCodigo':
      return !p.code && p.qty === 1;
    case 'conCodigo':
      return !!p.code;
    case 'sinSitio':
      return !lugarAhora(ix, p) && !enEvento(ix, p);
    case 'cajas':
      return !!p.caja;
    case 'fuera':
      return (ix.fuera.get(p.id) ?? 0) > 0;
    case 'noAparece':
      return p.visto?.ok === false;
    case 'lotes':
      return p.qty > 1;
  }
}

/** Un predicado con todos los filtros menos `skip` (para los recuentos). */
function matcher(ix: Index, f: Filtro, skip?: Facet) {
  const toks = tokens(f.q);
  const cats = new Set(f.cats);
  const estados = new Set(f.estados);
  const duenos = new Set(f.duenos);
  const cajas = new Set(f.cajas);
  const lugares = new Set<string>();
  for (const id of f.lugares) {
    // Con lo de debajo.
    const stack = [id];
    while (stack.length && lugares.size < 1000) {
      const cur = stack.pop() as string;
      if (lugares.has(cur)) continue;
      lugares.add(cur);
      for (const h of ix.hijos.get(cur) ?? []) stack.push(h.id);
    }
  }
  // Lo retirado no sale salvo que se pida.
  const showBaja = f.estados.includes('baja');
  return (p: Pieza): boolean => {
    const ficha = ix.ficha.get(p.f);
    if (!ficha) return false;
    // (Al contar los estados sí cuenta, para que «Retirado» diga cuántos hay.)
    if (p.st === 'baja' && !showBaja && skip !== 'estados') return false;
    if (skip !== 'cats' && cats.size && !cats.has(ficha.cat)) return false;
    if (skip !== 'estados' && estados.size && !estados.has(p.st)) return false;
    if (skip !== 'duenos' && duenos.size && !duenos.has(p.dueno ?? 'org'))
      return false;
    if (skip !== 'lugares' && lugares.size) {
      const l = lugarAhora(ix, p);
      if (!l || !lugares.has(l.id)) return false;
    }
    if (skip !== 'cajas' && cajas.size && !inCajas(ix, p, cajas)) return false;
    if (skip !== 'flags' && f.flags.some((fl) => !flagOk(ix, p, fl)))
      return false;
    if (toks.length) {
      const text = searchText(ix, p);
      if (!toks.every((t) => text.includes(t))) return false;
    }
    return true;
  };
}

export function filtrar(ix: Index, f: Filtro): Pieza[] {
  const ok = matcher(ix, f);
  return ix.inv.piezas.filter(ok);
}

// ─── Recuentos por faceta ────────────────────────────────────────────────────

export interface FacetCount {
  id: string;
  label: string;
  n: number;
  color?: ZoneColor;
}

function countBy(
  ps: Pieza[],
  key: (p: Pieza) => string | string[] | undefined,
): Map<string, number> {
  const out = new Map<string, number>();
  for (const p of ps) {
    const k = key(p);
    const ks = Array.isArray(k) ? k : k ? [k] : [];
    for (const x of ks) out.set(x, (out.get(x) ?? 0) + p.qty);
  }
  return out;
}

/** Cuántas unidades saldrían con cada valor de cada faceta. */
export function facetas(ix: Index, f: Filtro) {
  const without = (skip: Facet) => ix.inv.piezas.filter(matcher(ix, f, skip));

  const cats = countBy(without('cats'), (p) => ix.ficha.get(p.f)?.cat);
  const estados = countBy(without('estados'), (p) => p.st);
  const duenos = countBy(without('duenos'), (p) => p.dueno ?? 'org');
  const lugares = countBy(without('lugares'), (p) =>
    rutaLugar(ix, lugarAhora(ix, p)?.id).map((l) => l.id),
  );
  const flagBase = without('flags');
  const flags = new Map<string, number>();
  for (const fl of Object.keys(FLAG_LABEL) as Flag[]) {
    const n = flagBase
      .filter((p) => flagOk(ix, p, fl))
      .reduce((s, p) => s + p.qty, 0);
    flags.set(fl, n);
  }

  return {
    cats: CATEGORIES.map((c) => ({
      id: c.id,
      label: c.label,
      n: cats.get(c.id) ?? 0,
    })),
    estados: ESTADOS.map((e) => ({
      id: e.id,
      label: e.label,
      n: estados.get(e.id) ?? 0,
    })),
    duenos: [
      { id: 'org', label: 'Del colegio', n: duenos.get('org') ?? 0 },
      ...ix.inv.duenos.map((d) => ({
        id: d.id,
        label: d.name,
        n: duenos.get(d.id) ?? 0,
      })),
    ],
    lugares: ix.inv.lugares.map((l) => ({
      id: l.id,
      label: l.name,
      n: lugares.get(l.id) ?? 0,
      ...(colorDe(ix, l.id) ? { color: colorDe(ix, l.id) } : {}),
    })),
    flags: (Object.keys(FLAG_LABEL) as Flag[]).map((fl) => ({
      id: fl,
      label: FLAG_LABEL[fl],
      n: flags.get(fl) ?? 0,
    })),
  } satisfies Record<Exclude<Facet, 'cajas'>, FacetCount[]>;
}

// ─── Agrupar ─────────────────────────────────────────────────────────────────

export type Agrupar = 'lugar' | 'categoria' | 'estado' | 'nada';

export const AGRUPAR_LABEL: Record<Agrupar, string> = {
  lugar: 'Por sitio',
  categoria: 'Por tipo',
  estado: 'Por estado',
  nada: 'Todo junto',
};

export interface Sitio {
  label: string;
  qty: number;
  color?: ZoneColor;
}

export interface Fila {
  /** `<grupo>|<ficha>` (o `|<ficha>#<pieza>` si va sola): estable. */
  key: string;
  ficha: Ficha;
  /**
   * Una pieza con nombre propio (una caja, o con mote): va en su fila y se
   * la llama así («Ricky», no «Flight case ×3»).
   */
  title?: string;
  piezas: Pieza[];
  qty: number;
  /** Dónde están sus piezas (con unidades), de más a menos. */
  sitios: Sitio[];
  /** Los estados que no son «Bien», sin repetir. */
  avisos: Estado[];
  /** Unidades fuera (en un evento; lo instalado está en su sitio). */
  fuera: number;
}

export interface Grupo {
  key: string;
  title: string;
  color?: ZoneColor;
  /** Para pintar el icono de la categoría. */
  cat?: string;
  qty: number;
  filas: Fila[];
}

function fila(ix: Index, key: string, ficha: Ficha, ps: Pieza[]): Fila {
  const sitios = new Map<string, Sitio>();
  for (const p of ps) {
    const label = dondeAhora(ix, p);
    const cur = sitios.get(label);
    if (cur) cur.qty += p.qty;
    else {
      const color = colorDe(ix, lugarAhora(ix, p)?.id);
      sitios.set(label, { label, qty: p.qty, ...(color ? { color } : {}) });
    }
  }
  const avisos = [...new Set(ps.map((p) => p.st))].filter(
    (s) => s !== 'bien' && s !== 'nuevo',
  );
  return {
    key: `${key}|${ficha.id}`,
    ficha,
    piezas: ps,
    qty: ps.reduce((s, p) => s + p.qty, 0),
    sitios: [...sitios.values()].sort((a, b) => b.qty - a.qty),
    avisos,
    fuera: ps.reduce((s, p) => s + Math.min(p.qty, ix.fuera.get(p.id) ?? 0), 0),
  };
}

/** Las cajas y las piezas con mote se ven por su nombre, cada una en su fila. */
function conNombre(ix: Index, p: Pieza): boolean {
  if (p.alias) return true;
  const f = ix.ficha.get(p.f);
  return !!f && isCajaTipo(f.cat, f.tipo);
}

/** El orden de los sitios: el del árbol de lugares (zona, estancia…). */
function sitioOrder(ix: Index): Map<string, number> {
  const out = new Map<string, number>();
  let i = 0;
  const walk = (parent: string) => {
    for (const l of ix.hijos.get(parent) ?? []) {
      out.set(l.id, i++);
      walk(l.id);
    }
  };
  walk('');
  return out;
}

export function agrupar(ix: Index, ps: Pieza[], by: Agrupar): Grupo[] {
  const groups = new Map<
    string,
    {
      title: string;
      sort: string;
      color?: ZoneColor;
      cat?: string;
      ps: Pieza[];
    }
  >();
  const order = by === 'lugar' ? sitioOrder(ix) : null;
  const catIndex = new Map<string, number>(CATEGORIES.map((c, i) => [c.id, i]));
  const estIndex = new Map<string, number>(ESTADOS.map((e, i) => [e.id, i]));

  for (const p of ps) {
    const f = ix.ficha.get(p.f);
    if (!f) continue;
    let key: string;
    let title: string;
    let sort: string;
    let color: ZoneColor | undefined;
    let cat: string | undefined;
    if (by === 'lugar') {
      // Dónde está AHORA: lo de una instalación, en su lugar; lo que se ha
      // llevado un evento, en su propio grupo («En Villancicos»), al final.
      const l = lugarAhora(ix, p);
      title = dondeAhora(ix, p);
      key = title;
      const o = l
        ? (order?.get(l.id) ?? 9999)
        : enEvento(ix, p)
          ? 99998
          : 99999;
      sort = `${String(o).padStart(5, '0')}|${title}`;
      color = colorDe(ix, l?.id);
    } else if (by === 'categoria') {
      key = f.cat;
      title = categoryOf(f.cat).label;
      sort = String(catIndex.get(f.cat) ?? 99).padStart(3, '0');
      cat = f.cat;
    } else if (by === 'estado') {
      key = p.st;
      title = estadoLabel(p.st);
      sort = String(estIndex.get(p.st) ?? 99).padStart(3, '0');
    } else {
      key = 'todo';
      title = 'Todo';
      sort = '';
    }
    const g = groups.get(key);
    if (g) g.ps.push(p);
    else
      groups.set(key, {
        title,
        sort,
        ...(color ? { color } : {}),
        ...(cat ? { cat } : {}),
        ps: [p],
      });
  }

  return [...groups.entries()]
    .sort(([, a], [, b]) => a.sort.localeCompare(b.sort, 'es'))
    .map(([key, g]) => {
      const byFicha = new Map<string, Pieza[]>();
      for (const p of g.ps) {
        const k = conNombre(ix, p) ? `${p.f}#${p.id}` : p.f;
        const list = byFicha.get(k);
        if (list) list.push(p);
        else byFicha.set(k, [p]);
      }
      const filas = [...byFicha.entries()]
        .map(([k, list]) => {
          const r = fila(ix, key, ix.ficha.get(list[0].f) as Ficha, list);
          if (!k.includes('#')) return r;
          return { ...r, key: `${key}|${k}`, title: piezaName(ix, list[0]) };
        })
        .sort(
          (a, b) =>
            (catIndex.get(a.ficha.cat) ?? 99) -
              (catIndex.get(b.ficha.cat) ?? 99) ||
            (a.title ?? a.ficha.name).localeCompare(
              b.title ?? b.ficha.name,
              'es',
              { numeric: true },
            ),
        );
      return {
        key,
        title: g.title,
        ...(g.color ? { color: g.color } : {}),
        ...(g.cat ? { cat: g.cat } : {}),
        qty: filas.reduce((s, r) => s + r.qty, 0),
        filas,
      };
    });
}

// ─── Avisos (la entrada) ─────────────────────────────────────────────────────

export interface Aviso {
  id: Estado | 'noAparece' | 'personas' | 'sinSitio';
  label: string;
  n: number;
  filtro: Partial<Filtro>;
}

/** Lo que pide atención, con el filtro que lo enseña. Solo lo que hay. */
export function avisos(ix: Index): Aviso[] {
  const ps = ix.inv.piezas.filter((p) => p.st !== 'baja');
  const sum = (pred: (p: Pieza) => boolean) =>
    ps.filter(pred).reduce((s, p) => s + p.qty, 0);
  const out: Aviso[] = ESTADOS_AVISO.map((st) => ({
    id: st,
    label: estadoLabel(st),
    n: sum((p) => p.st === st),
    filtro: { estados: [st] },
  }));
  out.push(
    {
      id: 'noAparece',
      label: 'No aparece',
      n: sum((p) => p.visto?.ok === false),
      filtro: { flags: ['noAparece'] },
    },
    {
      id: 'personas',
      label: 'De personas',
      n: sum((p) => !!p.dueno),
      filtro: { duenos: ix.inv.duenos.map((d) => d.id) },
    },
    {
      id: 'sinSitio',
      label: 'Sin sitio',
      n: sum((p) => !lugarAhora(ix, p) && !enEvento(ix, p)),
      filtro: { flags: ['sinSitio'] },
    },
  );
  return out.filter((a) => a.n > 0);
}

/** Resumen por zona de arriba: unidades y su color (la entrada). */
export function porZona(ix: Index) {
  const zonas = ix.hijos.get('') ?? [];
  const ps = ix.inv.piezas.filter((p) => p.st !== 'baja');
  return zonas.map((z) => {
    const n = ps
      .filter((p) => {
        const l = lugarAhora(ix, p);
        return !!l && rutaLugar(ix, l.id)[0]?.id === z.id;
      })
      .reduce((s, p) => s + p.qty, 0);
    return { lugar: z, n, color: colorDe(ix, z.id) };
  });
}

export function totales(ix: Index) {
  const ps = ix.inv.piezas.filter((p) => p.st !== 'baja');
  return {
    unidades: ps.reduce((s, p) => s + p.qty, 0),
    fichas: new Set(ps.map((p) => p.f)).size,
  };
}

/** El árbol de lugares en orden, con su profundidad. */
export function arbolLugares(ix: Index): { lugar: Lugar; depth: number }[] {
  const out: { lugar: Lugar; depth: number }[] = [];
  const seen = new Set<string>();
  const walk = (parent: string, depth: number) => {
    for (const l of ix.hijos.get(parent) ?? []) {
      if (seen.has(l.id)) continue;
      seen.add(l.id);
      out.push({ lugar: l, depth });
      walk(l.id, depth + 1);
    }
  };
  walk('', 0);
  return out;
}
