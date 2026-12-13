/**
 * Inventario del equipo técnico
 * (`docs/planes/fork-cantoral/13-inventario-tecnico.md` §4).
 *
 *   tecnica/inventario/
 *     lugares/<id>  { name, parent?, color?, order, ext?, note?, u }
 *     fichas/<id>   { name, cat, tipo?, marca?, modelo?, specs?, img?,
 *                     links?, note?, u }
 *     piezas/<id>   { f, qty?, n?, alias?, code?, lugar? | dentro?, caja?,
 *                     dueno?, st?, anio?, note?, visto?, u }
 *     duenos/<id>   { name, kind, u }
 *     salidas/<uso> { <pieza>: qty }
 *   tecnica/historial/<pieza>/<id> { at, by?, k, txt }
 *
 * - **Ficha** = qué es (SM58, XLR 10 m). **Pieza** = cada cosa física, o un
 *   **lote** de iguales en el mismo sitio (`qty` > 1).
 * - Una pieza vive en un **lugar** o **dentro** de otra pieza que es caja
 *   (flight case, bolsa…): mover la caja mueve lo de dentro.
 * - Cada entidad se escribe entera con su `u` (hora): si dos chocan, gana
 *   la última (`services/inventario/store.ts`).
 *
 * Lógica PURA: `__tests__/inventarioModel.test.ts`.
 */
import {
  autoName,
  defaultLote,
  isCajaTipo,
  isCatId,
  parseSpecs,
  tipoOf,
  type CatId,
  type Specs,
} from './taxonomy';

// ─── Tipos ───────────────────────────────────────────────────────────────────

export const ESTADOS = [
  { id: 'nuevo', label: 'Nuevo', short: 'Nuevo' },
  { id: 'bien', label: 'Bien', short: 'Bien' },
  { id: 'probar', label: 'Por probar', short: 'Probar' },
  { id: 'averiado', label: 'Averiado', short: 'Averiado' },
  { id: 'reparando', label: 'En reparación', short: 'Reparación' },
  { id: 'retirar', label: 'Por retirar', short: 'Retirar' },
  { id: 'baja', label: 'Retirado', short: 'Retirado' },
] as const;

export type Estado = (typeof ESTADOS)[number]['id'];

const ESTADO_IDS = new Set<string>(ESTADOS.map((e) => e.id));

export const estadoLabel = (e: Estado): string =>
  ESTADOS.find((x) => x.id === e)?.label ?? 'Bien';

/** Lo que pide atención (avisos, «Día de pruebas»). */
export const ESTADOS_AVISO: readonly Estado[] = [
  'probar',
  'averiado',
  'reparando',
  'retirar',
];

/** Los colores de cinta de las zonas: un dato del mundo real. */
export const ZONE_COLORS = [
  { id: 'rojo', label: 'Rojo' },
  { id: 'naranja', label: 'Naranja' },
  { id: 'amarillo', label: 'Amarillo' },
  { id: 'verde', label: 'Verde' },
  { id: 'azul', label: 'Azul' },
  { id: 'morado', label: 'Morado' },
  { id: 'rosa', label: 'Rosa' },
  { id: 'blanco', label: 'Blanco' },
  { id: 'negro', label: 'Negro' },
  { id: 'gris', label: 'Gris' },
] as const;

export type ZoneColor = (typeof ZONE_COLORS)[number]['id'];

const ZONE_IDS = new Set<string>(ZONE_COLORS.map((c) => c.id));

export interface Lugar {
  id: string;
  name: string;
  parent?: string;
  color?: ZoneColor;
  order: number;
  /** Fuera del colegio («Casa de Pepe»). */
  ext?: boolean;
  note?: string;
  u: number;
}

export interface Link {
  id: string;
  title: string;
  url: string;
}

export interface Ficha {
  id: string;
  name: string;
  cat: CatId;
  tipo?: string;
  marca?: string;
  modelo?: string;
  specs?: Specs;
  /** Foto o imagen de referencia (URL). */
  img?: string;
  links: Link[];
  note?: string;
  u: number;
}

export interface Visto {
  at: number;
  by?: string;
  /** `false`: la revisión la buscó y no apareció. */
  ok: boolean;
  /** Visto en otro sitio que el suyo. */
  lugar?: string;
}

export interface Pieza {
  id: string;
  /** Su ficha. */
  f: string;
  /** Unidades (> 1 = lote, sin código propio). */
  qty: number;
  /** Número dentro de la ficha (#1, #2…). */
  n?: number;
  /** Mote: «Ricky», «Chiquitini». */
  alias?: string;
  /** Lo que lleva la etiqueta (código de barras o QR), tal cual. */
  code?: string;
  /** Dónde vive: un lugar… */
  lugar?: string;
  /** …o dentro de una caja (otra pieza). */
  dentro?: string;
  /** Es un contenedor: se le pueden meter cosas. */
  caja?: boolean;
  /** Sin dueño = de la organización (el colegio). */
  dueno?: string;
  st: Estado;
  /** Año de compra. */
  anio?: number;
  note?: string;
  visto?: Visto;
  u: number;
}

