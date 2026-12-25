/**
 * Repertorios (`docs/planes/fork-cantoral/02-datos-offline.md` §5-§6): lo que
 * en MCM App es «Tu selección», pero varios, con nombre, fecha, evento, coro,
 * pausas y notas por canción. Es el MISMO formato que los bloques de
 * villancicos (`songs/packs`), así un bloque **es** un repertorio de solo
 * lectura que se puede duplicar.
 *
 * Lógica PURA: conversión con la selección de siempre (`SelectedSong`), con
 * los packs y con lo que se comparte (v2 de MCM App + v3 aditivo).
 */
import type { SelectedSong } from '@/contexts/SelectedSongsContext';
import { parseDuration } from '@/utils/songCategories';
import {
  parseParts,
  withPart,
  type Parts,
  type Voicing,
} from '@/utils/songVoicing';
import type { Instrumento } from '@/services/live/protocol';
import { shiftAfterRetune } from '@/utils/songRetune';
import { indexOfTurn } from '@/utils/atrilList';

export type RepertorioSongItem = {
  type?: 'song';
  /** Categoría de CASA de la canción. */
  category: string;
  filename: string;
  /** Título que traía (para pintar sin catálogo y para los packs). */
  title?: string;
  /** Tono del día (texto, como en los packs: «Am»). */
  key?: string;
  /** Cejilla del día. */
  capo?: number;
  /** Semitonos sobre el tono original. */
  transpose?: number;
  /**
   * El tono original del cantoral sobre el que se calculó `transpose` al
   * abrir un bloque (`materialize`). Si el cantoral lo cambia, volver a
   * abrir el bloque recoloca lo tocado sobre el nuevo (`keepPlayedVoicing`).
   */
  baseKey?: string;
  /**
   * Lo de ciertos instrumentos («el piano, en DO»): tono y cejilla propios.
   * Lo de arriba es «para todos» y manda (`utils/songVoicing.ts`).
   */
  parts?: Parts;
  /** Nota de ese día («🎺», «solo voces»). */
  notes?: string;
  duration?: string;
};

export type RepertorioBreakItem = {
  type: 'break';
  title: string;
  minutes?: number;
};

export type RepertorioItem = RepertorioSongItem | RepertorioBreakItem;

/**
 * Enlace de un repertorio con la nube (`/playlistShares/<código>`): de dónde
 * vino o dónde se subió. Cada repertorio tiene el suyo.
 */
export interface PlaylistLink {
  /** Código de 4 dígitos bajo el que vive en `/playlistShares`. */
  code: string;
  /** Nombre con el que se subió («Eucaristía 7 ago»). */
  name?: string;
  choirId?: string;
  choirName?: string;
  /**
   * Firma (`playlistSignature`) de la selección en el momento de subirla o
   * importarla. Si la firma actual difiere, hay cambios sin guardar.
   */
  signature: string;
  /** Cuándo se sincronizó por última vez. */
  syncedAt: number;
  /** ¿La subimos desde este dispositivo? Entonces los cambios suben solos. */
  owned: boolean;
  /**
   * Huella de TODO lo subido (`shareRev`: también pausas, notas y nombre). Si
   * la de ahora es otra, hay algo que subir. Los enlaces de antes del
   * 23/12/2026 no la llevan: el primer envío se pide a mano.
   */
  rev?: string;
  /** El `updatedAt` que tenía la de la nube: si ya es otro, la cambió alguien. */
  remoteAt?: number;
  /** Cuándo se apuntó en «lo cantado» del coro (`logTime`). */
  loggedAt?: number;
}

/**
 * Una playlist puesta en un evento desde este aparato: adónde va y qué se
 * publicó la última vez. Con ella, los cambios se publican solos
 * (`services/repertorios/sync.ts`).
 */
export interface PublishedAs {
  /** El coro del evento, donde se escribe. */
  choirId: string;
  eventId: string;
  eventTitle: string;
  year: number | null;
  place?: string;
  /** El coro que canta ese día (se enseña con el repertorio). */
  choir?: { id?: string; name: string };
  /** Huella de lo publicado (`packRev`) y sus elementos (`itemKeys`). */
  rev: string;
  keys: string[];
}

