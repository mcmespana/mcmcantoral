/**
 * «Canciones para esta semana»: el motor de sugerencia. Lógica PURA y
 * determinista (sin React, sin red, sin azar): la misma fecha da la misma misa
 * en todos los móviles. Ver `docs/funcionalidades/CANTOS_DOMINGO.md`.
 *
 * Por cada momento de la misa (`constants/massMoments.ts`):
 *   1. candidatas = canciones de sus categorías (+ las que lleven su etiqueta);
 *   2. filtros duros (reglas litúrgicas, no puntos): sin Aleluya en Cuaresma,
 *      sin canciones de otro tiempo o de otra fiesta, sin las de etiquetas
 *      ocultas;
 *   3. puntuación: fiesta del día +5, tiempo del día +3, neutra 0;
 *   4. dentro de cada tramo de puntos, primero las que van de lo mismo que las
 *      LECTURAS de ese domingo (`utils/readingThemes.ts`; el salmo se compara
 *      con el salmo del día) y luego el resto, en rotación
 *      determinista por semana: el domingo siguiente sale otra y una canción
 *      vuelve cuando el tramo da la vuelta;
 *   5. sin repetir canción en dos momentos de la misma misa.
 *
 * Sugerir no es elegir: cada momento es una casilla VACÍA con su sugerencia
 * (`suggestion`) hasta que la persona la marca (`picks` → `chosen`). Cuánto se
 * ha cantado una canción se enseña en la pantalla, pero aquí no cuenta.
 *
 * Una canción SIN etiqueta de tiempo es «neutra» y vale siempre: si el cantoral
 * aún no está etiquetado, la función degrada a sugerir neutras (no falla).
 */
import {
  ACCLAMATION_TAG,
  GLORIA_FEASTS,
  MASS_MOMENTS,
  NO_ALLELUIA_SEASONS,
  NO_GLORIA_SEASONS,
  SEASON_TAGS,
  type LiturgicalMark,
  type MassMomentId,
} from '@/constants/massMoments';
import type { SelectedSong } from '@/contexts/SelectedSongsContext';
import type { SongEntry, SongsData } from '@/utils/filterSongsData';
import {
  addDays,
  isIsoDate,
  weekdayOf,
  weekIndexOf,
  type LiturgicalDay,
  type SeasonId,
} from '@/utils/liturgicalDay';
import { resolveSong } from '@/utils/songRef';
import { categoryLabel } from '@/utils/songUtils';
import { foldForSearch, songTagSlugs } from '@/utils/songTags';
import {
  matchReadings,
  type ReadingSource,
  type ThemeMatch,
} from '@/utils/readingThemes';

/** Cómo se llama la pantalla en toda la app. */
export const SUNDAY_TITLE = 'Canciones para esta semana';

/** Puntos por coincidir con la fiesta / el tiempo del día. */
export const FEAST_POINTS = 5;
export const SEASON_POINTS = 3;
/** Plus de un salmo que coincide con el salmo del día (sobre la afinidad). */
const PSALM_BONUS = 100;

/**
 * Lo que guardaban las versiones de antes al quitar un momento. Ahora una
 * casilla sin marcar ya está vacía: se descarta al leer.
 */
const LEGACY_REMOVED = 'quitado';

/** Lo que se recuerda por momento: el filename elegido. Sin él, vacía. */
export type MassPicks = Partial<Record<MassMomentId, string>>;

export interface SundayCandidate {
  filename: string;
  title: string;
  /** Clave de la categoría de `songs/data` de la que sale. */
  categoryKey: string;
  score: number;
  /** Por qué sube («Cuaresma», «Jesucristo, Rey del Universo»). */
  reasons: string[];
  /** Lo que tiene en común con las lecturas («Luz», «Salmo del día»). */
  theme?: string;
  song: SongEntry;
}