export interface Dueno {
  id: string;
  name: string;
  kind: 'persona' | 'empresa';
  u: number;
}

export interface Inventario {
  lugares: Lugar[];
  fichas: Ficha[];
  piezas: Pieza[];
  duenos: Dueno[];
  /** Lo que está fuera, por montaje o instalación (F4): pieza → unidades. */
  salidas: Record<string, Record<string, number>>;
}

export const EMPTY: Inventario = {
  lugares: [],
  fichas: [],
  piezas: [],
  duenos: [],
  salidas: {},
};

// ─── Lectura (sin fiarse de lo que llegue) ───────────────────────────────────

type Raw = Record<string, unknown>;

const isObj = (v: unknown): v is Raw =>
  !!v && typeof v === 'object' && !Array.isArray(v);

function str(v: unknown, max = 500): string | undefined {
  return typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : undefined;
}

function num(v: unknown): number | undefined {
  return typeof v === 'number' && Number.isFinite(v) ? v : undefined;
}

function entries(v: unknown): [string, unknown][] {
  if (Array.isArray(v)) return v.map((x, i) => [String(i), x]);
  return isObj(v) ? Object.entries(v) : [];
}

const opt = <K extends string, V>(k: K, v: V | undefined) =>
  (v === undefined ? {} : { [k]: v }) as { [P in K]?: V };

export function parseLugar(id: string, v: unknown): Lugar | null {
  if (!isObj(v)) return null;
  const name = str(v.name, 80);
  if (!name) return null;
  const color = typeof v.color === 'string' && ZONE_IDS.has(v.color);
  return {
    id,
    name,
    ...opt('parent', str(v.parent, 40)),
    ...(color ? { color: v.color as ZoneColor } : {}),
    order: num(v.order) ?? 0,
    ...(v.ext === true ? { ext: true } : {}),
    ...opt('note', str(v.note, 1000)),
    u: num(v.u) ?? 0,
  };
}

export function parseFicha(id: string, v: unknown): Ficha | null {
  if (!isObj(v)) return null;
  const name = str(v.name, 120);
  if (!name) return null;
  const links: Link[] = [];
  for (const [lid, l] of entries(v.links)) {
    if (!isObj(l)) continue;
    const url = str(l.url, 2000);
    if (url) links.push({ id: lid, title: str(l.title, 120) ?? url, url });
  }
  const cat = isCatId(v.cat) ? v.cat : 'otros';
  const tipo = str(v.tipo, 40);
  return {
    id,
    name,
    cat,
    ...(tipo && tipoOf(cat, tipo) ? { tipo } : {}),
    ...opt('marca', str(v.marca, 60)),
    ...opt('modelo', str(v.modelo, 80)),
    ...opt('specs', parseSpecs(v.specs)),
    ...opt('img', str(v.img, 2000)),
    links,
    ...opt('note', str(v.note, 2000)),
    u: num(v.u) ?? 0,
  };
}

function parseVisto(v: unknown): Visto | undefined {
  if (!isObj(v)) return undefined;
  const at = num(v.at);
  if (at === undefined) return undefined;
  return {
    at,
    ...opt('by', str(v.by, 4)),
    ok: v.ok !== false,
    ...opt('lugar', str(v.lugar, 40)),
  };
}

export function parsePieza(id: string, v: unknown): Pieza | null {
  if (!isObj(v)) return null;
  const f = str(v.f, 40);
  if (!f) return null;
  const qty = num(v.qty);
  const n = num(v.n);
  const anio = num(v.anio);
  const dentro = str(v.dentro, 40);
  const lugar = dentro ? undefined : str(v.lugar, 40);
  return {
    id,
    f,
    qty: qty && qty >= 1 ? Math.floor(qty) : 1,
    ...(n && n >= 1 ? { n: Math.floor(n) } : {}),
    ...opt('alias', str(v.alias, 60)),
    ...opt('code', str(v.code, 120)),
    ...opt('lugar', lugar),
    ...(dentro && dentro !== id ? { dentro } : {}),
    ...(v.caja === true ? { caja: true } : {}),
    ...opt('dueno', str(v.dueno, 40)),
    st:
      typeof v.st === 'string' && ESTADO_IDS.has(v.st)
        ? (v.st as Estado)
        : 'bien',
    ...(anio && anio >= 1950 && anio <= 2200 ? { anio: Math.floor(anio) } : {}),
    ...opt('note', str(v.note, 2000)),
    ...opt('visto', parseVisto(v.visto)),
    u: num(v.u) ?? 0,
  };
}

export function parseDueno(id: string, v: unknown): Dueno | null {
  if (!isObj(v)) return null;
  const name = str(v.name, 80);
  if (!name) return null;
  return {
    id,
    name,
    kind: v.kind === 'empresa' ? 'empresa' : 'persona',
    u: num(v.u) ?? 0,
  };
}

const byOrder = (a: Lugar, b: Lugar) =>
  a.order - b.order || a.name.localeCompare(b.name, 'es');