export interface Repertorio {
  id: string;
  name: string;
  /**
   * El evento en texto libre, como lo escribió quien lo preparó
   * («Villancicos Solidarios 2025 · Edificio Hucha»). Lo estructurado va en
   * `eventId` / `eventTitle` / `year` / `place` (`eventos.ts`).
   */
  event?: string;
  /**
   * Del evento al que pertenece un repertorio publicado (`songs/packs`,
   * `12-playlists-y-eventos.md` §3). Opcionales: sin ellos se deducen de
   * `event` y `date` (`services/repertorios/eventos.ts`).
   */
  eventId?: string;
  eventTitle?: string;
  /** La edición (el año) del evento: 2025, 2026… */
  year?: number;
  /** Dónde es esa edición («Edificio Hucha»). */
  place?: string;
  /** Orden dentro de su edición (si no, por fecha, hora y nombre). */
  order?: number;
  /** `YYYY-MM-DD`. */
  date?: string;
  /** El coro: el de una playlist subida o el dueño del evento (sin id si no se sabe). */
  choir?: { id?: string; name: string };
  targetMinutes?: number;
  /**
   * Hora a la que empieza (`HH:MM`, hora local), solo en los bloques de un
   * evento (`songs/packs/<id>/start`, opcional): Inicio la pinta y sabe cuál
   * está «EN CURSO» (`utils/eventBlocks.ts`).
   */
  start?: string;
  items: RepertorioItem[];
  source?: { kind: 'pack' | 'cloud' | 'live' | 'file'; ref: string };
  /**
   * Publicado desde la app en el coro del evento (`eventoPublicar.ts`), no
   * por el admin del cantoral: quien administra puede actualizarlo o quitarlo.
   */
  fromApp?: boolean;
  /**
   * Un repertorio del cantoral cambiado para todos desde la app: la huella
   * del que había al cambiarlo (`overridePack`).
   */
  over?: string;
  /** Los bloques del cantoral no se editan: se duplican. */
  readOnly?: boolean;
  /** Enlace con la nube (repertorio compartido o importado). */
  link?: PlaylistLink | null;
  /**
   * Solo en la copia de trabajo de un repertorio de evento: lo que había
   * publicado cuando se copió (`itemKeys`). Mientras el publicado no cambie,
   * la copia se queda como la dejaste (`mergeItems`).
   */
  base?: string[];
  /** Puesta en un evento desde este aparato (los cambios se publican solos). */
  published?: PublishedAs | null;
  updatedAt: number;
}

export const isBreak = (i: RepertorioItem): i is RepertorioBreakItem =>
  i.type === 'break';

/**
 * La copia de trabajo de un repertorio de evento: la que se crea al tocarlo
 * (`useRepertorios.activate`) para guardar el tono del día y lo tocado. Es un
 * detalle interno: **no es una playlist** y no sale en «Tus playlists» ni
 * recibe las canciones del «+» (`12-playlists-y-eventos.md` §4).
 */
export const isEventCopy = (rep: Repertorio): boolean =>
  !rep.readOnly && rep.source?.kind === 'pack';

/** Una playlist: lo que alguien se arma (ni un repertorio publicado ni su copia). */
export const isPlaylist = (rep: Repertorio): boolean =>
  !rep.readOnly && rep.source?.kind !== 'pack';
export const isSong = (i: RepertorioItem): i is RepertorioSongItem =>
  i.type !== 'break';

/** Id corto y suficientemente único para un dispositivo. */
export function newId(now: number, rand: () => number = Math.random): string {
  return `${now.toString(36)}${Math.floor(rand() * 1e8)
    .toString(36)
    .padStart(5, '0')}`;
}

export function newRepertorio(
  name: string,
  now: number,
  id: string = newId(now),
): Repertorio {
  return { id, name: name.trim() || 'Repertorio', items: [], updatedAt: now };
}

