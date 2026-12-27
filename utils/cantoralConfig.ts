/**
 * Configuración remota de MCM Cantoral: `songs/cantoralConfig/data`.
 *
 * Se cambia en el editor (Ajustes → App MCM Cantoral), que la da en el índice
 * del catálogo y la deja también en Firebase; aquí vale la más nueva. La app la
 * trata como el catálogo (`docs/planes/fork-cantoral/02-datos-offline.md` §7):
 * semilla empaquetada, copia local y comparación numérica de `updatedAt`. Aquí solo vive la lógica PURA: leer lo que llegue sin fiarse de
 * su forma y decidir el modo efectivo para una fecha.
 *
 * Mantenimiento y versión mínima son PROPIOS del fork: los de
 * `/profileConfig` son de MCM App y su `minAppVersion` (2.5.x) bloquearía a
 * MCM Cantoral 1.0 (`01` §2.1).
 */

import { trustLiveKey } from '@/utils/liveKeys';
import { slugifyTag } from '@/utils/songTags';

export type CantoralMode = 'normal' | 'navidad';

/** Por dónde va un directo (D-23, `04` §2 bis). */
export type LiveTransportChoice = 'both' | 'local' | 'cloud';

/** Cómo se ve un aviso del maestro en quien sigue (`04` §6). */
export type AvisoKind = 'cinta' | 'destello' | 'cuenta';

/**
 * Nieve y luces de la letra para el público (`/letra`): `auto` = en modo
 * Navidad o del 1/12 al 6/1; `on` / `off` lo fuerzan (`christmasFxDefault`).
 */
export type ChristmasFx = 'auto' | 'on' | 'off';

export interface LivePreset {
  id: string;
  text: string;
  kind: AvisoKind;
}

export interface CantoralEvent {
  title: string;
  /**
   * El evento y la edición (`12-playlists-y-eventos.md` §3, los pone
   * el editor): con ellos la app sabe qué repertorios son los de ahora sin tener
   * que nombrarlos en `packs`. Sin ellos se deducen (`services/repertorios/eventos.ts`).
   */
  eventId?: string;
  year?: number;
  /** El coro dueño del evento («Coro Consolación Castellón»). */
  choir?: { id?: string; name: string };
  place?: string;
  /** `YYYY-MM-DD`. */
  date?: string;
  /** Ids de `songs/packs` en el orden del día. */
  packs: string[];
  /** Clave fija del directo del evento en `/choirSessions`. */
  liveKey?: string;
  liveTransport?: LiveTransportChoice;
  /**
   * Huella del «código para dirigir» el directo del evento (`09` §2, la pone
   * el editor): `contentHash('evento:' + liveKey + ':' + código)`.
   */
  leadPinHash?: string;
}

export interface CantoralConfig {
  mode: CantoralMode;
  /** `YYYY-MM-DD`: fuera de `from`–`to` el modo vuelve solo a `normal`. */
  from?: string;
  to?: string;
  /** Categoría que encabeza el cantoral en modo Navidad (clave de `songs/data`). */
  featuredCategory?: string;
  event?: CantoralEvent;
  livePresets: LivePreset[];
  reactions: string[];
  maintenance: boolean;
  maintenanceMessage?: string;
  minAppVersion: string;
  /**
   * `null` = se puede saltar la pantalla de «actualiza» sin límite; `0` =
   * estricto; `N` = N veces y luego estricto (igual que en MCM App).
   */
  minAppVersionSkips: number | null;
  /** Interruptor remoto de los botones de volumen como pedal (D-17). */
  volumeButtons: { ios: boolean; android: boolean };
  /**
   * Huellas de las llaves sencillas (`utils/accessKeys.ts`): el área del
   * equipo técnico y la edición rápida. Sin ellas valen las de serie.
   */
  techKeyHash?: string;
  editKeyHash?: string;
  /** Decoración navideña de la letra para el público (`/letra`). */
  publicFx: ChristmasFx;
  /**
   * Modo revisión de tiendas (se enciende en el editor): mientras dure, la app
   * solo enseña las canciones con esta etiqueta (slug, p. ej. `consolacion`).
   * Sin aviso de ningún tipo: para quien la usa, el cantoral es así.
   * `undefined` = apagado. Ver `filterByReviewTag`.
   */
  reviewTag?: string;
}