export interface MomentSuggestion {
  moment: MassMomentId;
  /** La categoría del cantoral que es esta casilla, con su nombre y emoji. */
  categoryKey: string;
  label: string;
  emoji: string;
  /** La pone «Rellenar» (`MassMoment.usual`). */
  usual: boolean;
  /** Candidatas por orden de ranking, sin las elegidas en otros momentos. */
  candidates: SundayCandidate[];
  /**
   * La que se ofrece con la casilla vacía: la mejor candidata que no se esté
   * ofreciendo ya en un momento anterior.
   */
  suggestion?: SundayCandidate;
  /** La elegida. Puede ser cualquiera del cantoral, no solo una candidata. */
  chosen?: SundayCandidate;
  /** Por qué no hay sugerencias. */
  emptyReason?: string;
}

export interface SuggestOptions {
  /** Etiquetas (slug) ocultas por la persona. */
  hiddenSlugs?: ReadonlySet<string>;
  /** `settings.hideHiddenTagSongs`: sin las canciones de esas etiquetas. */
  hideHiddenTagSongs?: boolean;
  /** slug alias → canónico (`tagIndex.aliases`). */
  aliases?: Record<string, string>;
  /** Lo que la persona ha elegido para esta fecha. */
  picks?: MassPicks;
  /**
   * Textos de las lecturas de ESE domingo (los que haya). Sin ellos la misa
   * sale igual, solo por tiempo litúrgico y rotación.
   */
  readings?: SundayReadingTexts | null;
}

export type ReadingId = 'evangelio' | 'lectura1' | 'salmo' | 'lectura2';
/** El texto y la cita de cada lectura del domingo (las que haya). */
export type SundayReadingTexts = Partial<
  Record<ReadingId, { texto?: string; cita?: string } | null>
>;

/**
 * Peso de cada lectura: el Evangelio manda. La segunda va por su cuenta (no se
 * elige para que pegue con las demás), así que cuenta menos.
 */
const READING_WEIGHTS: Record<ReadingId, number> = {
  evangelio: 2,
  lectura1: 1,
  salmo: 1,
  lectura2: 0.5,
};

export function readingSources(
  r: SundayReadingTexts | null | undefined,
): ReadingSource[] {
  return (Object.keys(READING_WEIGHTS) as ReadingId[]).flatMap((id) => {
    const text = r?.[id]?.texto?.trim();
    return text
      ? [{ text, weight: READING_WEIGHTS[id], cite: r![id]!.cita }]
      : [];
  });
}

const SEASON_LABELS: Record<SeasonId, string> = {
  adviento: 'Adviento',
  navidad: 'Navidad',
  cuaresma: 'Cuaresma',
  semana_santa: 'Semana Santa',
  pascua: 'Pascua',
  ordinario: 'Tiempo Ordinario',
};

/** Ids de fiesta del calendario → id canónico de `SEASON_TAGS` (junta fechas). */
export function canonicalFeastId(id: string | undefined): string | undefined {
  if (!id) return undefined;
  if (id.startsWith('ascension')) return 'ascension';
  if (id.startsWith('corpus_christi')) return 'corpus';
  return id;
}

// ── Qué marca una canción ───────────────────────────────────────────────────

export interface SongMarks {
  seasons: Set<SeasonId>;
  feasts: Set<string>;
}

const LITURGICAL_TIME_KEYS = Object.keys(SEASON_TAGS).map((slug) => ({
  mark: SEASON_TAGS[slug],
  // `semana-santa` → /\bsemana santa\b/ sobre el texto sin tildes.
  re: new RegExp(`\\b${slug.replace(/-/g, ' ')}\\b`),
}));

function addMark(marks: SongMarks, mark: LiturgicalMark) {
  if (mark.season) marks.seasons.add(mark.season);
  if (mark.feast) marks.feasts.add(mark.feast);
}

/**
 * Tiempos y fiestas de una canción. MANDAN LAS ETIQUETAS; el campo antiguo
 * `liturgicalTime` (texto libre) solo se lee si las etiquetas no dicen nada,
 * y no se escribe ni se migra.
 */
