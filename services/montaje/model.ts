/**
 * Material y montaje: el área del equipo técnico
 * (`docs/planes/fork-cantoral/10-material-y-montaje.md`).
 *
 * Cada montaje («bolo») lleva su **material** (qué se lleva, cuántas unidades
 * y dónde está), sus **equipos** (personas, funciones y tareas de montaje y
 * de desmontaje), su **documentación** (enlaces) y sus **notas**. Se marca
 * a la ida (coger) y a la vuelta (recoger).
 *
 * En Firebase (regla en `mcmapp`, `mcm-app/database.rules.json`):
 *
 *   montajes/lista/<id>  = { title, date?, place?, archived?, createdAt,
 *                            updatedAt, pct? }            ← el índice, ligero
 *   montajes/datos/<id>  = { v: 1, phase, items, marks: { ida, vuelta },
 *                            teams, tasks, taskMarks, docs, notes }
 *
 * Cada check es un cambio pequeño en SU ruta (`marks/ida/<item>`), con su
 * hora: si dos móviles chocan, gana el último (`services/montaje/store.ts`).
 *
 * Lógica PURA: `__tests__/montajeModel.test.ts`.
 */

// ─── Tipos ───────────────────────────────────────────────────────────────────

/** La fase del montaje: la del equipo y la del material. */
export type WorkPhase = 'montaje' | 'desmontaje';

/** El viaje del material: ida (coger) y vuelta (recoger). */
export type Trip = 'ida' | 'vuelta';

export const tripOf = (p: WorkPhase): Trip =>
  p === 'montaje' ? 'ida' : 'vuelta';

/** Cogido · no se lleva (a posta) · no lo encuentro. Sin marca = pendiente. */
export type ItemState = 'ok' | 'skip' | 'lost';
export type RowState = ItemState | 'pending';

export const CATEGORIES = [
  { id: 'audio', label: 'Audio' },
  { id: 'luces', label: 'Luces' },
  { id: 'cables', label: 'Cables' },
  { id: 'video', label: 'Vídeo' },
  { id: 'escenario', label: 'Escenario' },
  { id: 'instrumentos', label: 'Instrumentos' },
  { id: 'otros', label: 'Otros' },
] as const;

export type CategoryId = (typeof CATEGORIES)[number]['id'];

export const categoryLabel = (id: CategoryId): string =>
  CATEGORIES.find((c) => c.id === id)?.label ?? 'Otros';

export interface MaterialItem {
  id: string;
  name: string;
  units: number;
  /** Dónde está (el grupo): «Iglesia», «Almacén»… */
  site: string;
  cat: CategoryId;
  note?: string;
  /** Añadido sobre la marcha («también he cogido…»). */
  extra?: boolean;
  order: number;
}

export interface ItemMark {
  /**
   * `pending`: sin marcar pero con nota («está en la furgo»). Solo existe con
   * `note`: sin nota, una cosa pendiente no tiene marca.
   */
  s: RowState;
  /** Unidades que se cogieron, si no fueron todas («3 de 4»). */
  n?: number;
  note?: string;
  /** Iniciales de quien lo marcó. */
  by?: string;
  at: number;
}

export interface Team {
  id: string;
  name: string;
  /** Lo que hace el equipo: se hereda al duplicar. */
  functions?: string;
  /** Se cambian cada vez. */
  people: string[];
  order: number;
}

export interface Task {
  id: string;
  team: string;
  phase: WorkPhase;
  text: string;
  /** Otro equipo con el que va («con FOH»). */
  with?: string;
  note?: string;
  order: number;
}

/** Hecha: quién y cuándo. Sin marca = por hacer. */
export interface TaskMark {
  by?: string;
  at: number;
}

export interface DocLink {
  id: string;
  title: string;
  url: string;
  order: number;
}

export interface Note {
  id: string;
  text: string;
  by?: string;
  at: number;
}

export interface MontajeMeta {
  id: string;
  title: string;
  /** `YYYY-MM-DD`. */
  date?: string;
  place?: string;
  archived: boolean;
  createdAt: number;
  updatedAt: number;
  /** Lo que lleva hecho (0…1), para pintar la lista sin abrir cada uno. */
  pct?: { mat?: number; tasks?: number };
}

export interface Montaje {
  id: string;
  phase: WorkPhase;
  items: MaterialItem[];
  marks: Record<Trip, Record<string, ItemMark>>;
  teams: Team[];
  tasks: Task[];
  taskMarks: Record<string, TaskMark>;
  docs: DocLink[];
  /** La más reciente primero. */
  notes: Note[];
}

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

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Lo que RTDB devuelve como objeto o como array, en entradas `[clave, valor]`. */
function entries(v: unknown): [string, unknown][] {
  if (Array.isArray(v)) return v.map((x, i) => [String(i), x]);
  return isObj(v) ? Object.entries(v) : [];
}