// ─── Selección de siempre ⇄ repertorio ───────────────────────────────────────

/**
 * Las canciones del repertorio como la selección de MCM App (lo que pintan y
 * editan las pantallas heredadas). Las pausas no salen aquí: se conservan en
 * el repertorio.
 */
export function toSelection(rep: Repertorio, now = 0): SelectedSong[] {
  return rep.items.filter(isSong).map((s, order) => ({
    filename: s.filename,
    transpose: s.transpose ?? 0,
    capoOverride: s.capo ?? null,
    order,
    categoryHint: s.category || undefined,
    addedAt: now + order,
  }));
}

/**
 * Lo que tenía cada canción, por orden de aparición: en un bloque, la que
 * abre y cierra sale dos veces, y cada una lleva su tono, su nota y su título.
 */
function inTurn(
  items: RepertorioItem[],
  keyOf: (it: RepertorioSongItem) => string = (it) => it.filename,
) {
  const all = new Map<string, RepertorioSongItem[]>();
  for (const it of items.filter(isSong))
    all.set(keyOf(it), [...(all.get(keyOf(it)) ?? []), it]);
  const times = new Map<string, number>();
  return (key: string): RepertorioSongItem | undefined => {
    const n = times.get(key) ?? 0;
    times.set(key, n + 1);
    return all.get(key)?.[n];
  };
}
const sameDayKey = (it: RepertorioSongItem) => `${it.filename}|${it.key ?? ''}`;

/**
 * Aplica una selección editada al repertorio SIN perder lo que la selección
 * no sabe guardar: pausas (en su sitio relativo), notas, tono y duración.
 * Las canciones nuevas se añaden; las quitadas, fuera; el orden de las
 * canciones es el de la selección y cada pausa se queda delante de la
 * canción que tenía detrás.
 */
export function applySelection(
  rep: Repertorio,
  selection: SelectedSong[],
  now: number,
): Repertorio {
  const sorted = [...selection].sort((a, b) => a.order - b.order);
  const old = inTurn(rep.items);
  // Pausas ancladas a la canción que las sigue (o al final).
  const breaksBefore = new Map<
    RepertorioSongItem | null,
    RepertorioBreakItem[]
  >();
  let pending: RepertorioBreakItem[] = [];
  for (const item of rep.items) {
    if (isBreak(item)) pending.push(item);
    else {
      if (pending.length) breaksBefore.set(item, pending);
      pending = [];
    }
  }
  if (pending.length) breaksBefore.set(null, pending);

  const items: RepertorioItem[] = [];
  const placed = new Set<RepertorioSongItem>();
  for (const sel of sorted) {
    const prev = old(sel.filename);
    const anchored = prev && breaksBefore.get(prev);
    if (anchored) {
      items.push(...anchored);
      placed.add(prev);
    }
    items.push({
      ...(prev ?? {}),
      category: prev?.category || sel.categoryHint || '',
      filename: sel.filename,
      // La selección lleva el tono y la cejilla actuales: mandan ellos.
      transpose: sel.transpose || undefined,
      capo: sel.capoOverride ?? undefined,
      ...(prev?.type ? { type: prev.type } : {}),
    });
  }
  // Pausas cuya canción se ha quitado: al final, para no perderlas.
  for (const [anchor, list] of breaksBefore) {
    if (anchor !== null && !placed.has(anchor)) items.push(...list);
  }
  items.push(...(breaksBefore.get(null) ?? []));
  return { ...rep, items: clean(items), updatedAt: now };
}

/** Quita `undefined` (Firebase y JSON no los quieren) y `capo: null`. */
function clean(items: RepertorioItem[]): RepertorioItem[] {
  return items.map((it) => {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(it)) {
      // `category` va siempre (aunque vacía: canción de MCM App sin pista).
      const empty =
        v === undefined ||
        v === null ||
        v === '' ||
        (Array.isArray(v) && v.length === 0);
      if (k === 'category' || !empty) {
        out[k] = v ?? '';
      }
    }
    return out as RepertorioItem;
  });
}