export function parseInventario(raw: unknown): Inventario {
  const r = isObj(raw) ? raw : {};
  const list = <T>(v: unknown, parse: (id: string, x: unknown) => T | null) =>
    entries(v)
      .map(([id, x]) => parse(id, x))
      .filter((x): x is T => !!x);

  const fichas = list(r.fichas, parseFicha);
  const fichaIds = new Set(fichas.map((f) => f.id));
  // Una pieza sin ficha no se puede pintar: fuera.
  const piezas = list(r.piezas, parsePieza).filter((p) => fichaIds.has(p.f));

  const salidas: Inventario['salidas'] = {};
  for (const [uso, v] of entries(r.salidas)) {
    const out: Record<string, number> = {};
    for (const [pid, q] of entries(v)) {
      const n = num(q);
      if (n && n > 0) out[pid] = Math.floor(n);
    }
    if (Object.keys(out).length) salidas[uso] = out;
  }

  return {
    lugares: list(r.lugares, parseLugar).sort(byOrder),
    fichas: fichas.sort((a, b) => a.name.localeCompare(b.name, 'es')),
    piezas,
    duenos: list(r.duenos, parseDueno).sort((a, b) =>
      a.name.localeCompare(b.name, 'es'),
    ),
    salidas,
  };
}

// ─── Índice (búsquedas rápidas) ──────────────────────────────────────────────

export interface Index {
  inv: Inventario;
  lugar: Map<string, Lugar>;
  ficha: Map<string, Ficha>;
  pieza: Map<string, Pieza>;
  dueno: Map<string, Dueno>;
  /** Hijos de cada lugar (`''` = las zonas de arriba). */
  hijos: Map<string, Lugar[]>;
  /** Piezas de cada ficha. */
  deFicha: Map<string, Pieza[]>;
  /** Lo que hay dentro de cada caja. */
  dentroDe: Map<string, Pieza[]>;
  /** Lo que vive directamente en cada lugar. */
  enLugar: Map<string, Pieza[]>;
  /** Código → pieza. */
  code: Map<string, Pieza>;
  /** Unidades fuera de cada pieza (todas las salidas). */
  fuera: Map<string, number>;
}

function push<K, V>(m: Map<K, V[]>, k: K, v: V) {
  const cur = m.get(k);
  if (cur) cur.push(v);
  else m.set(k, [v]);
}

export function buildIndex(inv: Inventario): Index {
  const lugar = new Map(inv.lugares.map((l) => [l.id, l]));
  const hijos = new Map<string, Lugar[]>();
  for (const l of inv.lugares) {
    // Un padre que no existe (borrado en otro móvil) = zona de arriba.
    push(hijos, l.parent && lugar.has(l.parent) ? l.parent : '', l);
  }
  const pieza = new Map(inv.piezas.map((p) => [p.id, p]));
  const deFicha = new Map<string, Pieza[]>();
  const dentroDe = new Map<string, Pieza[]>();
  const enLugar = new Map<string, Pieza[]>();
  const code = new Map<string, Pieza>();
  for (const p of inv.piezas) {
    push(deFicha, p.f, p);
    if (p.dentro && pieza.has(p.dentro)) push(dentroDe, p.dentro, p);
    else if (p.lugar && lugar.has(p.lugar)) push(enLugar, p.lugar, p);
    if (p.code) code.set(normCode(p.code), p);
  }
  for (const list of deFicha.values()) list.sort(byNum);
  const fuera = new Map<string, number>();
  for (const out of Object.values(inv.salidas)) {
    for (const [pid, q] of Object.entries(out)) {
      fuera.set(pid, (fuera.get(pid) ?? 0) + q);
    }
  }
  return {
    inv,
    lugar,
    ficha: new Map(inv.fichas.map((f) => [f.id, f])),
    pieza,
    dueno: new Map(inv.duenos.map((d) => [d.id, d])),
    hijos,
    deFicha,
    dentroDe,
    enLugar,
    code,
    fuera,
  };
}

function byNum(a: Pieza, b: Pieza) {
  return (a.n ?? 1e9) - (b.n ?? 1e9) || a.id.localeCompare(b.id);
}

/** El código como se compara: sin espacios a los lados ni mayúsculas. */
export function normCode(code: string): string {
  return code.trim().toUpperCase();
}

// ─── Dónde está cada cosa ────────────────────────────────────────────────────

const MAX_DEPTH = 12;

/** La cadena de cajas de una pieza, de la más cercana a la de fuera. */
export function cajasDe(ix: Index, p: Pieza): Pieza[] {
  const out: Pieza[] = [];
  const seen = new Set([p.id]);
  let cur = p.dentro ? ix.pieza.get(p.dentro) : undefined;
  while (cur && !seen.has(cur.id) && out.length < MAX_DEPTH) {
    out.push(cur);
    seen.add(cur.id);
    cur = cur.dentro ? ix.pieza.get(cur.dentro) : undefined;
  }
  return out;
}

/** El lugar donde vive una pieza (el de su caja más de fuera, si va dentro). */
export function lugarDe(ix: Index, p: Pieza): Lugar | undefined {
  const cajas = cajasDe(ix, p);
  const top = cajas.length ? cajas[cajas.length - 1] : p;
  return top.lugar ? ix.lugar.get(top.lugar) : undefined;
}