const CATEGORY_IDS = new Set<string>(CATEGORIES.map((c) => c.id));

function parseCat(v: unknown): CategoryId {
  return typeof v === 'string' && CATEGORY_IDS.has(v)
    ? (v as CategoryId)
    : 'otros';
}

function parseMark(v: unknown): ItemMark | null {
  if (!isObj(v)) return null;
  const s =
    v.s === 'ok' || v.s === 'skip' || v.s === 'lost' || v.s === 'pending'
      ? v.s
      : null;
  if (!s) return null;
  // Una «marca» pendiente solo tiene sentido como soporte de una nota.
  if (s === 'pending' && !str(v.note)) return null;
  const n = num(v.n);
  return {
    s,
    ...(s === 'ok' && n !== undefined && n >= 0 ? { n: Math.floor(n) } : {}),
    ...(str(v.note) ? { note: str(v.note) } : {}),
    ...(str(v.by, 4) ? { by: str(v.by, 4) } : {}),
    at: num(v.at) ?? 0,
  };
}

function parseMarks(v: unknown): Record<string, ItemMark> {
  const out: Record<string, ItemMark> = {};
  for (const [k, raw] of entries(v)) {
    const m = parseMark(raw);
    if (m) out[k] = m;
  }
  return out;
}

const byOrder = <T extends { order: number }>(a: T, b: T) => a.order - b.order;

export function parseMontaje(id: string, raw: unknown): Montaje {
  const r = isObj(raw) ? raw : {};
  const items: MaterialItem[] = [];
  for (const [key, v] of entries(r.items)) {
    if (!isObj(v)) continue;
    const name = str(v.name, 120);
    if (!name) continue;
    const units = num(v.units);
    items.push({
      id: key,
      name,
      units: units && units >= 1 ? Math.floor(units) : 1,
      site: str(v.site, 60) ?? 'Sin sitio',
      cat: parseCat(v.cat),
      ...(str(v.note) ? { note: str(v.note) } : {}),
      ...(v.extra === true ? { extra: true } : {}),
      order: num(v.order) ?? 0,
    });
  }
  const marksRaw = isObj(r.marks) ? r.marks : {};

  const teams: Team[] = [];
  for (const [key, v] of entries(r.teams)) {
    if (!isObj(v)) continue;
    const name = str(v.name, 60);
    if (!name) continue;
    teams.push({
      id: key,
      name,
      ...(str(v.functions, 2000) ? { functions: str(v.functions, 2000) } : {}),
      people: entries(v.people)
        .map(([, p]) => str(p, 60))
        .filter((p): p is string => !!p),
      order: num(v.order) ?? 0,
    });
  }
  const teamIds = new Set(teams.map((t) => t.id));

  const tasks: Task[] = [];
  for (const [key, v] of entries(r.tasks)) {
    if (!isObj(v)) continue;
    const text = str(v.text, 300);
    const team = str(v.team, 60);
    if (!text || !team || !teamIds.has(team)) continue;
    const withTeam = str(v.with, 60);
    tasks.push({
      id: key,
      team,
      phase: v.phase === 'desmontaje' ? 'desmontaje' : 'montaje',
      text,
      ...(withTeam && teamIds.has(withTeam) && withTeam !== team
        ? { with: withTeam }
        : {}),
      ...(str(v.note) ? { note: str(v.note) } : {}),
      order: num(v.order) ?? 0,
    });
  }

  const taskMarks: Record<string, TaskMark> = {};
  for (const [key, v] of entries(r.taskMarks)) {
    if (!isObj(v)) continue;
    taskMarks[key] = {
      ...(str(v.by, 4) ? { by: str(v.by, 4) } : {}),
      at: num(v.at) ?? 0,
    };
  }

  const docs: DocLink[] = [];
  for (const [key, v] of entries(r.docs)) {
    if (!isObj(v)) continue;
    const url = str(v.url, 2000);
    if (!url) continue;
    docs.push({
      id: key,
      title: str(v.title, 120) ?? url,
      url,
      order: num(v.order) ?? 0,
    });
  }

  const notes: Note[] = [];
  for (const [key, v] of entries(r.notes)) {
    if (!isObj(v)) continue;
    const text = str(v.text, 2000);
    if (!text) continue;
    notes.push({
      id: key,
      text,
      ...(str(v.by, 4) ? { by: str(v.by, 4) } : {}),
      at: num(v.at) ?? 0,
    });
  }

  return {
    id,
    phase: r.phase === 'desmontaje' ? 'desmontaje' : 'montaje',
    items: items.sort(byOrder),
    marks: {
      ida: parseMarks(marksRaw.ida),
      vuelta: parseMarks(marksRaw.vuelta),
    },
    teams: teams.sort(byOrder),
    tasks: tasks.sort(byOrder),
    taskMarks,
    docs: docs.sort(byOrder),
    notes: notes.sort((a, b) => b.at - a.at),
  };
}

