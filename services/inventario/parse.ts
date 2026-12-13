/**
 * Leer `tecnica/inventario` sin fiarse de lo que llegue (otro móvil, una
 * versión vieja, un dato a mano en la consola): lo que no encaja se ignora.
 * Separado de `model.ts` para que no crezca sin fin.
 */
import { isCatId, parseSpecs, tipoOf } from './taxonomy';
import {
  ESTADO_IDS,
  ZONE_IDS,
  type Dueno,
  type Estado,
  type Ficha,
  type Inventario,
  type Link,
  type LogEntry,
  type LogKind,
  type Lugar,
  type Marca,
  type Pieza,
  type Revision,
  type Salida,
  type Visto,
  type ZoneColor,
} from './model';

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
    ...(v.limpio === true ? { limpio: true as const } : {}),
    ...(v.cintas === true ? { cintas: true as const } : {}),
    ...(v.probado === true ? { probado: true as const } : {}),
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

function parseMarca(v: unknown): Marca | null {
  if (!isObj(v)) return null;
  const s = v.s;
  if (s !== 'ok' && s !== 'falta' && s !== 'otro' && s !== 'aqui') return null;
  return {
    s,
    ...opt('lugar', str(v.lugar, 40)),
    ...opt('dentro', str(v.dentro, 40)),
    ...(v.limpio === true ? { limpio: true as const } : {}),
    ...(v.cintas === true ? { cintas: true as const } : {}),
    ...(v.probado === true ? { probado: true as const } : {}),
    ...opt('by', str(v.by, 4)),
    at: num(v.at) ?? 0,
  };
}

export function parseRevision(id: string, raw: unknown): Revision | null {
  if (!isObj(raw)) return null;
  const lugar = str(raw.lugar, 40);
  const dentro = str(raw.dentro, 40);
  if (!lugar && !dentro) return null;
  const m: Record<string, Marca> = {};
  for (const [pid, v] of entries(raw.m)) {
    const x = parseMarca(v);
    if (x) m[pid] = x;
  }
  const fin = num(raw.fin);
  return {
    id,
    ...(dentro ? { dentro } : lugar ? { lugar } : {}),
    at: num(raw.at) ?? 0,
    ...opt('by', str(raw.by, 4)),
    ...(fin !== undefined ? { fin } : {}),
    m,
    u: num(raw.u) ?? 0,
  };
}

export function parseSalida(raw: unknown): Salida | null {
  if (!isObj(raw)) return null;
  const piezas: Record<string, number> = {};
  for (const [pid, q] of entries(raw.piezas)) {
    const n = num(q);
    if (n && n > 0) piezas[pid] = Math.floor(n);
  }
  if (!Object.keys(piezas).length) return null;
  const lugar = str(raw.lugar, 40);
  return {
    t: str(raw.t, 120) ?? 'Montaje',
    k: raw.k === 'fija' ? 'fija' : 'evento',
    ...(lugar ? { lugar } : {}),
    piezas,
    u: num(raw.u) ?? 0,
  };
}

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
    const sal = parseSalida(v);
    if (sal) salidas[uso] = sal;
  }

  return {
    lugares: list(r.lugares, parseLugar).sort(byOrder),
    fichas: fichas.sort((a, b) => a.name.localeCompare(b.name, 'es')),
    piezas,
    duenos: list(r.duenos, parseDueno).sort((a, b) =>
      a.name.localeCompare(b.name, 'es'),
    ),
    salidas,
    revisiones: list(r.revisiones, parseRevision).sort((a, b) => b.at - a.at),
  };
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