/** El camino de un lugar, de la zona de arriba hacia abajo. */
export function rutaLugar(ix: Index, id?: string): Lugar[] {
  const out: Lugar[] = [];
  const seen = new Set<string>();
  let cur = id ? ix.lugar.get(id) : undefined;
  while (cur && !seen.has(cur.id) && out.length < MAX_DEPTH) {
    out.unshift(cur);
    seen.add(cur.id);
    cur = cur.parent ? ix.lugar.get(cur.parent) : undefined;
  }
  return out;
}

/** El color de cinta de un lugar (el suyo o el de su zona). */
export function colorDe(ix: Index, lugarId?: string): ZoneColor | undefined {
  const ruta = rutaLugar(ix, lugarId);
  for (let i = ruta.length - 1; i >= 0; i--) {
    if (ruta[i].color) return ruta[i].color;
  }
  return undefined;
}

/** «Salón › Almacén técnico» */
export function lugarLabel(ix: Index, id?: string): string {
  const ruta = rutaLugar(ix, id);
  return ruta.length ? ruta.map((l) => l.name).join(' › ') : 'Sin sitio';
}

/** Cómo se llama una pieza: su mote, o el nombre de su ficha con su número. */
export function piezaName(ix: Index, p: Pieza, withNum = true): string {
  if (p.alias) return p.alias;
  const f = ix.ficha.get(p.f);
  const base = f?.name ?? '¿?';
  const many = (ix.deFicha.get(p.f)?.length ?? 0) > 1;
  return withNum && p.n && many ? `${base} #${p.n}` : base;
}

/** «Salón › Almacén técnico › Ricky» */
export function dondeLabel(ix: Index, p: Pieza): string {
  const cajas = cajasDe(ix, p)
    .reverse()
    .map((c) => piezaName(ix, c));
  const l = lugarDe(ix, p);
  return [...(l ? [lugarLabel(ix, l.id)] : ['Sin sitio']), ...cajas].join(
    ' › ',
  );
}

/** Todos los lugares de debajo de uno (él incluido). */
export function subLugares(ix: Index, id: string): Set<string> {
  const out = new Set<string>();
  const walk = (lid: string) => {
    if (out.has(lid) || out.size > 500) return;
    out.add(lid);
    for (const h of ix.hijos.get(lid) ?? []) walk(h.id);
  };
  walk(id);
  return out;
}

/** ¿Está la pieza (o su caja) en ese lugar o debajo? */
export function estaEn(ix: Index, p: Pieza, lugarId: string): boolean {
  const l = lugarDe(ix, p);
  return !!l && subLugares(ix, lugarId).has(l.id);
}

/** Todo lo que lleva una caja, también lo de sus cajas de dentro. */
export function contenido(ix: Index, cajaId: string): Pieza[] {
  const out: Pieza[] = [];
  const seen = new Set([cajaId]);
  const walk = (id: string) => {
    for (const p of ix.dentroDe.get(id) ?? []) {
      if (seen.has(p.id)) continue;
      seen.add(p.id);
      out.push(p);
      walk(p.id);
    }
  };
  walk(cajaId);
  return out;
}

/** ¿Se puede meter `piezaId` en `cajaId`? (no en sí misma ni en lo suyo) */
export function cabeEn(ix: Index, piezaId: string, cajaId: string): boolean {
  if (piezaId === cajaId) return false;
  const caja = ix.pieza.get(cajaId);
  if (!caja?.caja) return false;
  return !cajasDe(ix, caja).some((c) => c.id === piezaId);
}

/** Las cajas del inventario, con dónde están, para elegir. */
export function cajas(ix: Index): Pieza[] {
  return ix.inv.piezas.filter((p) => p.caja);
}

/** Unidades en total de una ficha. */
export function totalFicha(ix: Index, fichaId: string): number {
  return (ix.deFicha.get(fichaId) ?? [])
    .filter((p) => p.st !== 'baja')
    .reduce((s, p) => s + p.qty, 0);
}

// ─── Cambios (lo que se escribe) ─────────────────────────────────────────────

/**
 * Poner `value` (o borrar, con `null`) en `tecnica/<path>`. Las entidades
 * del inventario van enteras (`['inventario', 'piezas', id]`).
 */
export interface Change {
  path: string[];
  value: unknown;
}

/** Id corto, válido como clave de Firebase. */
export function newId(now: number, rand: () => number = Math.random): string {
  return `${now.toString(36)}${Math.floor(rand() * 1e8)
    .toString(36)
    .padStart(5, '0')}`;
}

/** Lo que se guarda: sin `id` ni campos vacíos (RTDB no quiere `undefined`). */
function clean(o: object): Raw {
  const out: Raw = {};
  for (const [k, v] of Object.entries(o)) {
    if (k === 'id' || v === undefined || v === '') continue;
    if (Array.isArray(v) && !v.length) continue;
    out[k] = v;
  }
  return out;
}

export function lugarValue(l: Lugar): Raw {
  return clean(l);
}

export function fichaValue(f: Ficha): Raw {
  const { links, ...rest } = f;
  return clean({
    ...rest,
    ...(links.length
      ? {
          links: Object.fromEntries(
            links.map((l) => [l.id, { title: l.title, url: l.url }]),
          ),
        }
      : {}),
  });
}