export function songMarks(
  song: SongEntry,
  aliases: Record<string, string> = {},
): SongMarks {
  const marks: SongMarks = { seasons: new Set(), feasts: new Set() };
  for (const slug of songTagSlugs(song, aliases)) {
    const mark = SEASON_TAGS[slug];
    if (mark) addMark(marks, mark);
  }
  if (marks.seasons.size === 0 && marks.feasts.size === 0) {
    const text =
      typeof song.liturgicalTime === 'string'
        ? foldForSearch(song.liturgicalTime)
        : '';
    if (text) {
      for (const { mark, re } of LITURGICAL_TIME_KEYS) {
        if (re.test(text)) addMark(marks, mark);
      }
    }
  }
  return marks;
}

// ── Reglas duras ────────────────────────────────────────────────────────────

/** ¿Cuenta como «Aleluya» el título? (en Cuaresma no se canta en ningún momento) */
function hasAlleluiaInTitle(title: string | undefined): boolean {
  return /\b(aleluya|aleluia|alleluia|halleluja)\b/.test(
    foldForSearch(title ?? ''),
  );
}

/** «Gloria», «Glòria»: en su categoría también están las de piedad. */
function hasGloriaInTitle(title: string | undefined): boolean {
  return /\bgloria\b/.test(foldForSearch(title ?? ''));
}

/**
 * ¿Encaja la canción con el día? Regla 2 y 4 del plan:
 *  - marcada con un tiempo, solo entra en ese tiempo (o en su fiesta);
 *  - marcada SOLO con una fiesta, solo entra ese día;
 *  - sin marcas: neutra, vale siempre.
 */
function fitsDay(marks: SongMarks, day: LiturgicalDay): boolean {
  const feast = canonicalFeastId(day.feastId);
  const feastMatch = !!feast && marks.feasts.has(feast);
  if (marks.seasons.size > 0) {
    return marks.seasons.has(day.season) || feastMatch;
  }
  if (marks.feasts.size > 0) return feastMatch;
  return true;
}

// ── Orden determinista ──────────────────────────────────────────────────────

