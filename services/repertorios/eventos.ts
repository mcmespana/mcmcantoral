/**
 * Eventos, ediciones y repertorios (`docs/planes/fork-cantoral/12-playlists-y-eventos.md`).
 *
 *     Coro (dueño)  →  Evento  →  Edición (año)  →  Repertorios
 *     Coro Consolación Castellón · Villancicos Solidarios · 2026 · Mañana 1…
 *
 * Los repertorios publicados (`songs/packs/data`) traen —o traerán— su evento
 * estructurado (`eventId`, `eventTitle`, `year`, `place`, `choir`). Los de
 * antes solo traen `event` en texto libre («Villancicos Solidarios 2025 ·
 * Edificio Hucha», «Ensayo 1 - Villancicos Solidarios 2026 - Parte 1») y la
 * fecha: de ahí se deduce lo mismo. Lo explícito manda siempre.
 *
 * La edición «de ahora» la dice `songs/cantoralConfig` (`event`): sus
 * `packs` si los nombra, y si no, los repertorios de su evento y su año.
 * **Nunca** los de otros años: así el modo Navidad ya no enseña los de 2025
 * cuando aún no hay los de 2026.
 *
 * Lógica PURA (tests: `__tests__/eventos.test.ts`).
 */
import type { CantoralEvent } from '@/utils/cantoralConfig';
import type { NotedEvent } from '@/constants/eventosAnotados';
import { parseClock, type Repertorio } from './model';

export interface EventChoir {
  id?: string;
  name: string;
}

export interface EventEdition {
  /** El año; `null` si no se sabe. */
  year: number | null;
  place?: string;
  /** El primer día con fecha de la edición (`YYYY-MM-DD`). */
  date?: string;
  repertorios: Repertorio[];
}

export interface EventGroup {
  id: string;
  title: string;
  choir?: EventChoir;
  /** Del año más nuevo al más viejo (sin año, al final). */
  editions: EventEdition[];
}

/** La edición que toca ahora (la de `songs/cantoralConfig`). */
export interface CurrentEdition {
  eventId: string;
  year: number | null;
  /** En el orden del día. Vacío si aún no hay ninguno de ese año. */
  repertorios: Repertorio[];
}

/** Lo que no dice de qué evento es. */
export const LOOSE_EVENT_ID = 'cantoral';
export const LOOSE_EVENT_TITLE = 'Otros repertorios del cantoral';

const YEAR_RE = /\b(19|20)\d{2}\b/;