// ─── Bloques del cantoral (`songs/packs`) ────────────────────────────────────

function str(v: unknown): string | undefined {
  return typeof v === 'string' && v.trim() ? v.trim() : undefined;
}

function parseItem(raw: unknown): RepertorioItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  if (r.type === 'break') {
    const title = str(r.title);
    if (!title) return null;
    return {
      type: 'break',
      title,
      ...(typeof r.minutes === 'number' ? { minutes: r.minutes } : {}),
    };
  }
  const filename = str(r.filename);
  if (!filename) return null;
  const item: RepertorioSongItem = {
    category: str(r.category) ?? '',
    filename,
  };
  if (str(r.title)) item.title = str(r.title);
  if (str(r.key)) item.key = str(r.key);
  if (str(r.baseKey)) item.baseKey = str(r.baseKey);
  // El 0 cuenta: es «sin cejilla» en una canción que la lleva.
  if (typeof r.capo === 'number' && r.capo >= 0) item.capo = r.capo;
  if (typeof r.transpose === 'number' && r.transpose !== 0) {
    item.transpose = r.transpose;
  }
  const parts = parseParts(r.parts);
  if (parts) item.parts = parts;
  if (str(r.notes)) item.notes = str(r.notes);
  if (str(r.duration)) item.duration = str(r.duration);
  return item;
}