/** FNV-1a de 32 bits: igual en todos los motores JS, sin dependencias. */
function hash32(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/**
 * Orden de un tramo de canciones con los mismos puntos: por hash estable de
 * (canción + momento) y rotado por el número de semana. Misma fecha, mismo
 * orden; la semana siguiente empieza una más allá.
 */
function rotate<T extends { filename: string }>(
  tier: T[],
  moment: MassMomentId,
  week: number,
): T[] {
  if (tier.length < 2) return tier;
  const sorted = [...tier].sort(
    (a, b) =>
      hash32(`${a.filename}|${moment}`) - hash32(`${b.filename}|${moment}`) ||
      a.filename.localeCompare(b.filename),
  );
  const shift = ((week % sorted.length) + sorted.length) % sorted.length;
  return [...sorted.slice(shift), ...sorted.slice(0, shift)];
}

/**
 * De 0,8 a 1,2 según la semana: entre dos que pegan casi igual, no gana siempre
 * la misma. «Anunciar» sale muchos domingos y la primera sería siempre una.
 */
function weekLuck(filename: string, week: number): number {
  return 0.8 + (hash32(`${week}|${filename}`) % 1000) / 2500;
}

// ── El motor ────────────────────────────────────────────────────────────────

function reasonsFor(
  marks: SongMarks,
  day: LiturgicalDay,
): { score: number; reasons: string[] } {
  const reasons: string[] = [];
  let score = 0;
  const feast = canonicalFeastId(day.feastId);
  if (feast && marks.feasts.has(feast)) {
    score += FEAST_POINTS;
    reasons.push(day.feastName ?? day.name);
  }
  // El Ordinario no es un tiempo fuerte: con puntos, las cuatro etiquetadas
  // saldrían todos los domingos por delante de las que pegan con el Evangelio.
  // Y en el Bautismo del Señor, que ya lo abre, los villancicos no mandan.
  if (
    marks.seasons.has(day.season) &&
    day.season !== 'ordinario' &&
    feast !== 'bautismo_del_senor'
  ) {
    score += SEASON_POINTS;
    reasons.push(SEASON_LABELS[day.season]);
  }
  return { score, reasons };
}

/**
 * La misa propuesta para un día: un `MomentSuggestion` por momento, en orden de
 * misa. `songs` son las canciones ya filtradas (`filterSongsData`).
 */
export function suggestMass(
  day: LiturgicalDay,
  songs: SongsData | null | undefined,
  opts: SuggestOptions = {},
): MomentSuggestion[] {
  const aliases = opts.aliases ?? {};
  const hidden = opts.hiddenSlugs ?? new Set<string>();
  const hideHidden = !!opts.hideHiddenTagSongs && hidden.size > 0;
  const picks = opts.picks ?? {};
  const week = weekIndexOf(day.fecha);
  const noAlleluia = NO_ALLELUIA_SEASONS.includes(day.season);

  // Una sola pasada por el cantoral: marcas y etiquetas de cada canción.
  interface Entry {
    song: SongEntry;
    categoryKey: string;
    slugs: string[];
    marks: SongMarks;
    /** De una etiqueta oculta: no se sugiere, pero se puede elegir. */
    hidden: boolean;
  }
  const entries: Entry[] = [];
  for (const [categoryKey, category] of Object.entries(songs ?? {})) {
    const list = Array.isArray(category?.songs) ? category.songs : [];
    for (const song of list) {
      if (!song?.filename) continue;
      const slugs = songTagSlugs(song, aliases);
      entries.push({
        song,
        categoryKey,
        slugs,
        marks: songMarks(song, aliases),
        hidden: hideHidden && slugs.some((s) => hidden.has(s)),
      });
    }
  }

  // Afinidad con las lecturas, una vez por misa. El salmo se compara además
  // con el salmo del día a solas: es el emparejamiento que más se nota.
  const asThemes = entries.map((e) => e.song);
  const affinity = matchReadings(readingSources(opts.readings), asThemes);
  const psalmAffinity: Map<string, ThemeMatch> = matchReadings(
    readingSources({ salmo: opts.readings?.salmo }),
    asThemes,
  );

  // Lo elegido manda: se busca en todo el cantoral (también si desde entonces
  // ha cambiado de número) y ya no se ofrece en ningún otro momento.
  const chosenBy = new Map<MassMomentId, Entry>();
  const taken = new Set<string>();
  for (const { id } of MASS_MOMENTS) {
    const at = picks[id] ? resolveSong(songs, picks[id]) : null;
    const entry =
      at &&
      entries.find(
        (e) => e.song.filename === at.filename && e.categoryKey === at.category,
      );
    if (!entry || taken.has(at.filename)) continue;
    chosenBy.set(id, entry);
    taken.add(at.filename);
  }
  const noGloria =
    NO_GLORIA_SEASONS.includes(day.season) &&
    !(day.feastId && GLORIA_FEASTS.includes(day.feastId));

  const offered = new Set<string>();
  const out: MomentSuggestion[] = [];

  for (const moment of MASS_MOMENTS) {
    const isAcclamation = moment.id === 'aleluya' && noAlleluia;
    const categoryKey = moment.categories[0];
    const title = songs?.[categoryKey]?.categoryTitle;
    const { name: label, emoji } = categoryLabel(title || moment.label);

    // 1. Pertenecen al momento: su categoría o alguna de sus etiquetas.
    const seen = new Set<string>();
    const pool = entries.filter((e) => {
      if (e.hidden) return false;
      const belongs =
        moment.categories.includes(e.categoryKey) ||
        moment.tags.some((t) => e.slugs.includes(t));
      if (!belongs || seen.has(e.song.filename!)) return false;
      seen.add(e.song.filename!);
      return true;
    });

    // 2. Filtros duros.
    const fitting = pool.filter((e) => {
      if (moment.id === 'gloria' && noGloria && hasGloriaInTitle(e.song.title))
        return false;
      if (!fitsDay(e.marks, day)) return false;
      if (noAlleluia && hasAlleluiaInTitle(e.song.title)) return false;
      if (isAcclamation) {
        // Solo lo etiquetado como aclamación o como de este tiempo; nunca un
        // aleluya «por defecto».
        return (
          e.slugs.includes(ACCLAMATION_TAG) || e.marks.seasons.has(day.season)
        );
      }
      return true;
    });

    // 3 y 4. Puntos; dentro de cada tramo, las que encajan con las lecturas
    // primero y el resto en rotación.
    const momentAffinity = moment.id === 'salmo' ? psalmAffinity : affinity;
    const score = (e: Entry) => {
      const { score: points, reasons } = reasonsFor(e.marks, day);
      const match = moment.fixedText
        ? undefined
        : (momentAffinity.get(e.song.filename!) ??
          affinity.get(e.song.filename!));
      return {
        filename: e.song.filename!,
        title: e.song.title,
        categoryKey: e.categoryKey,
        score: points,
        reasons,
        // En la casilla de la Paz, «Paz» no dice nada.
        ...(match && match.why !== label && { theme: match.why }),
        song: e.song,
        readingsScore: match
          ? match.score * weekLuck(e.song.filename!, week) +
            (momentAffinity === psalmAffinity &&
            psalmAffinity.has(e.song.filename!)
              ? PSALM_BONUS
              : 0)
          : 0,
      };
    };
    const scored = fitting.map(score);
    const tiers = new Map<number, typeof scored>();
    for (const c of scored) {
      tiers.set(c.score, [...(tiers.get(c.score) ?? []), c]);
    }
    const ranked: SundayCandidate[] = [...tiers.keys()]
      .sort((a, b) => b - a)
      .flatMap((points) => {
        const tier = tiers.get(points)!;
        const matched = tier
          .filter((c) => c.readingsScore > 0)
          .sort(
            (a, b) =>
              b.readingsScore - a.readingsScore ||
              a.filename.localeCompare(b.filename),
          );
        const rest = rotate(
          tier.filter((c) => c.readingsScore === 0),
          moment.id,
          week,
        );
        return [...matched, ...rest];
      })
      .map(({ readingsScore: _r, ...c }) => c satisfies SundayCandidate);

    // 5. Sin repetir con lo elegido en otros momentos ni ofrecer dos veces la
    // misma.
    const entry = chosenBy.get(moment.id);
    const mine = entry?.song.filename;
    const candidates = ranked.filter(
      (c) => c.filename === mine || !taken.has(c.filename),
    );
    let chosen: SundayCandidate | undefined;
    if (entry) {
      const { readingsScore: _r, ...c } = score(entry);
      chosen = c;
    }
    const suggestion = candidates.find(
      (c) => c.filename !== mine && !offered.has(c.filename),
    );
    if (suggestion && !chosen) offered.add(suggestion.filename);

    let emptyReason: string | undefined;
    if (candidates.length === 0) {
      if (pool.length === 0) {
        emptyReason = 'Aún no hay canciones en esta categoría';
      } else if (isAcclamation) {
        emptyReason = `En ${SEASON_LABELS[day.season]} no se canta el Aleluya`;
      } else {
        emptyReason = 'Ninguna encaja con este domingo';
      }
    }

    out.push({
      moment: moment.id,
      categoryKey,
      label,
      emoji,
      usual: moment.usual,
      candidates,
      ...(suggestion && { suggestion }),
      ...(chosen && { chosen }),
      ...(emptyReason && { emptyReason }),
    });
  }
  return out;
}

/**
 * Por qué se propone una canción: UNA cosa y en una o dos palabras. Si es de
 * la fiesta o del tiempo, eso; si no, el tema que comparte con las lecturas; y
 * si no hay nada que decir, nada.
 */
export function candidateWhy(c: SundayCandidate): string | null {
  return c.reasons[0] ?? c.theme ?? null;
}

/** «Rellenar»: las casillas habituales aún vacías, con su sugerencia. */
export function fillPicks(mass: readonly MomentSuggestion[]): MassPicks {
  const out: MassPicks = {};
  for (const m of mass) {
    const c = m.chosen ?? (m.usual ? m.suggestion : undefined);
    if (c) out[m.moment] = c.filename;
  }
  return out;
}

/**
 * ¿Sale la tarjeta de Inicio? De viernes a domingo y solo con la pestaña del
 * cantoral en el perfil. `fecha` = `YYYY-MM-DD` local.
 */
export function shouldShowSundayCard(
  fecha: string,
  tabs: readonly string[],
): boolean {
  const wd = weekdayOf(fecha);
  return (wd === 5 || wd === 6 || wd === 0) && tabs.includes('cancionero');
}

// ── Lo que se recuerda por fecha (AsyncStorage `@mcm_sunday_songs_v1`) ──────

export const SUNDAY_PICKS_KEY = '@mcm_sunday_songs_v1';

/** Días a cada lado de hoy que se conservan; lo demás se poda al abrir. */
export const SUNDAY_PICKS_KEEP_DAYS = 60;

/** `{ [fecha]: { [momento]: filename } }`. */
export type StoredSundayPicks = Record<string, MassPicks>;

const MOMENT_IDS = new Set<string>(MASS_MOMENTS.map((m) => m.id));

/** Lee lo guardado tolerando cualquier basura (JSON roto, tipos cambiados). */
export function parseSundayPicks(
  raw: string | null | undefined,
): StoredSundayPicks {
  if (!raw) return {};
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {};
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
  const out: StoredSundayPicks = {};
  for (const [fecha, picks] of Object.entries(
    parsed as Record<string, unknown>,
  )) {
    if (!isIsoDate(fecha) || !picks || typeof picks !== 'object') continue;
    const clean: MassPicks = {};
    for (const [moment, value] of Object.entries(
      picks as Record<string, unknown>,
    )) {
      if (
        MOMENT_IDS.has(moment) &&
        typeof value === 'string' &&
        value &&
        value !== LEGACY_REMOVED
      ) {
        clean[moment as MassMomentId] = value;
      }
    }
    if (Object.keys(clean).length > 0) out[fecha] = clean;
  }
  return out;
}

/** Quita las fechas a más de `days` de hoy (mismo patrón que las lecturas). */
export function pruneSundayPicks(
  all: StoredSundayPicks,
  todayISO: string,
  days: number = SUNDAY_PICKS_KEEP_DAYS,
): StoredSundayPicks {
  const from = addDays(todayISO, -days);
  const to = addDays(todayISO, days);
  return Object.fromEntries(
    Object.entries(all).filter(([fecha]) => fecha >= from && fecha <= to),
  );
}

/** Copia con lo elegido ese día entero. Sin fechas vacías. */
export function withDayPicks(
  all: StoredSundayPicks,
  fecha: string,
  picks: MassPicks,
): StoredSundayPicks {
  const next = { ...all };
  if (Object.keys(picks).length === 0) delete next[fecha];
  else next[fecha] = picks;
  return next;
}

/**
 * Copia con el momento puesto (`null` = casilla vacía). Una canción está en una
 * sola casilla: ponerla en otra la mueve.
 */
export function withPick(
  all: StoredSundayPicks,
  fecha: string,
  moment: MassMomentId,
  value: string | null,
): StoredSundayPicks {
  const day: MassPicks = Object.fromEntries(
    Object.entries(all[fecha] ?? {}).filter(([, file]) => file !== value),
  );
  if (value === null) delete day[moment];
  else day[moment] = value;
  return withDayPicks(all, fecha, day);
}

/**
 * La misa elegida como «Tu selección»: las canciones en orden de misa, cada una
 * con la categoría de la que sale como pista de agrupado (`categoryHint`, igual
 * que al importar de un coro).
 */
export function massToSelection(
  mass: readonly MomentSuggestion[],
  now: number = Date.now(),
): SelectedSong[] {
  const out: SelectedSong[] = [];
  for (const m of mass) {
    const c = m.chosen;
    if (!c) continue;
    out.push({
      filename: c.filename,
      transpose: 0,
      order: out.length,
      categoryHint: c.categoryKey,
      addedAt: now + out.length,
    });
  }
  return out;
}