export function parseMeta(id: string, raw: unknown): MontajeMeta | null {
  if (!isObj(raw)) return null;
  const title = str(raw.title, 120);
  if (!title) return null;
  const date = str(raw.date);
  const pct = isObj(raw.pct) ? raw.pct : null;
  const frac = (v: unknown) => {
    const n = num(v);
    return n === undefined ? undefined : Math.min(1, Math.max(0, n));
  };
  return {
    id,
    title,
    ...(date && DATE_RE.test(date) ? { date } : {}),
    ...(str(raw.place, 120) ? { place: str(raw.place, 120) } : {}),
    archived: raw.archived === true,
    createdAt: num(raw.createdAt) ?? 0,
    updatedAt: num(raw.updatedAt) ?? 0,
    ...(pct ? { pct: { mat: frac(pct.mat), tasks: frac(pct.tasks) } } : {}),
  };
}

/**
 * El índice: los vigentes por fecha (sin fecha, al final; luego los últimos
 * tocados) y los archivados aparte, del más reciente al más antiguo.
 */
export function parseIndex(raw: unknown): {
  active: MontajeMeta[];
  archived: MontajeMeta[];
} {
  const all = entries(raw)
    .map(([id, v]) => parseMeta(id, v))
    .filter((m): m is MontajeMeta => !!m);
  const active = all
    .filter((m) => !m.archived)
    .sort(
      (a, b) =>
        (a.date ?? '9999').localeCompare(b.date ?? '9999') ||
        b.updatedAt - a.updatedAt,
    );
  const archived = all
    .filter((m) => m.archived)
    .sort(
      (a, b) =>
        (b.date ?? '').localeCompare(a.date ?? '') || b.updatedAt - a.updatedAt,
    );
  return { active, archived };
}

// ─── Cambios (lo que se escribe) ─────────────────────────────────────────────

/** Dónde cae un cambio: el índice o los datos de un montaje. */
export type Scope = 'lista' | 'datos';

/** Poner `value` (o borrar, con `null`) en `montajes/<scope>/<id>/<path>`. */
export interface Change {
  scope: Scope;
  id: string;
  path: string[];
  value: unknown;
}

/** Id corto, válido como clave de Firebase. */
export function newId(now: number, rand: () => number = Math.random): string {
  return `${now.toString(36)}${Math.floor(rand() * 1e8)
    .toString(36)
    .padStart(5, '0')}`;
}

/** Lo que haya en `path` dentro de `raw`. */
export function getIn(raw: unknown, path: string[]): unknown {
  let cur: unknown = raw;
  for (const k of path) {
    if (!isObj(cur) && !Array.isArray(cur)) return undefined;
    cur = (cur as Raw)[k];
  }
  return cur;
}

/**
 * `raw` con `value` en `path`, sin tocar el original (`null` borra; las
 * ramas que se quedan vacías desaparecen, como en RTDB).
 */
export function setIn(raw: unknown, path: string[], value: unknown): unknown {
  if (path.length === 0) return value === null ? undefined : value;
  const [k, ...rest] = path;
  const base: Raw = isObj(raw)
    ? { ...raw }
    : Array.isArray(raw)
      ? { ...raw }
      : {};
  const next = setIn(base[k], rest, value);
  if (next === undefined || (isObj(next) && Object.keys(next).length === 0)) {
    delete base[k];
  } else {
    base[k] = next;
  }
  return base;
}

const clean = <T extends Raw>(o: T): T =>
  Object.fromEntries(
    Object.entries(o).filter(([, v]) => v !== undefined && v !== ''),
  ) as T;

const datos = (id: string, path: string[], value: unknown): Change => ({
  scope: 'datos',
  id,
  path,
  value,
});

/**
 * La marca que queda al marcar una cosa como `s` (`null`: pendiente). La
 * nota se conserva salvo que llegue una nueva (`''` la borra): marcar con el
 * check de la fila o «Dejarlo pendiente» no se la come. Pendiente y con nota,
 * queda una marca `pending` solo para guardarla; sin nota, no hay marca.
 */
export function nextMark(
  prev: ItemMark | undefined,
  s: ItemState | null,
  extra: { n?: number; note?: string },
  stamp: { by?: string; at: number },
): ItemMark | null {
  const note =
    extra.note !== undefined ? extra.note.trim() || undefined : prev?.note;
  if (!s) return note ? { s: 'pending', ...stamp, note } : null;
  return {
    s,
    ...stamp,
    ...(s === 'ok' && extra.n !== undefined ? { n: extra.n } : {}),
    ...(note ? { note } : {}),
  };
}

export function setMark(
  id: string,
  trip: Trip,
  itemId: string,
  mark: ItemMark | null,
): Change {
  return datos(id, ['marks', trip, itemId], mark ? clean({ ...mark }) : null);
}