/** Minutos desde medianoche de un «10:00» / «9:30» (null si no lo es). */
export function parseClock(v: unknown): number | null {
  if (typeof v !== 'string') return null;
  const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(v.trim());
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

/** «9:30» → «09:30»: siempre con dos cifras. */
function clockText(v: unknown): string {
  const min = parseClock(v) ?? 0;
  const hh = String(Math.floor(min / 60)).padStart(2, '0');
  return `${hh}:${String(min % 60).padStart(2, '0')}`;
}

/** Un año de edición razonable (número o texto «2026»). */
function yearOf(v: unknown): number | undefined {
  const n = typeof v === 'string' ? Number(v.trim()) : v;
  return typeof n === 'number' && Number.isInteger(n) && n >= 1900 && n < 3000
    ? n
    : undefined;
}

/** `{ id?, name }` o solo el nombre. */
function choirOf(v: unknown): Repertorio['choir'] | undefined {
  if (typeof v === 'string') return str(v) ? { name: str(v)! } : undefined;
  if (!v || typeof v !== 'object') return undefined;
  const c = v as Record<string, unknown>;
  const name = str(c.name);
  if (!name) return undefined;
  return str(c.id) ? { id: str(c.id), name } : { name };
}

/** Los publicados en `songs/packs/data`, como repertorios de solo lectura. */
export function parsePacks(raw: unknown): Repertorio[] {
  if (!raw || typeof raw !== 'object') return [];
  const out: Repertorio[] = [];
  for (const [id, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!value || typeof value !== 'object') continue;
    const v = value as Record<string, unknown>;
    const items = Array.isArray(v.items)
      ? v.items.map(parseItem).filter((x): x is RepertorioItem => !!x)
      : [];
    out.push({
      id: `pack:${id}`,
      name: str(v.title) ?? id,
      ...(str(v.event) ? { event: str(v.event) } : {}),
      ...(str(v.eventId) ? { eventId: str(v.eventId) } : {}),
      ...(str(v.eventTitle) ? { eventTitle: str(v.eventTitle) } : {}),
      ...(yearOf(v.year) ? { year: yearOf(v.year) } : {}),
      ...(str(v.place) ? { place: str(v.place) } : {}),
      ...(choirOf(v.choir) ? { choir: choirOf(v.choir) } : {}),
      ...(typeof v.order === 'number' ? { order: v.order } : {}),
      ...(str(v.date) ? { date: str(v.date) } : {}),
      ...(typeof v.targetMinutes === 'number'
        ? { targetMinutes: v.targetMinutes }
        : {}),
      ...(parseClock(v.start) !== null ? { start: clockText(v.start) } : {}),
      items,
      ...(v.fromApp === true ? { fromApp: true } : {}),
      ...(str(v.over) ? { over: str(v.over) } : {}),
      source: { kind: 'pack', ref: id },
      readOnly: true,
      updatedAt: 0,
    });
  }
  return out;
}

/**
 * Copia editable de un repertorio (uno de un evento, uno compartido…): una
 * PLAYLIST. La de un repertorio de evento deja de estar ligada a él
 * (`source`), si no se confundiría con su copia de trabajo (`isEventCopy`).
 */
export function duplicate(
  rep: Repertorio,
  now: number,
  id?: string,
): Repertorio {
  const {
    source,
    fromApp: _app,
    over: _over,
    base: _base,
    published: _published,
    ...rest
  } = rep;
  return {
    ...rest,
    ...(source && source.kind !== 'pack' ? { source } : {}),
    id: id ?? newId(now),
    name: rep.readOnly ? rep.name : `${rep.name} (copia)`,
    readOnly: undefined,
    link: undefined,
    items: rep.items.map((i) => ({ ...i })),
    updatedAt: now,
  };
}

/** Una canción de una lista que se toca (la del Atril). */
export interface ListSong {
  filename: string;
  category?: string;
  title?: string;
}

/**
 * La lista tal como se ha tocado (reordenada, con canciones quitadas o
 * metidas en marcha) guardada como un repertorio NUEVO: una copia de `base`
 * (fecha, evento, coro, pausas, tono y notas de cada canción) con el orden de
 * la lista. El original no se toca.
 */
export function repertorioFromList(
  base: Repertorio | null,
  songs: ListSong[],
  opts: { name: string; now: number; id?: string },
): Repertorio {
  const { now } = opts;
  const start = base
    ? { ...duplicate(base, now, opts.id), source: undefined }
    : newRepertorio(opts.name, now, opts.id);
  const old = inTurn(base?.items ?? []);
  const had = new Set(
    (base?.items ?? []).filter(isSong).map((s) => s.filename),
  );
  const applied = applySelection(
    start,
    songs.map((s, order) => {
      const prev = old(s.filename);
      return {
        filename: s.filename,
        transpose: prev?.transpose ?? 0,
        capoOverride: prev?.capo ?? null,
        order,
        categoryHint: s.category || undefined,
        addedAt: now + order,
      };
    }),
    now,
  );
  // Las metidas en marcha, con su título (para pintarlas sin catálogo).
  const titles = new Map(songs.map((s) => [s.filename, s.title] as const));
  const items = applied.items.map((it) =>
    isSong(it) && !it.title && titles.get(it.filename) && !had.has(it.filename)
      ? { ...it, title: titles.get(it.filename) }
      : it,
  );
  return { ...applied, name: opts.name, items: clean(items) };
}

// ─── Duración ────────────────────────────────────────────────────────────────

/**
 * Duración de un repertorio: canciones (la del día o la del catálogo) +
 * pausas. `lookup` da la del catálogo si el elemento no la trae.
 */
export function repertorioSeconds(
  rep: Repertorio,
  lookup?: (item: RepertorioSongItem) => string | undefined,
): { seconds: number; unknownSongs: number } {
  let seconds = 0;
  let unknownSongs = 0;
  for (const item of rep.items) {
    if (isBreak(item)) {
      seconds += (item.minutes ?? 0) * 60;
      continue;
    }
    const d = parseDuration(item.duration ?? lookup?.(item));
    if (d === null) unknownSongs += 1;
    else seconds += d;
  }
  return { seconds, unknownSongs };
}

// ─── Compartir sin romper MCM App ────────────────────────────────────────────

/**
 * Lo que se sube a `/playlistShares/<código>` o va en un `.mcm`: el `songs`
 * v2 que lee MCM App **y** `items` con lo nuevo (pausas, notas, evento).
 * MCM App ignora lo que no conoce.
 */
export function toShareFields(rep: Repertorio): {
  songs: SelectedSong[];
  items: RepertorioItem[];
  name: string;
  event?: string;
  date?: string;
} {
  return {
    songs: toSelection(rep),
    items: clean(rep.items),
    name: rep.name,
    ...(rep.event ? { event: rep.event } : {}),
    ...(rep.date ? { date: rep.date } : {}),
  };
}

/**
 * Lee lo compartido: `items` si viene (MCM Cantoral), y si no, el `songs`
 * v2 de MCM App.
 */
export function fromShared(
  raw: unknown,
  opts: {
    id: string;
    now: number;
    source: Repertorio['source'];
    name?: string;
  },
): Repertorio | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  let items: RepertorioItem[] = [];
  if (Array.isArray(r.items)) {
    items = r.items.map(parseItem).filter((x): x is RepertorioItem => !!x);
  } else if (Array.isArray(r.songs)) {
    const seen = new Set<string>();
    items = (r.songs as Partial<SelectedSong>[])
      .filter((s) => s && typeof s.filename === 'string')
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
      // Sin duplicados (se colaban al importar en MCM App).
      .filter((s) => (seen.has(s.filename!) ? false : !!seen.add(s.filename!)))
      .map((s) => ({
        category: s.categoryHint ?? '',
        filename: s.filename!,
        ...(s.transpose ? { transpose: s.transpose } : {}),
        ...(typeof s.capoOverride === 'number' ? { capo: s.capoOverride } : {}),
      }));
  } else {
    return null;
  }
  return {
    id: opts.id,
    name: str(r.name) ?? opts.name ?? 'Repertorio importado',
    ...(str(r.event) ? { event: str(r.event) } : {}),
    ...(str(r.date) ? { date: str(r.date) } : {}),
    items: clean(items),
    source: opts.source,
    updatedAt: opts.now,
  };
}