export function piezaValue(p: Pieza): Raw {
  const v = clean(p);
  if (p.qty === 1) delete v.qty;
  if (p.st === 'bien') delete v.st;
  if (p.dentro) delete v.lugar;
  if (p.visto) v.visto = clean(p.visto);
  return v;
}

const at = (kind: string, id: string) => ['inventario', kind, id];

export const putLugar = (l: Lugar): Change => ({
  path: at('lugares', l.id),
  value: lugarValue(l),
});
export const putFicha = (f: Ficha): Change => ({
  path: at('fichas', f.id),
  value: fichaValue(f),
});
export const putPieza = (p: Pieza): Change => ({
  path: at('piezas', p.id),
  value: piezaValue(p),
});
export const putDueno = (d: Dueno): Change => ({
  path: at('duenos', d.id),
  value: clean(d),
});

/** Una línea del historial de una pieza (I-13). */
export type LogKind =
  | 'alta'
  | 'estado'
  | 'mover'
  | 'revision'
  | 'salida'
  | 'vuelta'
  | 'nota'
  | 'cambio';

export interface LogEntry {
  id: string;
  at: number;
  by?: string;
  k: LogKind;
  txt: string;
}

export function logChange(piezaId: string, e: LogEntry): Change {
  return { path: ['historial', piezaId, e.id], value: clean(e) };
}

export function parseLog(raw: unknown): LogEntry[] {
  const out: LogEntry[] = [];
  for (const [id, v] of entries(raw)) {
    if (!isObj(v)) continue;
    const txt = str(v.txt, 500);
    const t = num(v.at);
    if (!txt || t === undefined) continue;
    out.push({
      id,
      at: t,
      ...opt('by', str(v.by, 4)),
      k: (str(v.k, 20) ?? 'cambio') as LogKind,
      txt,
    });
  }
  return out.sort((a, b) => b.at - a.at);
}

/** Contexto de cada cambio: la hora, las iniciales y cómo hacer ids. */
export interface Ctx {
  now: number;
  by?: string;
  makeId: () => string;
}

function log(ctx: Ctx, piezaId: string, k: LogKind, txt: string): Change {
  return logChange(piezaId, {
    id: ctx.makeId(),
    at: ctx.now,
    ...(ctx.by ? { by: ctx.by } : {}),
    k,
    txt,
  });
}

/** Dónde poner algo: un lugar, una caja o ninguno («Sin sitio»). */
export type Destino = { lugar: string } | { dentro: string } | null;

function place(p: Pieza, d: Destino): Pieza {
  const { lugar: _l, dentro: _d, ...rest } = p;
  if (!d) return { ...rest };
  return 'lugar' in d
    ? { ...rest, lugar: d.lugar }
    : { ...rest, dentro: d.dentro };
}

function destinoLabel(ix: Index, d: Destino): string {
  if (!d) return 'Sin sitio';
  if ('lugar' in d) return lugarLabel(ix, d.lugar);
  const c = ix.pieza.get(d.dentro);
  return c ? `dentro de ${piezaName(ix, c)}` : 'Sin sitio';
}

// ─── Lugares ─────────────────────────────────────────────────────────────────

export function nextOrder(list: { order: number }[]): number {
  return list.reduce((m, x) => Math.max(m, x.order), 0) + 1;
}

/**
 * El color de cinta para una zona nueva: el primero que no lleva ninguna
 * otra zona de arriba (si están todos, se repite el ciclo). Así el código de
 * colores sale solo y se cambia luego si se quiere.
 */
export function colorLibre(ix: Index): ZoneColor {
  const usados = (ix.hijos.get('') ?? []).map((l) => l.color);
  const libre = ZONE_COLORS.find((c) => !usados.includes(c.id));
  return libre?.id ?? ZONE_COLORS[usados.length % ZONE_COLORS.length].id;
}

/**
 * Borrar un lugar: lo de dentro (sus estancias y sus cosas) sube al lugar de
 * arriba. Nada se pierde.
 */
export function removeLugar(ix: Index, id: string, ctx: Ctx): Change[] {
  const l = ix.lugar.get(id);
  if (!l) return [];
  const up = l.parent && ix.lugar.has(l.parent) ? l.parent : undefined;
  const out: Change[] = [{ path: at('lugares', id), value: null }];
  for (const h of ix.hijos.get(id) ?? []) {
    out.push(putLugar({ ...h, parent: up, u: ctx.now }));
  }
  for (const p of ix.enLugar.get(id) ?? []) {
    out.push(putPieza(place({ ...p, u: ctx.now }, up ? { lugar: up } : null)));
  }
  return out;
}

/** ¿Se puede colgar `id` de `parent`? (no de sí mismo ni de lo suyo) */
export function puedeColgar(ix: Index, id: string, parent?: string): boolean {
  if (!parent) return true;
  return !subLugares(ix, id).has(parent);
}

// ─── Alta ────────────────────────────────────────────────────────────────────