/** Minúsculas y sin acentos, para comparar títulos. */
export function normTitle(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** Id estable de un título («Villancicos Solidarios» → `villancicos-solidarios`). */
export function eventSlug(s: string): string {
  return normTitle(s).replace(/ /g, '-') || LOOSE_EVENT_ID;
}

function yearIn(text: string | undefined): number | undefined {
  const m = text ? YEAR_RE.exec(text) : null;
  return m ? Number(m[0]) : undefined;
}

function yearOfDate(iso: string | undefined): number | undefined {
  return iso && /^\d{4}-/.test(iso) ? Number(iso.slice(0, 4)) : undefined;
}

/**
 * Lo que se puede leer de un evento en texto libre: «Villancicos Solidarios
 * 2025 · Edificio Hucha» → título «Villancicos Solidarios», año 2025, sitio
 * «Edificio Hucha». Lo de después del «·» es el sitio.
 */
export function parseEventText(text: string): {
  title: string;
  year?: number;
  place?: string;
} {
  const [head, ...rest] = text.split(/\s+·\s+/);
  const title = head
    .replace(new RegExp(YEAR_RE.source, 'g'), ' ')
    .replace(/\s+/g, ' ')
    // Separadores que se quedan colgando al quitar el año («… - - Parte 1»).
    .replace(/\s+[-–—]\s+(?=[-–—]\s)/g, ' ')
    .replace(/^[\s\-–—·,]+|[\s\-–—·,]+$/g, '')
    .trim();
  const place = rest.join(' · ').trim();
  return {
    title: title || text.trim(),
    ...(yearIn(text) ? { year: yearIn(text) } : {}),
    ...(place ? { place } : {}),
  };
}

interface Info {
  /** Id explícito (`eventId`) o null si hay que deducirlo del título. */
  explicitId: string | null;
  title: string;
  year: number | null;
  place?: string;
}

/** De qué evento y de qué año es un repertorio publicado. */
export function eventInfoOf(rep: Repertorio): Info | null {
  const parsed = rep.event ? parseEventText(rep.event) : null;
  const title = rep.eventTitle ?? parsed?.title;
  if (!title && !rep.eventId) return null;
  const year =
    rep.year ??
    (rep.eventTitle ? undefined : parsed?.year) ??
    yearIn(rep.event) ??
    yearOfDate(rep.date) ??
    null;
  const place = rep.place ?? parsed?.place;
  return {
    explicitId: rep.eventId ?? null,
    title: title ?? rep.eventId!,
    year,
    ...(place ? { place } : {}),
  };
}

/**
 * El evento de un título suelto: el de otro título más corto que esté dentro
 * de él («Ensayo 1 - Villancicos Solidarios - Parte 1» es de «Villancicos
 * Solidarios»). Si hay varios, el más largo (el más concreto). Con `strict`,
 * el mismo título no cuenta: si no, un repertorio se encontraría a sí mismo
 * entre los publicados y saldría como evento aparte.
 */
function containedIn(
  title: string,
  known: { id: string; norm: string }[],
  strict = false,
): string | null {
  const own = normTitle(title);
  const n = ` ${own} `;
  let best: { id: string; norm: string } | null = null;
  for (const k of known) {
    if (!k.norm || !n.includes(` ${k.norm} `)) continue;
    if (strict && k.norm === own) continue;
    if (!best || k.norm.length > best.norm.length) best = k;
  }
  return best?.id ?? null;
}

function byDayOrder(a: Repertorio, b: Repertorio): number {
  if (a.order !== undefined && b.order !== undefined && a.order !== b.order) {
    return a.order - b.order;
  }
  const da = a.date ?? '';
  const db = b.date ?? '';
  if (da !== db) return da < db ? -1 : 1;
  const sa = parseClock(a.start) ?? -1;
  const sb = parseClock(b.start) ?? -1;
  if (sa !== sb) return sa - sb;
  return a.name.localeCompare(b.name, 'es', { numeric: true });
}

/**
 * Agrupa los repertorios publicados en eventos y ediciones. `current` (la
 * edición de `songs/cantoralConfig`) asegura que su evento y su año salgan
 * aunque aún no tengan ningún repertorio.
 */
export function groupEvents(
  packs: Repertorio[],
  current?: {
    eventId: string;
    title: string;
    year: number | null;
    place?: string;
    date?: string;
    choir?: EventChoir;
  } | null,
  noted: NotedEvent[] = [],
): EventGroup[] {
  const infos = packs.map((p) => ({ pack: p, info: eventInfoOf(p) }));

  // Los títulos que ya tienen id (explícito, o el de la config) mandan: los
  // demás se cuelgan del más concreto que contengan.
  const titleOf = new Map<string, string>();
  const known: { id: string; norm: string }[] = [];
  const addKnown = (id: string, title: string) => {
    if (!titleOf.has(id)) titleOf.set(id, title);
    known.push({ id, norm: normTitle(title) });
  };
  if (current) addKnown(current.eventId, current.title);
  for (const n of noted) addKnown(n.id, n.title);
  for (const { pack, info } of infos) {
    if (info?.explicitId)
      addKnown(info.explicitId, pack.eventTitle ?? info.title);
  }
  // Los deducidos, de más corto a más largo: «Villancicos Solidarios» antes
  // que «Ensayo 1 - Villancicos Solidarios - Parte 1».
  const loose = infos
    .filter((x) => x.info && !x.info.explicitId)
    .map((x) => x.info!.title)
    .sort((a, b) => normTitle(a).length - normTitle(b).length);
  const idOfTitle = new Map<string, string>();
  for (const title of loose) {
    if (idOfTitle.has(title)) continue;
    const id = containedIn(title, known) ?? eventSlug(title);
    idOfTitle.set(title, id);
    if (!titleOf.has(id)) addKnown(id, title);
  }

  const groups = new Map<
    string,
    {
      id: string;
      title: string;
      choir?: EventChoir;
      byYear: Map<string, EventEdition>;
    }
  >();
  const groupOf = (id: string, title: string) => {
    let g = groups.get(id);
    if (!g) {
      g = { id, title, byYear: new Map() };
      groups.set(id, g);
    }
    return g;
  };
  const editionOf = (
    g: { byYear: Map<string, EventEdition> },
    year: number | null,
  ) => {
    const k = String(year);
    let e = g.byYear.get(k);
    if (!e) {
      e = { year, repertorios: [] };
      g.byYear.set(k, e);
    }
    return e;
  };

  if (current) {
    const g = groupOf(current.eventId, current.title);
    if (current.choir) g.choir = current.choir;
    const e = editionOf(g, current.year);
    if (current.place) e.place = current.place;
    if (current.date) e.date = current.date;
  }
  for (const n of noted) {
    const g = groupOf(n.id, n.title);
    if (current?.choir) g.choir = current.choir;
    const e = editionOf(g, yearOfDate(n.date) ?? null);
    e.date = n.date;
    if (n.place) e.place = n.place;
  }

  for (const { pack, info } of infos) {
    const id = info
      ? (info.explicitId ?? idOfTitle.get(info.title) ?? eventSlug(info.title))
      : LOOSE_EVENT_ID;
    const g = groupOf(
      id,
      info ? (titleOf.get(id) ?? info.title) : LOOSE_EVENT_TITLE,
    );
    if (pack.eventTitle && info?.explicitId) g.title = pack.eventTitle;
    if (!g.choir && pack.choir) g.choir = pack.choir;
    const e = editionOf(g, info?.year ?? null);
    e.repertorios.push(pack);
    if (!e.place && info?.place) e.place = info.place;
    if (pack.date && (!e.date || pack.date < e.date)) e.date = pack.date;
  }

  const out: EventGroup[] = [...groups.values()].map((g) => ({
    id: g.id,
    title: g.title,
    ...(g.choir ? { choir: g.choir } : {}),
    editions: [...g.byYear.values()]
      .map((e) => ({ ...e, repertorios: [...e.repertorios].sort(byDayOrder) }))
      .sort((a, b) => (b.year ?? -1) - (a.year ?? -1)),
  }));
  const newest = (g: EventGroup) => g.editions[0]?.year ?? -1;
  return out.sort(
    (a, b) =>
      Number(a.id === LOOSE_EVENT_ID) - Number(b.id === LOOSE_EVENT_ID) ||
      newest(b) - newest(a) ||
      a.title.localeCompare(b.title, 'es'),
  );
}

/**
 * De qué evento y de qué año es la edición de `songs/cantoralConfig`: lo
 * explícito (`eventId`, `year`), y si no, el de los repertorios que nombra,
 * el título (el evento cuyo título contiene: «Ensayos Villancicos
 * Solidarios» es de «Villancicos Solidarios») y el año de su fecha (o el de
 * hoy).
 */
export function configEdition(
  event: CantoralEvent,
  packs: Repertorio[],
  today: Date = new Date(),
): {
  eventId: string;
  title: string;
  year: number | null;
  place?: string;
  date?: string;
  choir?: EventChoir;
} {
  const listed = event.packs
    .map((id) => packs.find((p) => p.source?.ref === id))
    .filter((p): p is Repertorio => !!p);
  const listedInfo = listed.map(eventInfoOf).find(Boolean) ?? null;

  let eventId = event.eventId ?? null;
  let title = event.title;
  if (!eventId && listedInfo) {
    eventId =
      listedInfo.explicitId ??
      containedIn(listedInfo.title, knownTitles(packs), true) ??
      eventSlug(listedInfo.title);
    title = titleForId(eventId, packs) ?? listedInfo.title;
  }
  if (!eventId) {
    eventId = containedIn(event.title, knownTitles(packs));
    if (eventId) title = titleForId(eventId, packs) ?? event.title;
  }
  const year =
    event.year ??
    listedInfo?.year ??
    yearOfDate(event.date) ??
    yearIn(event.title) ??
    today.getFullYear();
  return {
    eventId: eventId ?? eventSlug(event.title),
    title,
    year,
    ...(event.place ? { place: event.place } : {}),
    ...(event.date ? { date: event.date } : {}),
    ...(event.choir ? { choir: event.choir } : {}),
  };
}

/** Los títulos de evento de los repertorios publicados, con su id. */
function knownTitles(packs: Repertorio[]): { id: string; norm: string }[] {
  const out: { id: string; norm: string }[] = [];
  for (const p of packs) {
    const info = eventInfoOf(p);
    if (!info) continue;
    const id = info.explicitId ?? eventSlug(info.title);
    out.push({ id, norm: normTitle(p.eventTitle ?? info.title) });
  }
  return out;
}

function titleForId(id: string, packs: Repertorio[]): string | undefined {
  for (const p of packs) {
    const info = eventInfoOf(p);
    if (!info) continue;
    if ((info.explicitId ?? eventSlug(info.title)) === id) {
      return p.eventTitle ?? info.title;
    }
  }
  return undefined;
}

/**
 * Todo lo de los eventos de una vez: los grupos y la edición de ahora con sus
 * repertorios en el orden del día (los que nombre la config, en su orden; si
 * no nombra ninguno que exista, los de su evento y su año).
 */
export function buildEvents(
  packs: Repertorio[],
  event: CantoralEvent | undefined,
  today: Date = new Date(),
  noted: NotedEvent[] = [],
): { groups: EventGroup[]; current: CurrentEdition | null } {
  const cur = event ? configEdition(event, packs, today) : null;
  const groups = groupEvents(packs, cur, noted);
  if (!event || !cur) return { groups, current: null };
  const listed = event.packs
    .map((id) => packs.find((p) => p.source?.ref === id))
    .filter((p): p is Repertorio => !!p);
  const edition = groups
    .find((g) => g.id === cur.eventId)
    ?.editions.find((e) => e.year === cur.year);
  return {
    groups,
    current: {
      eventId: cur.eventId,
      year: cur.year,
      repertorios: listed.length
        ? [
            // Los publicados desde la app no los nombra la config: son de lo
            // último que se ha preparado, así que van delante.
            ...(edition?.repertorios ?? []).filter(
              (r) => r.fromApp && !listed.includes(r),
            ),
            ...listed,
          ]
        : (edition?.repertorios ?? []),
    },
  };
}

/** El evento y la edición de un repertorio publicado (por su id, `pack:…`). */
export function findEdition(
  groups: EventGroup[],
  repId: string,
): { group: EventGroup; edition: EventEdition } | null {
  for (const group of groups) {
    for (const edition of group.editions) {
      if (edition.repertorios.some((r) => r.id === repId)) {
        return { group, edition };
      }
    }
  }
  return null;
}

/** «Villancicos Solidarios 2025 · Edificio Hucha». */
export function editionLabel(group: EventGroup, edition: EventEdition): string {
  const head = [group.title, edition.year].filter(Boolean).join(' ');
  return [head, edition.place].filter(Boolean).join(' · ');
}