// ─── Tono del día ────────────────────────────────────────────────────────────

const NOTE_INDEX: Record<string, number> = {
  C: 0,
  'C#': 1,
  DB: 1,
  D: 2,
  'D#': 3,
  EB: 3,
  E: 4,
  F: 5,
  'F#': 6,
  GB: 6,
  G: 7,
  'G#': 8,
  AB: 8,
  A: 9,
  'A#': 10,
  BB: 10,
  B: 11,
  DO: 0,
  'DO#': 1,
  REB: 1,
  RE: 2,
  'RE#': 3,
  MIB: 3,
  MI: 4,
  FA: 5,
  'FA#': 6,
  SOLB: 6,
  SOL: 7,
  'SOL#': 8,
  LAB: 8,
  LA: 9,
  'LA#': 10,
  SIB: 10,
  SI: 11,
};

/** Nota raíz de una tonalidad («Am», «F#m», «Sol», «Mib») → 0-11, o null. */
export function keyRoot(key: string | undefined | null): number | null {
  if (!key) return null;
  const m = key
    .trim()
    .toUpperCase()
    .match(/^(DO|RE|MI|FA|SOL|LA|SI|[A-G])([#B♯♭]?)/);
  if (!m) return null;
  const acc = m[2] === '♯' ? '#' : m[2] === '♭' ? 'B' : m[2];
  return NOTE_INDEX[m[1] + acc] ?? NOTE_INDEX[m[1]] ?? null;
}

/**
 * Semitonos para pasar de `from` a `to` (de −5 a +6: el camino corto). Lo usan
 * los bloques, que dicen el tono del día («Am») y no cuánto transportar.
 */
export function semitonesBetween(
  from: string | undefined | null,
  to: string | undefined | null,
): number {
  const a = keyRoot(from);
  const b = keyRoot(to);
  if (a === null || b === null) return 0;
  const d = (b - a + 12) % 12;
  return d > 6 ? d - 12 : d;
}

/**
 * Un bloque listo para tocarse: a cada canción se le calcula el transporte
 * desde su tono original (`originalKey`) hasta el del día (`key`).
 */
export function materialize(
  rep: Repertorio,
  originalKey: (item: RepertorioSongItem) => string | undefined,
): Repertorio {
  return {
    ...rep,
    items: rep.items.map((it) => {
      if (isBreak(it) || !it.key || it.transpose) return it;
      const base = originalKey(it);
      const t = semitonesBetween(base, it.key);
      return {
        ...it,
        ...(t ? { transpose: t } : {}),
        ...(base ? { baseKey: base } : {}),
      };
    }),
  };
}

/**
 * El cantoral ha cambiado el tono original de una canción («Dejar este tono
 * en el cantoral», `utils/songRetune.ts`): lo que iba en un tono concreto
 * suena igual (su transporte se corrige) y lo que iba en el original pasa al
 * original nuevo, que es el bueno. Lo de cada instrumento («el piano, en
 * DO») es un tono concreto: se corrige siempre. Sin cambios, la misma lista.
 *
 * Lo de un bloque (lleva `baseKey`) no se toca aquí: se recoloca solo en
 * cuanto el catálogo trae el tono nuevo (`rebasedToCatalog`), en este
 * aparato y en los demás. Corregirlo también aquí lo movería dos veces.
 */
export function retunedItems(
  items: RepertorioItem[],
  filename: string,
  semitones: number,
): RepertorioItem[] {
  let changed = false;
  const next = items.map((it) => {
    if (!isSong(it) || it.filename !== filename || it.baseKey) return it;
    if (!it.transpose && !it.parts) return it;
    const out: RepertorioSongItem = { ...it };
    if (it.transpose) {
      const t = shiftAfterRetune(it.transpose, semitones);
      if (t) out.transpose = t;
      else delete out.transpose;
    }
    if (it.parts) {
      const parts: Parts = {};
      for (const [inst, v] of Object.entries(it.parts) as [
        keyof Parts,
        Parts[keyof Parts],
      ][]) {
        if (v)
          parts[inst] = {
            ...v,
            transpose: shiftAfterRetune(v.transpose, semitones),
          };
      }
      out.parts = parts;
    }
    changed = true;
    return out;
  });
  return changed ? next : items;
}

/**
 * Volver a abrir un bloque que ya tiene copia (`useRepertorios.activate`):
 * el bloque manda en QUÉ canciones y en qué orden, pero lo que se cambió
 * tocándolas —tono, cejilla, lo de cada instrumento— se queda («se persiste
 * a muerte», usuario, 10/12/2026). Antes la copia se pisaba entera y cada
 * ensayo empezaba de cero. Solo manda el bloque si cambia el tono del día
 * de esa canción (`key`): entonces trae su tono nuevo.
 *
 * Si desde la copia el cantoral cambió el tono original y la copia aún no
 * se ha recolocado (`rebasedToCatalog`), lo tocado se recoloca aquí sobre el
 * nuevo y suena igual que antes (`baseKey`; revisión, 10/12/2026: sonaba en
 * otro tono). Una copia de antes, sin `baseKey`, se queda como estaba.
 */
export function keepPlayedVoicing(
  copy: RepertorioItem[],
  fresh: RepertorioItem[],
): RepertorioItem[] {
  const mine = inTurn(copy, sameDayKey);
  return fresh.map((it) => {
    if (!isSong(it)) return it;
    // Solo la que tiene el mismo tono del día: si ha cambiado, manda el nuevo.
    const prev = mine(sameDayKey(it));
    if (!prev) return it;
    const { transpose: _t, capo: _c, parts: _p, ...rest } = it;
    const moved =
      prev.baseKey && it.baseKey
        ? semitonesBetween(prev.baseKey, it.baseKey)
        : 0;
    const kept = moved ? rebased(prev, moved) : prev;
    return {
      ...rest,
      ...(kept.transpose !== undefined && { transpose: kept.transpose }),
      ...(kept.capo !== undefined && { capo: kept.capo }),
      ...(kept.parts !== undefined && { parts: kept.parts }),
    };
  });
}

/**
 * El tono original del cantoral ya no es el de la copia (`baseKey`): lo
 * cambió quien administra («Dejar este tono en el cantoral», en este aparato
 * o en otro) o volvió atrás. Lo de cada canción de un bloque se recoloca
 * sobre el que hay ahora para que suene igual: `baseKey` + transporte no
 * cambia nunca (revisión, 10/12/2026: el iPad de quien dirige se quedaba en
 * otro tono y el directo lo llevaba a todos). Sin tono en el catálogo, o sin
 * cambios, la misma lista.
 */
export function rebasedToCatalog(
  items: RepertorioItem[],
  originalKey: (item: RepertorioSongItem) => string | undefined,
): RepertorioItem[] {
  let changed = false;
  const next = items.map((it) => {
    if (!isSong(it) || !it.baseKey) return it;
    const now = originalKey(it);
    const moved = now ? semitonesBetween(it.baseKey, now) : 0;
    if (!now || !moved) return it;
    changed = true;
    const { transpose: _t, capo: _c, parts: _p, ...rest } = it;
    return { ...rest, ...rebased(it, moved), baseKey: now };
  });
  return changed ? next : items;
}

/**
 * Las copias de bloques de antes de `baseKey` (10/12/2026) no saben sobre qué
 * original se calculó su transporte: sobre el que había al copiarlas o al
 * tocarlas en el ensayo, que en este aparato es el de ahora si no acaba de
 * cambiar (`steady`). Se sellan con él y desde ahí las cubre
 * `rebasedToCatalog`, como a las nuevas: lo que suena —el tono del día o lo
 * tocado— sigue sonando igual cuando el cantoral cambie el original. Justo
 * después de un cambio se espera: aún puede faltar corregirlas
 * (`retunedItems`). Lo que no lleva tono del día (las listas hechas a mano)
 * no es de un bloque: no se toca. Sin cambios, la misma lista.
 */
export function withBaseKeys(
  items: RepertorioItem[],
  originalKey: (item: RepertorioSongItem) => string | undefined,
  steady: (item: RepertorioSongItem) => boolean,
): RepertorioItem[] {
  let changed = false;
  const next = items.map((it) => {
    if (!isSong(it) || it.baseKey || !it.key) return it;
    const now = originalKey(it);
    if (!now || keyRoot(now) === null || !steady(it)) return it;
    changed = true;
    return { ...it, baseKey: now };
  });
  return changed ? next : items;
}

/** Lo tocado en una canción, sobre un tono original `moved` semitonos más alto. */
function rebased(
  it: RepertorioSongItem,
  moved: number,
): Pick<RepertorioSongItem, 'transpose' | 'capo' | 'parts'> {
  const t = shiftAfterRetune(it.transpose ?? 0, moved);
  let parts: Parts | undefined;
  if (it.parts) {
    parts = {};
    for (const [inst, v] of Object.entries(it.parts) as [
      keyof Parts,
      Parts[keyof Parts],
    ][]) {
      if (v)
        parts[inst] = { ...v, transpose: shiftAfterRetune(v.transpose, moved) };
    }
  }
  return {
    ...(t ? { transpose: t } : {}),
    ...(it.capo !== undefined ? { capo: it.capo } : {}),
    ...(parts ? { parts } : {}),
  };
}

/** Pone (o quita) la parte de un instrumento en una canción del repertorio. */
export function setItemPart(
  rep: Repertorio,
  filename: string,
  inst: Instrumento,
  v: Voicing | null,
  now: number,
  /** Qué vez, si suena dos veces (`utils/atrilList.ts`, `turnOf`). */
  turn = 0,
): Repertorio {
  let changed = false;
  const at = indexOfTurn(
    rep.items.map((it) => (isSong(it) ? it : {})),
    filename,
    turn,
  );
  const items = rep.items.map((it, i) => {
    if (!isSong(it) || i !== at) return it;
    changed = true;
    const { parts: _old, ...rest } = it;
    const parts = withPart(it.parts, inst, v);
    return parts ? { ...rest, parts } : rest;
  });
  return changed ? { ...rep, items, updatedAt: now } : rep;
}