export function itemValue(it: MaterialItem): Raw {
  return clean({
    name: it.name,
    units: it.units,
    site: it.site,
    cat: it.cat,
    note: it.note,
    extra: it.extra ? true : undefined,
    order: it.order,
  });
}

export function putItem(id: string, it: MaterialItem): Change {
  return datos(id, ['items', it.id], itemValue(it));
}

/**
 * Cambiar el nombre de un sitio: el sitio es el campo `site` de cada cosa,
 * así que se reescribe en todas las suyas. A un nombre que ya existe = juntar
 * los dos sitios. Sin cambios si el nombre nuevo está vacío o es el mismo.
 */
export function renameSite(
  id: string,
  m: Montaje,
  from: string,
  to: string,
): Change[] {
  const name = to.trim().slice(0, 60);
  if (!name || name === from) return [];
  return m.items
    .filter((it) => it.site === from)
    .map((it) => putItem(id, { ...it, site: name }));
}

export function removeItem(id: string, itemId: string): Change[] {
  return [
    datos(id, ['items', itemId], null),
    datos(id, ['marks', 'ida', itemId], null),
    datos(id, ['marks', 'vuelta', itemId], null),
  ];
}

export function setPhase(id: string, phase: WorkPhase): Change {
  return datos(id, ['phase'], phase);
}

export function putTeam(id: string, team: Team): Change {
  return datos(
    id,
    ['teams', team.id],
    clean({
      name: team.name,
      functions: team.functions,
      people: team.people.length ? team.people : undefined,
      order: team.order,
    }),
  );
}

export function removeTeam(id: string, m: Montaje, teamId: string): Change[] {
  return [
    datos(id, ['teams', teamId], null),
    ...m.tasks
      .filter((t) => t.team === teamId)
      .flatMap((t) => removeTask(id, t.id)),
  ];
}

export function putTask(id: string, task: Task): Change {
  return datos(
    id,
    ['tasks', task.id],
    clean({
      team: task.team,
      phase: task.phase,
      text: task.text,
      with: task.with,
      note: task.note,
      order: task.order,
    }),
  );
}

export function removeTask(id: string, taskId: string): Change[] {
  return [
    datos(id, ['tasks', taskId], null),
    datos(id, ['taskMarks', taskId], null),
  ];
}

export function setTaskDone(
  id: string,
  taskId: string,
  mark: TaskMark | null,
): Change {
  return datos(id, ['taskMarks', taskId], mark ? clean({ ...mark }) : null);
}

export function putDoc(id: string, doc: DocLink): Change {
  return datos(
    id,
    ['docs', doc.id],
    clean({ title: doc.title, url: doc.url, order: doc.order }),
  );
}

export function removeDoc(id: string, docId: string): Change {
  return datos(id, ['docs', docId], null);
}

export function putNote(id: string, note: Note): Change {
  return datos(
    id,
    ['notes', note.id],
    clean({ text: note.text, by: note.by, at: note.at }),
  );
}

export function removeNote(id: string, noteId: string): Change {
  return datos(id, ['notes', noteId], null);
}

export function metaValue(meta: Omit<MontajeMeta, 'id'>): Raw {
  return clean({
    title: meta.title,
    date: meta.date,
    place: meta.place,
    archived: meta.archived ? true : undefined,
    createdAt: meta.createdAt,
    updatedAt: meta.updatedAt,
    pct: meta.pct ? clean({ ...meta.pct }) : undefined,
  });
}

/** Cambiar título, fecha, sitio o archivado (`null` borra el campo). */
export function patchMeta(
  id: string,
  patch: Partial<Record<'title' | 'date' | 'place', string | null>> & {
    archived?: boolean;
  },
): Change[] {
  return Object.entries(patch).map(([k, v]) => ({
    scope: 'lista',
    id,
    path: [k],
    value: k === 'archived' ? (v ? true : null) : (v ?? null),
  }));
}

/** Un montaje nuevo (vacío o duplicado de otro: `doc`). */
export function createMontaje(
  meta: MontajeMeta,
  doc: Raw = { v: 1, phase: 'montaje' },
): Change[] {
  const { id, ...rest } = meta;
  return [
    { scope: 'lista', id, path: [], value: metaValue(rest) },
    { scope: 'datos', id, path: [], value: doc },
  ];
}

export function deleteMontaje(id: string): Change[] {
  return [
    { scope: 'lista', id, path: [], value: null },
    { scope: 'datos', id, path: [], value: null },
  ];
}

/**
 * Los datos de un montaje para empezar otro desde él («Villancicos 2027»):
 * el material (lo añadido sobre la marcha pasa a ser de la lista), los
 * equipos con sus funciones (las personas se cambian cada vez), las tareas,
 * los enlaces y las notas. Sin marcas, y en montaje.
 */