/** Avisos de 1 toque por defecto (`04` §6). */
export const DEFAULT_LIVE_PRESETS: LivePreset[] = [
  { id: 'fuerte', text: '¡Más fuerte!', kind: 'destello' },
  { id: 'suave', text: 'Más suave', kind: 'cinta' },
  { id: 'estribillo', text: 'Repetimos estribillo', kind: 'cinta' },
  { id: 'ultima', text: 'Última estrofa', kind: 'cinta' },
  { id: 'voces', text: 'Solo voces', kind: 'cinta' },
  { id: 'todos', text: 'Todos', kind: 'cinta' },
  { id: 'atencion', text: '¡Atención!', kind: 'destello' },
  { id: 'pausa', text: 'Pausa', kind: 'cinta' },
  { id: 'seguimos', text: 'Seguimos', kind: 'cinta' },
  { id: 'tono', text: 'Cambio de tono', kind: 'destello' },
];

export const DEFAULT_REACTIONS = ['🔥', '🙌', '👏', '😂', '❤️'];

export const DEFAULT_CANTORAL_CONFIG: CantoralConfig = {
  mode: 'normal',
  livePresets: DEFAULT_LIVE_PRESETS,
  reactions: DEFAULT_REACTIONS,
  maintenance: false,
  minAppVersion: '0.0.0',
  minAppVersionSkips: null,
  volumeButtons: { ios: true, android: true },
  publicFx: 'auto',
};

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function str(v: unknown): string | undefined {
  return typeof v === 'string' && v.trim() ? v.trim() : undefined;
}

function date(v: unknown): string | undefined {
  const s = str(v);
  return s && DATE_RE.test(s) ? s : undefined;
}

function parseKind(v: unknown): AvisoKind {
  return v === 'destello' || v === 'cuenta' ? v : 'cinta';
}

function parseTransport(v: unknown): LiveTransportChoice | undefined {
  return v === 'both' || v === 'local' || v === 'cloud' ? v : undefined;
}

function parsePresets(v: unknown): LivePreset[] | undefined {
  if (!Array.isArray(v)) return undefined;
  const out: LivePreset[] = [];
  const seen = new Set<string>();
  v.forEach((raw, i) => {
    if (typeof raw === 'string') {
      const text = str(raw);
      if (!text) return;
      const id = `p${i}`;
      if (seen.has(id)) return;
      seen.add(id);
      out.push({ id, text, kind: 'cinta' });
      return;
    }
    if (!raw || typeof raw !== 'object') return;
    const r = raw as Record<string, unknown>;
    const text = str(r.text);
    if (!text) return;
    const id = str(r.id) ?? `p${i}`;
    if (seen.has(id)) return;
    seen.add(id);
    out.push({ id, text, kind: parseKind(r.kind) });
  });
  return out.length ? out : undefined;
}

function parseEvent(v: unknown): CantoralEvent | undefined {
  if (!v || typeof v !== 'object') return undefined;
  const r = v as Record<string, unknown>;
  const title = str(r.title);
  if (!title) return undefined;
  const packs = Array.isArray(r.packs)
    ? r.packs.map(str).filter((p): p is string => !!p)
    : [];
  const liveKey = str(r.liveKey);
  // La clave que puso el panel vale siempre para el directo, aunque no siga
  // la forma de las que se escriben a mano (`utils/liveKeys.ts`): que una
  // regla distinta aquí y allí no vuelva a dejar el evento sin directo.
  if (liveKey) trustLiveKey(liveKey);
  return {
    title,
    place: str(r.place),
    date: date(r.date),
    packs,
    liveKey,
    liveTransport: parseTransport(r.liveTransport),
    leadPinHash: str(r.leadPinHash),
    ...(str(r.eventId) ? { eventId: str(r.eventId) } : {}),
    ...(parseYear(r.year) ? { year: parseYear(r.year) } : {}),
    ...(parseChoir(r.choir) ? { choir: parseChoir(r.choir) } : {}),
  };
}