export interface AltaInput {
  /** Añadir a esta ficha (la elegida en la lista), sin buscar otra igual. */
  fichaId?: string;
  cat: CatId;
  tipo?: string;
  specs?: Specs;
  marca?: string;
  modelo?: string;
  /** Sin nombre: el automático. */
  name?: string;
  qty: number;
  /** Uno a uno (cada pieza la suya) o en lote. */
  individual: boolean;
  destino: Destino;
  dueno?: string;
  st?: Estado;
  anio?: number;
  note?: string;
  alias?: string;
  /** Códigos leídos: uno por pieza (fuerza «uno a uno»). */
  codes?: string[];
}

const fold = (s?: string) =>
  (s ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

function sameSpecs(a?: Specs, b?: Specs): boolean {
  const ka = Object.keys(a ?? {}).sort();
  const kb = Object.keys(b ?? {}).sort();
  return (
    ka.length === kb.length &&
    ka.every(
      (k, i) =>
        k === kb[i] &&
        (a as Record<string, unknown>)[k] === (b as Record<string, unknown>)[k],
    )
  );
}

/** La ficha que ya hay para lo que se da de alta (mismo qué), si la hay. */
export function fichaIgual(
  ix: Index,
  x: Pick<AltaInput, 'cat' | 'tipo' | 'specs' | 'marca' | 'modelo' | 'name'>,
): Ficha | undefined {
  const name = fold(x.name || autoName(x));
  // Marca y modelo solo separan si los dos lados los tienen.
  const same = (a?: string, b?: string) =>
    !a?.trim() || !b?.trim() || fold(a) === fold(b);
  return ix.inv.fichas.find(
    (f) =>
      f.cat === x.cat &&
      fold(f.name) === name &&
      same(f.tipo, x.tipo) &&
      same(f.marca, x.marca) &&
      same(f.modelo, x.modelo) &&
      sameSpecs(f.specs, x.specs),
  );
}

const sameWhere = (p: Pieza, d: Destino) =>
  !d
    ? !p.lugar && !p.dentro
    : 'lugar' in d
      ? p.lugar === d.lugar && !p.dentro
      : p.dentro === d.dentro;

/**
 * Dar de alta: la ficha (la que ya había si es lo mismo) y sus piezas.
 *
 * - **Lote**: si ya hay un lote igual en el mismo sitio, del mismo dueño y
 *   en el mismo estado, se le suman las unidades; si no, uno nuevo.
 * - **Uno a uno**: una pieza por unidad, numeradas a continuación (#5, #6…),
 *   con su código si se leyó.
 *
 * Devuelve los cambios, la ficha y las piezas tocadas (para deshacer).
 */
export function alta(
  ix: Index,
  input: AltaInput,
  ctx: Ctx,
): { changes: Change[]; fichaId: string; piezaIds: string[]; nueva: boolean } {
  const codes = (input.codes ?? []).map((c) => c.trim()).filter(Boolean);
  const qty = Math.max(1, Math.floor(codes.length || input.qty || 1));
  const individual = input.individual || codes.length > 0;
  const name = input.name?.trim() || autoName(input);
  const existing =
    (input.fichaId ? ix.ficha.get(input.fichaId) : undefined) ??
    fichaIgual(ix, { ...input, name });
  const changes: Change[] = [];
  const fichaId = existing?.id ?? ctx.makeId();
  if (!existing) {
    changes.push(
      putFicha({
        id: fichaId,
        name,
        cat: input.cat,
        ...(input.tipo ? { tipo: input.tipo } : {}),
        ...(input.specs && Object.keys(input.specs).length
          ? { specs: input.specs }
          : {}),
        ...(input.marca?.trim() ? { marca: input.marca.trim() } : {}),
        ...(input.modelo?.trim() ? { modelo: input.modelo.trim() } : {}),
        links: [],
        u: ctx.now,
      }),
    );
  }
  const st = input.st ?? 'bien';
  const caja = isCajaTipo(input.cat, input.tipo);
  const base = {
    f: fichaId,
    ...(caja ? { caja: true } : {}),
    ...(input.dueno ? { dueno: input.dueno } : {}),
    st,
    ...(input.anio ? { anio: input.anio } : {}),
    ...(input.note?.trim() ? { note: input.note.trim() } : {}),
    u: ctx.now,
  };
  const where = destinoLabel(ix, input.destino);
  const piezaIds: string[] = [];

  if (!individual) {
    const lote = (ix.deFicha.get(fichaId) ?? []).find(
      (p) =>
        !p.code &&
        !p.alias &&
        sameWhere(p, input.destino) &&
        (p.dueno ?? '') === (input.dueno ?? '') &&
        p.st === st,
    );
    if (lote) {
      changes.push(putPieza({ ...lote, qty: lote.qty + qty, u: ctx.now }));
      changes.push(log(ctx, lote.id, 'alta', `+${qty} (${where})`));
      piezaIds.push(lote.id);
    } else {
      const id = ctx.makeId();
      changes.push(putPieza(place({ id, ...base, qty }, input.destino)));
      changes.push(log(ctx, id, 'alta', `Alta: ${qty} en ${where}`));
      piezaIds.push(id);
    }
    return { changes, fichaId, piezaIds, nueva: !existing };
  }

  let n = (ix.deFicha.get(fichaId) ?? []).reduce(
    (m, p) => Math.max(m, p.n ?? 0),
    0,
  );
  for (let i = 0; i < qty; i++) {
    const id = ctx.makeId();
    n += 1;
    changes.push(
      putPieza(
        place(
          {
            id,
            ...base,
            qty: 1,
            n,
            ...(codes[i] ? { code: codes[i] } : {}),
            ...(qty === 1 && input.alias?.trim()
              ? { alias: input.alias.trim() }
              : {}),
          },
          input.destino,
        ),
      ),
    );
    changes.push(log(ctx, id, 'alta', `Alta en ${where}`));
    piezaIds.push(id);
  }
  return { changes, fichaId, piezaIds, nueva: !existing };
}

/** Deshacer un alta recién hecha (lo que devolvió `alta`). */
export function deshacerAlta(
  before: Index,
  done: { fichaId: string; piezaIds: string[]; nueva: boolean },
  ctx: Ctx,
): Change[] {
  const out: Change[] = [];
  for (const id of done.piezaIds) {
    const prev = before.pieza.get(id);
    out.push(
      prev
        ? putPieza({ ...prev, u: ctx.now })
        : { path: at('piezas', id), value: null },
    );
  }
  if (done.nueva) out.push({ path: at('fichas', done.fichaId), value: null });
  return out;
}

/** ¿Se da de alta de uno en uno por defecto? (cables no, micros sí) */
export const individualPorDefecto = (cat: string, tipo?: string) =>
  !defaultLote(cat, tipo);

// ─── Cambios sobre piezas ────────────────────────────────────────────────────

/** Mover piezas a un lugar o a una caja (lo de dentro va con su caja). */
export function mover(
  ix: Index,
  ids: string[],
  d: Destino,
  ctx: Ctx,
): Change[] {
  const out: Change[] = [];
  const where = destinoLabel(ix, d);
  for (const id of ids) {
    const p = ix.pieza.get(id);
    if (!p) continue;
    if (d && 'dentro' in d && !cabeEn(ix, id, d.dentro)) continue;
    if (sameWhere(p, d)) continue;
    out.push(putPieza(place({ ...p, u: ctx.now }, d)));
    out.push(log(ctx, id, 'mover', `A ${where}`));
  }
  return out;
}

export function setEstado(
  ix: Index,
  ids: string[],
  st: Estado,
  ctx: Ctx,
  note?: string,
): Change[] {
  const out: Change[] = [];
  for (const id of ids) {
    const p = ix.pieza.get(id);
    if (!p || p.st === st) continue;
    out.push(putPieza({ ...p, st, u: ctx.now }));
    out.push(
      log(ctx, id, 'estado', `${estadoLabel(st)}${note ? `: ${note}` : ''}`),
    );
  }
  return out;
}

export function setDueno(
  ix: Index,
  ids: string[],
  dueno: string | undefined,
  ctx: Ctx,
): Change[] {
  const out: Change[] = [];
  const name = dueno ? (ix.dueno.get(dueno)?.name ?? '¿?') : 'la organización';
  for (const id of ids) {
    const p = ix.pieza.get(id);
    if (!p || (p.dueno ?? '') === (dueno ?? '')) continue;
    const { dueno: _d, ...rest } = p;
    out.push(putPieza({ ...rest, ...(dueno ? { dueno } : {}), u: ctx.now }));
    out.push(log(ctx, id, 'cambio', `Dueño: ${name}`));
  }
  return out;
}

/** Cambiar una pieza (lo que se edite en su hoja). */
export function editPieza(
  ix: Index,
  next: Pieza,
  ctx: Ctx,
  why = 'Editada',
): Change[] {
  const prev = ix.pieza.get(next.id);
  const out = [putPieza({ ...next, u: ctx.now })];
  if (prev && prev.st !== next.st) {
    out.push(log(ctx, next.id, 'estado', estadoLabel(next.st)));
  } else {
    out.push(log(ctx, next.id, 'cambio', why));
  }
  return out;
}

export function editFicha(f: Ficha, ctx: Ctx): Change[] {
  return [putFicha({ ...f, u: ctx.now })];
}

/**
 * Borrar piezas. Lo que llevaran dentro se queda donde estaba la caja. Una
 * ficha que se queda sin piezas se borra también.
 */
export function borrarPiezas(ix: Index, ids: string[], ctx: Ctx): Change[] {
  const gone = new Set(ids);
  const out: Change[] = [];
  for (const id of ids) {
    const p = ix.pieza.get(id);
    if (!p) continue;
    out.push({ path: at('piezas', id), value: null });
    const d: Destino = p.dentro
      ? { dentro: p.dentro }
      : p.lugar
        ? { lugar: p.lugar }
        : null;
    for (const c of ix.dentroDe.get(id) ?? []) {
      if (gone.has(c.id)) continue;
      out.push(putPieza(place({ ...c, u: ctx.now }, d)));
    }
  }
  const fichas = new Set(ids.map((id) => ix.pieza.get(id)?.f).filter(Boolean));
  for (const f of fichas) {
    const left = (ix.deFicha.get(f as string) ?? []).filter(
      (p) => !gone.has(p.id),
    );
    if (!left.length)
      out.push({ path: at('fichas', f as string), value: null });
  }
  return out;
}

/** Borrar una ficha con todas sus piezas. */
export function borrarFicha(ix: Index, fichaId: string, ctx: Ctx): Change[] {
  const ids = (ix.deFicha.get(fichaId) ?? []).map((p) => p.id);
  const out = borrarPiezas(ix, ids, ctx);
  if (!out.some((c) => c.path[1] === 'fichas'))
    out.push({ path: at('fichas', fichaId), value: null });
  return out;
}

/**
 * Separar `n` unidades de un lote en piezas sueltas (para etiquetarlas o
 * moverlas una a una). Con `codes`, cada una lleva el suyo.
 */
export function separar(
  ix: Index,
  loteId: string,
  n: number,
  ctx: Ctx,
  codes: string[] = [],
): { changes: Change[]; ids: string[] } {
  const lote = ix.pieza.get(loteId);
  if (!lote) return { changes: [], ids: [] };
  const take = Math.min(lote.qty, Math.max(1, Math.floor(n)));
  const out: Change[] = [];
  const ids: string[] = [];
  let num = (ix.deFicha.get(lote.f) ?? []).reduce(
    (m, p) => Math.max(m, p.n ?? 0),
    0,
  );
  const rest = lote.qty - take;
  // El lote se queda con lo que sobra; si no sobra nada, la primera pieza
  // es el propio lote (mantiene su historial).
  if (rest > 0) out.push(putPieza({ ...lote, qty: rest, u: ctx.now }));
  for (let i = 0; i < take; i++) {
    const reuse = rest === 0 && i === 0;
    const id = reuse ? lote.id : ctx.makeId();
    num += reuse && lote.n ? 0 : 1;
    const { code: _c, ...base } = lote;
    out.push(
      putPieza({
        ...base,
        id,
        qty: 1,
        n: reuse && lote.n ? lote.n : num,
        ...(codes[i] ? { code: codes[i].trim() } : {}),
        u: ctx.now,
      }),
    );
    out.push(
      log(ctx, id, 'cambio', reuse ? 'Lote separado' : 'Separada del lote'),
    );
    ids.push(id);
  }
  return { changes: out, ids };
}

/** Juntar piezas iguales sin código en un solo lote (lo contrario). */
export function juntar(ix: Index, ids: string[], ctx: Ctx): Change[] {
  const ps = ids
    .map((id) => ix.pieza.get(id))
    .filter((p): p is Pieza => !!p && !p.caja);
  if (ps.length < 2) return [];
  const [first, ...rest] = ps;
  if (rest.some((p) => p.f !== first.f)) return [];
  const qty = ps.reduce((s, p) => s + p.qty, 0);
  const { code: _c, alias: _a, n: _n, ...base } = first;
  return [
    putPieza({ ...base, qty, u: ctx.now }),
    ...rest.map((p) => ({ path: at('piezas', p.id), value: null })),
    log(ctx, first.id, 'cambio', `Juntadas en un lote de ${qty}`),
  ];
}

/** Duplicar una pieza N veces (mismo sitio, numeradas). */
export function duplicar(
  ix: Index,
  id: string,
  times: number,
  ctx: Ctx,
): { changes: Change[]; ids: string[] } {
  const p = ix.pieza.get(id);
  if (!p) return { changes: [], ids: [] };
  let n = (ix.deFicha.get(p.f) ?? []).reduce(
    (m, x) => Math.max(m, x.n ?? 0),
    0,
  );
  const out: Change[] = [];
  const ids: string[] = [];
  // La original también se numera si no lo estaba.
  if (!p.n && p.qty === 1) {
    n += 1;
    out.push(putPieza({ ...p, n, u: ctx.now }));
  }
  for (let i = 0; i < Math.max(1, Math.floor(times)); i++) {
    const nid = ctx.makeId();
    n += 1;
    const { code: _c, alias: _a, visto: _v, ...base } = p;
    out.push(
      putPieza({ ...base, id: nid, ...(p.qty === 1 ? { n } : {}), u: ctx.now }),
    );
    out.push(log(ctx, nid, 'alta', 'Duplicada'));
    ids.push(nid);
  }
  return { changes: out, ids };
}

/** Poner (o quitar) el código de una pieza. Devuelve el conflicto si lo hay. */
export function setCode(
  ix: Index,
  id: string,
  code: string | null,
  ctx: Ctx,
): { changes: Change[]; taken?: Pieza } {
  const p = ix.pieza.get(id);
  if (!p) return { changes: [] };
  const clean = code?.trim();
  if (clean) {
    const other = ix.code.get(normCode(clean));
    if (other && other.id !== id) return { changes: [], taken: other };
  }
  const { code: _c, ...rest } = p;
  return {
    changes: [
      putPieza({ ...rest, ...(clean ? { code: clean } : {}), u: ctx.now }),
      log(ctx, id, 'cambio', clean ? `Código ${clean}` : 'Sin código'),
    ],
  };
}