export function duplicateDoc(m: Montaje): Raw {
  const items: Raw = {};
  m.items.forEach((it) => {
    items[it.id] = itemValue({ ...it, extra: false });
  });
  const teams: Raw = {};
  m.teams.forEach((t) => {
    teams[t.id] = clean({
      name: t.name,
      functions: t.functions,
      order: t.order,
    });
  });
  const tasks: Raw = {};
  m.tasks.forEach((t) => {
    tasks[t.id] = putTask('', t).value;
  });
  const docs: Raw = {};
  m.docs.forEach((d) => {
    docs[d.id] = putDoc('', d).value;
  });
  const notes: Raw = {};
  m.notes.forEach((n) => {
    notes[n.id] = putNote('', n).value;
  });
  return clean({
    v: 1,
    phase: 'montaje',
    items: Object.keys(items).length ? items : undefined,
    teams: Object.keys(teams).length ? teams : undefined,
    tasks: Object.keys(tasks).length ? tasks : undefined,
    docs: Object.keys(docs).length ? docs : undefined,
    notes: Object.keys(notes).length ? notes : undefined,
  });
}

/** El orden para lo siguiente que se añade al final. */
export function nextOrder(list: { order: number }[]): number {
  return list.reduce((max, x) => Math.max(max, x.order), 0) + 1;
}

// ─── Material: qué hay que coger y cómo va ───────────────────────────────────

/**
 * Lo que entra en cada viaje: a la ida, todo; a la vuelta, lo que se llevó
 * (fuera lo que no se llevó a posta y lo que no apareció).
 */
export function tripItems(m: Montaje, trip: Trip): MaterialItem[] {
  if (trip === 'ida') return m.items;
  return m.items.filter((it) => {
    const s = m.marks.ida[it.id]?.s;
    return s !== 'skip' && s !== 'lost';
  });
}

/** Cuántas unidades tocan en ese viaje: a la vuelta, las que se cogieron. */
export function expectedUnits(
  m: Montaje,
  trip: Trip,
  it: MaterialItem,
): number {
  if (trip === 'vuelta') {
    const ida = m.marks.ida[it.id];
    if (ida?.s === 'ok' && ida.n !== undefined) return ida.n;
  }
  return it.units;
}

export function rowState(m: Montaje, trip: Trip, itemId: string): RowState {
  return m.marks[trip][itemId]?.s ?? 'pending';
}

export interface TripStats {
  total: number;
  ok: number;
  skip: number;
  lost: number;
  pending: number;
  /** Cogidas, pero no todas sus unidades. */
  partial: number;
  /** Hecho (0…1): lo cogido sobre lo que hay que llevar. */
  pct: number;
}

export function statsOf(m: Montaje, trip: Trip, items = tripItems(m, trip)) {
  const s: TripStats = {
    total: items.length,
    ok: 0,
    skip: 0,
    lost: 0,
    pending: 0,
    partial: 0,
    pct: 0,
  };
  for (const it of items) {
    const mark = m.marks[trip][it.id];
    s[mark?.s ?? 'pending'] += 1;
    if (mark?.s === 'ok' && mark.n !== undefined) {
      if (mark.n < expectedUnits(m, trip, it)) s.partial += 1;
    }
  }
  const todo = s.total - s.skip;
  s.pct = todo > 0 ? s.ok / todo : s.total > 0 ? 1 : 0;
  return s;
}

/** «Faltan 14 · 2 no encontrados · 1 no se lleva»; si no falta nada, «Todo cogido». */
export function summaryLine(s: TripStats, trip: Trip): string {
  if (s.total === 0) return 'Aún no hay material';
  const parts: string[] = [];
  if (s.pending) parts.push(`Falta${s.pending === 1 ? '' : 'n'} ${s.pending}`);
  if (s.lost) {
    parts.push(
      `${s.lost} ${trip === 'ida' ? 'no encontrado' : 'sin volver'}${s.lost === 1 ? '' : 's'}`,
    );
  }
  if (s.skip) {
    parts.push(
      `${s.skip} no se ${trip === 'ida' ? 'lleva' : 'recoge'}${s.skip === 1 ? '' : 'n'}`,
    );
  }
  if (!s.pending && !s.lost) {
    parts.unshift(trip === 'ida' ? 'Todo cogido' : 'Todo recogido');
  }
  return parts.join(' · ');
}

export interface MaterialRow {
  item: MaterialItem;
  state: RowState;
  mark?: ItemMark;
  expected: number;
}

export interface SiteGroup {
  site: string;
  rows: MaterialRow[];
  stats: TripStats;
}

/** Lo que no aparece, arriba; luego lo pendiente; lo hecho, al final. */
const STATE_RANK: Record<RowState, number> = {
  lost: 0,
  pending: 1,
  ok: 2,
  skip: 3,
};

/**
 * El material por sitio, en el orden de la lista, con lo que falta arriba y
 * lo cogido al final de cada grupo. `onlyMissing`: solo lo pendiente y lo
 * que no aparece (y fuera los grupos que se quedan vacíos).
 */