function parseYear(v: unknown): number | undefined {
  const n = typeof v === 'string' ? Number(v.trim()) : v;
  return typeof n === 'number' && Number.isInteger(n) && n >= 1900 && n < 3000
    ? n
    : undefined;
}

function parseChoir(v: unknown): CantoralEvent['choir'] | undefined {
  if (typeof v === 'string') return str(v) ? { name: str(v)! } : undefined;
  if (!v || typeof v !== 'object') return undefined;
  const c = v as Record<string, unknown>;
  const name = str(c.name);
  if (!name) return undefined;
  return str(c.id) ? { id: str(c.id), name } : { name };
}

/**
 * `review: { enabled: true, tag: 'consolacion' }` → `'consolacion'`. Apagado,
 * sin etiqueta o con forma rara → `undefined` (se ve todo el cantoral).
 */
function parseReviewTag(v: unknown): string | undefined {
  if (!v || typeof v !== 'object') return undefined;
  const r = v as Record<string, unknown>;
  if (r.enabled !== true) return undefined;
  const tag = str(r.tag);
  return tag ? slugifyTag(tag) || undefined : undefined;
}

/**
 * Lee lo que haya en `songs/cantoralConfig/data` sin fiarse: cualquier campo
 * raro cae a su valor por defecto. Nunca lanza.
 */
export function parseCantoralConfig(raw: unknown): CantoralConfig {
  if (!raw || typeof raw !== 'object') return DEFAULT_CANTORAL_CONFIG;
  const r = raw as Record<string, unknown>;
  const reactions = Array.isArray(r.reactions)
    ? r.reactions.map(str).filter((e): e is string => !!e)
    : [];
  const skips =
    typeof r.minAppVersionSkips === 'number' &&
    Number.isFinite(r.minAppVersionSkips) &&
    r.minAppVersionSkips >= 0
      ? Math.floor(r.minAppVersionSkips)
      : null;
  const vb =
    r.volumeButtons && typeof r.volumeButtons === 'object'
      ? (r.volumeButtons as Record<string, unknown>)
      : {};
  return {
    mode: r.mode === 'navidad' ? 'navidad' : 'normal',
    from: date(r.from),
    to: date(r.to),
    featuredCategory: str(r.featuredCategory),
    event: parseEvent(r.event),
    livePresets: parsePresets(r.livePresets) ?? DEFAULT_LIVE_PRESETS,
    reactions: reactions.length ? reactions.slice(0, 8) : DEFAULT_REACTIONS,
    maintenance: r.maintenance === true,
    maintenanceMessage: str(r.maintenanceMessage),
    minAppVersion: str(r.minAppVersion) ?? '0.0.0',
    minAppVersionSkips: skips,
    volumeButtons: {
      ios: vb.ios !== false,
      android: vb.android !== false,
    },
    techKeyHash: str(r.techKeyHash),
    editKeyHash: str(r.editKeyHash),
    publicFx: r.publicFx === 'on' || r.publicFx === 'off' ? r.publicFx : 'auto',
    reviewTag: parseReviewTag(r.review),
  };
}

/** `YYYY-MM-DD` de una fecha en hora local. */
export function localIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Modo que manda HOY: `navidad` solo dentro de `from`–`to` (si vienen). Fuera
 * de la ventana vuelve solo a `normal`, sin que nadie tenga que tocar nada.
 * Con el modo revisión encendido (`reviewTag`), siempre `normal`.
 */
export function effectiveMode(
  config: CantoralConfig,
  today: string,
): CantoralMode {
  if (config.mode !== 'navidad') return 'normal';
  // En revisión de tiendas no hay evento: sus bloques traen canciones de fuera.
  if (config.reviewTag) return 'normal';
  if (config.from && today < config.from) return 'normal';
  if (config.to && today > config.to) return 'normal';
  return 'navidad';
}