export function siteGroups(
  m: Montaje,
  trip: Trip,
  o: { onlyMissing?: boolean } = {},
): SiteGroup[] {
  const bySite = new Map<string, MaterialItem[]>();
  for (const it of tripItems(m, trip)) {
    const list = bySite.get(it.site) ?? [];
    list.push(it);
    bySite.set(it.site, list);
  }
  const groups: SiteGroup[] = [];
  for (const [site, items] of bySite) {
    const rows = items
      .map((item) => ({
        item,
        state: rowState(m, trip, item.id),
        mark: m.marks[trip][item.id],
        expected: expectedUnits(m, trip, item),
      }))
      .filter(
        (r) => !o.onlyMissing || r.state === 'pending' || r.state === 'lost',
      )
      .sort(
        (a, b) =>
          STATE_RANK[a.state] - STATE_RANK[b.state] ||
          a.item.order - b.item.order,
      );
    if (o.onlyMissing && rows.length === 0) continue;
    groups.push({ site, rows, stats: statsOf(m, trip, items) });
  }
  return groups;
}

/** Los sitios que ya hay, en el orden de la lista. */
export function sitesOf(m: Montaje): string[] {
  return [...new Set(m.items.map((it) => it.site))];
}

/** Los sitios más uno recién creado que aún no tiene cosas. */
export function withSite(sites: string[], site?: string): string[] {
  return site && !sites.includes(site) ? [...sites, site] : sites;
}

/** «3 de 4» si se cogieron menos; si no, las unidades. */
export function unitsLabel(r: MaterialRow): string {
  if (r.mark?.s === 'ok' && r.mark.n !== undefined && r.mark.n < r.expected) {
    return `${r.mark.n} de ${r.expected}`;
  }
  return `×${r.expected}`;
}

// ─── Equipos y tareas ────────────────────────────────────────────────────────

export function teamTasks(
  m: Montaje,
  teamId: string,
  phase: WorkPhase,
): Task[] {
  return m.tasks.filter((t) => t.team === teamId && t.phase === phase);
}

export interface TaskStats {
  total: number;
  done: number;
  pct: number;
}

function taskStatsOf(m: Montaje, tasks: Task[]): TaskStats {
  const done = tasks.filter((t) => !!m.taskMarks[t.id]).length;
  return {
    total: tasks.length,
    done,
    pct: tasks.length ? done / tasks.length : 0,
  };
}

export function teamStats(
  m: Montaje,
  teamId: string,
  phase: WorkPhase,
): TaskStats {
  return taskStatsOf(m, teamTasks(m, teamId, phase));
}

export function allTaskStats(m: Montaje, phase: WorkPhase): TaskStats {
  return taskStatsOf(
    m,
    m.tasks.filter((t) => t.phase === phase),
  );
}

/** Va bien · va justo · le falta mucho (del panel). */
export type Health = 'bien' | 'justo' | 'falta';

export function healthOf(pct: number): Health {
  if (pct >= 0.8) return 'bien';
  if (pct >= 0.4) return 'justo';
  return 'falta';
}

export const HEALTH_LABEL: Record<Health, string> = {
  bien: 'Va bien',
  justo: 'Va justo',
  falta: 'Le falta mucho',
};

/** «%» redondeado hacia abajo: un 99,6 % no es «100 %» hasta que lo es. */
export function pctLabel(pct: number): string {
  return `${Math.floor(Math.round(pct * 1000) / 10)} %`;
}

// ─── Personas ────────────────────────────────────────────────────────────────

export function fold(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

/** «David Pérez» → «DP»; «ana» → «A». */
export function initials(name?: string | null): string | undefined {
  const words = (name ?? '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return undefined;
  return words
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('');
}

/**
 * Los equipos en los que estás, por tu nombre del coro (completo o el
 * primer nombre, sin tildes ni mayúsculas).
 */
export function myTeams(m: Montaje, name?: string | null): Team[] {
  const me = fold(name ?? '');
  if (!me) return [];
  const first = me.split(/\s+/)[0];
  return m.teams.filter((t) =>
    t.people.some((p) => {
      const f = fold(p);
      return f === me || f === first || f.split(/\s+/)[0] === me;
    }),
  );
}

/**
 * Las personas que encajan con lo que se escribe (dos letras como mínimo):
 * por el principio de cualquiera de sus palabras, sin las que ya están.
 */
export function peopleSuggestions(
  pool: string[],
  query: string,
  exclude: string[] = [],
  max = 6,
): string[] {
  const q = fold(query);
  if (q.length < 2) return [];
  const taken = new Set(exclude.map(fold));
  const seen = new Set<string>();
  const out: string[] = [];
  for (const p of pool) {
    const f = fold(p);
    if (!f || taken.has(f) || seen.has(f)) continue;
    if (f.startsWith(q) || f.split(/\s+/).some((w) => w.startsWith(q))) {
      seen.add(f);
      out.push(p.trim());
      if (out.length >= max) break;
    }
  }
  return out;
}

/** Todas las personas de unos montajes (para autocompletar). */
export function peoplePool(montajes: Montaje[]): string[] {
  return [
    ...new Set(montajes.flatMap((m) => m.teams.flatMap((t) => t.people))),
  ].sort((a, b) => a.localeCompare(b, 'es'));
}

// ─── Fechas ──────────────────────────────────────────────────────────────────

const MONTHS = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
];

/** `2026-12-19` → «19 dic 2026». */
export function dateLabel(iso?: string): string | undefined {
  if (!iso || !DATE_RE.test(iso)) return undefined;
  const [y, mo, d] = iso.split('-').map(Number);
  return `${d} ${MONTHS[mo - 1] ?? ''} ${y}`;
}

/** `2026-12-19` → «19/12/2026» (para editarla). */
export function dateInput(iso?: string): string {
  if (!iso || !DATE_RE.test(iso)) return '';
  const [y, mo, d] = iso.split('-');
  return `${d}/${mo}/${y}`;
}

/**
 * Lo que se teclea («19/12/2026», «19-12-26», «19/12») → `YYYY-MM-DD`; sin
 * año, este (o el que viene, si ya ha pasado). `null` si no es una fecha.
 */
export function parseDayInput(text: string, now: Date): string | null {
  const m = /^\s*(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{2}|\d{4}))?\s*$/.exec(text);
  if (!m) return null;
  const d = Number(m[1]);
  const mo = Number(m[2]);
  let y = m[3] ? Number(m[3]) : now.getFullYear();
  if (m[3] && m[3].length === 2) y += 2000;
  if (mo < 1 || mo > 12 || d < 1) return null;
  const days = new Date(y, mo, 0).getDate();
  if (d > days) return null;
  if (!m[3]) {
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (new Date(y, mo - 1, d) < today) y += 1;
  }
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

// ─── CSV (importar y exportar el material) ───────────────────────────────────

export interface CsvMaterialRow {
  site: string;
  cat: CategoryId;
  name: string;
  units: number;
  note?: string;
}

const CAT_WORDS: [CategoryId, RegExp][] = [
  ['cables', /cabl|manguera|alargador|regleta|xlr|jack|hdmi|ladron/],
  ['audio', /audio|sonido|micro|altavoz|monitor|mezcl|inalambr|\b(di|pa)\b/],
  ['video', /video|proyector|pantalla|camara|\btv\b|televis/],
  ['luces', /\bluz|luces|foco|ilumin|\bled|\bpar\b/],
  ['escenario', /escenario|tarima|atril|silla|mesa|\bpie|soporte|telon/],
  ['instrumentos', /instrument|guitarra|teclado|piano|bateria|\bbajo|percus/],
];

/** La categoría de un texto libre («Sonido» → audio, «Cables XLR» → cables). */
export function categoryFromText(text?: string): CategoryId {
  const f = fold(text ?? '');
  if (!f) return 'otros';
  if (CATEGORY_IDS.has(f)) return f as CategoryId;
  for (const [id, re] of CAT_WORDS) if (re.test(f)) return id;
  return 'otros';
}

/** Celdas de un CSV (comillas, comillas dobles y saltos de línea dentro). */
function csvCells(text: string, sep: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else quoted = false;
      } else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === sep) {
      row.push(cell);
      cell = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i += 1;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += c;
  }
  if (cell || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

const HEADERS: Record<keyof CsvMaterialRow, RegExp> = {
  site: /^(sitio|lugar|zona|ubicacion|donde|sala)$/,
  cat: /^(categoria|tipo|cat|grupo)$/,
  name: /^(nombre|material|cosa|elemento|articulo|que)$/,
  units: /^(unidades|uds|ud|cantidad|cant|n|num|numero)$/,
  note: /^(nota|notas|observaciones|obs|comentario|comentarios)$/,
};

const DEFAULT_COLUMNS: (keyof CsvMaterialRow)[] = [
  'site',
  'cat',
  'name',
  'units',
  'note',
];

/**
 * Lee el CSV del material: sitio, categoría, nombre, unidades, nota (con o
 * sin cabecera, separado por comas, punto y coma o tabuladores). Las filas
 * sin nombre se saltan y se cuentan.
 */
export function parseMaterialCsv(text: string): {
  rows: CsvMaterialRow[];
  skipped: number;
} {
  const body = text.replace(/^﻿/, '');
  const firstLine = body.split(/\r?\n/).find((l) => l.trim()) ?? '';
  const sep = ['\t', ';', ',']
    .map((s) => ({ s, n: firstLine.split(s).length }))
    .sort((a, b) => b.n - a.n)[0].s;
  const cells = csvCells(body, sep).filter((r) => r.some((c) => c.trim()));
  if (!cells.length) return { rows: [], skipped: 0 };

  let columns = DEFAULT_COLUMNS;
  const head = cells[0].map((c) => fold(c));
  const known = head.map(
    (h) =>
      (Object.keys(HEADERS) as (keyof CsvMaterialRow)[]).find((k) =>
        HEADERS[k].test(h),
      ) ?? null,
  );
  let start = 0;
  if (known.filter(Boolean).length >= 2) {
    columns = known as (keyof CsvMaterialRow)[];
    start = 1;
  } else if (cells[0].length === 1) {
    // Una sola columna: es una lista de nombres.
    columns = ['name'];
  }

  const rows: CsvMaterialRow[] = [];
  let skipped = 0;
  for (const r of cells.slice(start)) {
    const get = (k: keyof CsvMaterialRow) => {
      const i = columns.indexOf(k);
      return i >= 0 ? (r[i] ?? '').trim() : '';
    };
    const name = get('name').slice(0, 120);
    if (!name) {
      skipped += 1;
      continue;
    }
    const units = parseInt(get('units'), 10);
    const note = get('note').slice(0, 500);
    rows.push({
      site: get('site').slice(0, 60) || 'Sin sitio',
      cat: categoryFromText(get('cat') || name),
      name,
      units: Number.isFinite(units) && units >= 1 ? units : 1,
      ...(note ? { note } : {}),
    });
  }
  return { rows, skipped };
}

const csvCell = (v: string | number | undefined) => {
  const s = String(v ?? '');
  return /[",;\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** El material como CSV (el mismo formato que se importa). */
export function materialToCsv(m: Montaje): string {
  const lines = [
    'sitio,categoría,nombre,unidades,nota',
    ...m.items.map((it) =>
      [it.site, categoryLabel(it.cat), it.name, it.units, it.note]
        .map(csvCell)
        .join(','),
    ),
  ];
  return `${lines.join('\n')}\n`;
}

/**
 * Los cambios para meter unas filas del CSV: `add` suma a lo que hay (lo que
 * ya estaba —mismo sitio y nombre— se actualiza en vez de duplicarse);
 * `replace` quita antes todo el material (y sus marcas).
 */
export function importChanges(
  id: string,
  m: Montaje,
  rows: CsvMaterialRow[],
  mode: 'add' | 'replace',
  makeId: () => string,
): Change[] {
  const out: Change[] = [];
  const existing = new Map<string, MaterialItem>();
  if (mode === 'replace') {
    for (const it of m.items) out.push(...removeItem(id, it.id));
  } else {
    for (const it of m.items) {
      existing.set(`${fold(it.site)}|${fold(it.name)}`, it);
    }
  }
  let order = mode === 'replace' ? 1 : nextOrder(m.items);
  for (const r of rows) {
    const key = `${fold(r.site)}|${fold(r.name)}`;
    const prev = existing.get(key);
    const item: MaterialItem = prev
      ? { ...prev, units: r.units, cat: r.cat, note: r.note ?? prev.note }
      : {
          id: makeId(),
          name: r.name,
          units: r.units,
          site: r.site,
          cat: r.cat,
          ...(r.note ? { note: r.note } : {}),
          order: order++,
        };
    existing.set(key, item);
    out.push(putItem(id, item));
  }
  return out;
}

/**
 * Un enlace que se puede abrir: con `https://` si no lo trae; `mailto:` y
 * `tel:` tal cual; nada de espacios ni de otros esquemas.
 */
export function normalizeUrl(text: string): string | null {
  const v = text.trim();
  if (!v || /\s/.test(v)) return null;
  if (/^(mailto|tel):./i.test(v)) return v;
  const u = /^https?:\/\//i.test(v)
    ? v
    : /^[a-z][a-z0-9+.-]*:/i.test(v)
      ? null
      : `https://${v}`;
  return u && /^https?:\/\/[^/?#\s]+\.[^/?#\s]+/i.test(u) ? u : null;
}

/** Lo hecho de un montaje para el índice (material del viaje y tareas). */
export function progressOf(m: Montaje): { mat?: number; tasks?: number } {
  const trip = tripOf(m.phase);
  const s = statsOf(m, trip);
  const t = allTaskStats(m, m.phase);
  return {
    ...(s.total ? { mat: Math.round(s.pct * 100) / 100 } : {}),
    ...(t.total ? { tasks: Math.round(t.pct * 100) / 100 } : {}),
  };
}

/** El nombre para la copia: el año que viene si lo lleva («… 2026» → «… 2027»). */
export function copyTitle(title: string): string {
  const m = /(.*\b)(20\d{2})(\b.*)$/.exec(title);
  if (m) return `${m[1]}${Number(m[2]) + 1}${m[3]}`.trim();
  return `${title} (copia)`;
}
