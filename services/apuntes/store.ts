/**
 * Almacén de apuntes (`05` §7): un fichero JSON por canción
 * (`apuntes/<categoría>~<fichero>.json`) más `capas.json` con las capas
 * escondidas. Se carga por canción al abrirla; en memoria, un índice.
 */
import type { CatalogFiles } from '@/services/catalog/filesTypes';
import { logger } from '@/utils/logger';
import {
  isShareable,
  parseApunte,
  songKey,
  type Apunte,
  type ApunteLayer,
  type ApunteSong,
} from './model';

export interface ApuntesState {
  /** Apuntes por canción (`songKey`), los cargados. */
  bySong: Record<string, Apunte[]>;
  /** Capas que este dispositivo NO quiere ver. */
  hidden: ApunteLayer[];
  version: number;
}

const LAYERS_FILE = 'capas.json';
/** Lo borrado aquí (id → versión borrada), para que no vuelva solo. */
const DELETED_FILE = 'borrados.json';
/** Cuántos borrados se recuerdan (los más recientes). */
export const MAX_DELETED = 500;

/** Nombre de fichero seguro para una canción. */
export function fileFor(song: ApunteSong): string {
  return `${encodeURIComponent(songKey(song)).replace(/%2F/gi, '~')}.json`;
}

export class ApuntesStore {
  private state: ApuntesState = { bySong: {}, hidden: [], version: 0 };
  private listeners = new Set<() => void>();
  private loading = new Map<string, Promise<Apunte[]>>();
  private layersLoaded: Promise<void> | null = null;
  private deleted: Record<string, number> | null = null;
  private deletedLoaded: Promise<Record<string, number>> | null = null;

  constructor(private readonly files: CatalogFiles) {}

  getState = (): ApuntesState => this.state;

  subscribe = (l: () => void): (() => void) => {
    this.listeners.add(l);
    return () => {
      this.listeners.delete(l);
    };
  };

  private set(patch: Partial<ApuntesState>) {
    this.state = { ...this.state, ...patch, version: this.state.version + 1 };
    this.listeners.forEach((l) => l());
  }

  /** Lo de una canción (lo cargado; vacío si aún no). */
  get(song: ApunteSong): Apunte[] {
    return this.state.bySong[songKey(song)] ?? [];
  }

  /** Carga los apuntes de una canción (una vez) y las capas. */
  load(song: ApunteSong): Promise<Apunte[]> {
    void this.loadLayers();
    const key = songKey(song);
    if (this.state.bySong[key]) return Promise.resolve(this.state.bySong[key]);
    let p = this.loading.get(key);
    if (!p) {
      p = this.files
        .read(fileFor(song))
        .then((text) => {
          const list = text ? this.parseList(text) : [];
          // Si mientras tanto se añadió algo, se juntan.
          const now = this.state.bySong[key] ?? [];
          const merged = mergeById(list, now);
          this.set({ bySong: { ...this.state.bySong, [key]: merged } });
          return merged;
        })
        .catch((e) => {
          logger.warn('[apuntes] leer', e);
          return [];
        });
      this.loading.set(key, p);
    }
    return p;
  }

  private parseList(text: string): Apunte[] {
    try {
      const raw = JSON.parse(text) as unknown;
      const arr = Array.isArray(raw) ? raw : [];
      return arr
        .map((r) => {
          const a = parseApunte(r);
          if (a && (r as Apunte).orphan) a.orphan = true;
          return a;
        })
        .filter((a): a is Apunte => !!a);
    } catch {
      return [];
    }
  }

  private persist(song: ApunteSong) {
    const list = this.get(song);
    const name = fileFor(song);
    const op = list.length
      ? this.files.write(name, JSON.stringify(list))
      : this.files.remove(name);
    op.catch((e) => logger.warn('[apuntes] guardar', e));
  }

  /** Sustituye los de una canción (p. ej. tras recolocarlos). */
  replace(song: ApunteSong, list: Apunte[]): void {
    const key = songKey(song);
    this.set({ bySong: { ...this.state.bySong, [key]: list } });
    this.persist(song);
  }

  upsert(a: Apunte): void {
    const list = this.get(a.song);
    const i = list.findIndex((x) => x.id === a.id);
    const next =
      i >= 0 ? list.map((x) => (x.id === a.id ? a : x)) : [...list, a];
    this.replace(a.song, next);
  }

  remove(song: ApunteSong, id: string): void {
    const list = this.get(song);
    const gone = list.find((x) => x.id === id);
    if (gone && isShareable(gone)) this.markDeleted({ [id]: gone.updatedAt });
    this.replace(
      song,
      list.filter((x) => x.id !== id),
    );
  }

  /**
   * Apuntes que llegan de fuera (repertorio importado, directo): entra lo
   * nuevo y lo más reciente por `id`; si ya está igual o más nuevo, no se
   * toca nada (sin repintar). Nunca entran los de «Solo yo» ajenos ni lo que
   * este aparato borró (esa versión o una anterior).
   */
  async importMany(list: Apunte[]): Promise<number> {
    const gone = await this.loadDeleted();
    const bySong = new Map<string, Apunte[]>();
    for (const a of list) {
      if (a.layer === 'yo') continue;
      if ((gone[a.id] ?? -1) >= a.updatedAt) continue;
      const k = songKey(a.song);
      bySong.set(k, [...(bySong.get(k) ?? []), a]);
    }
    let n = 0;
    for (const items of bySong.values()) {
      const song = items[0].song;
      await this.load(song);
      const byId = new Map(this.get(song).map((a) => [a.id, a] as const));
      let changed = false;
      for (const a of items) {
        const prev = byId.get(a.id);
        if (prev && prev.updatedAt >= a.updatedAt) continue;
        if (!prev) n++;
        byId.set(a.id, a);
        changed = true;
      }
      if (changed) this.replace(song, [...byId.values()]);
    }
    return n;
  }

  /**
   * Borra apuntes de varias canciones (los que quien dirige borró en un
   * directo, `09` §6). Carga antes cada canción: borrar sobre lo no cargado
   * dejaría el fichero vacío. Solo lo compartible: uno pasado a «Solo yo»
   * también sale del directo (`apunteBaja`), y a quien dirige le volvía
   * su propia baja y se lo borraba del aparato (revisión, 10/12/2026).
   */
  async removeMany(list: { song: ApunteSong; id: string }[]): Promise<number> {
    const bySong = new Map<string, { song: ApunteSong; ids: Set<string> }>();
    for (const { song, id } of list) {
      const k = songKey(song);
      const e = bySong.get(k) ?? { song, ids: new Set<string>() };
      e.ids.add(id);
      bySong.set(k, e);
    }
    let n = 0;
    for (const { song, ids } of bySong.values()) {
      await this.load(song);
      const current = this.get(song);
      const next = current.filter((a) => !(ids.has(a.id) && isShareable(a)));
      if (next.length === current.length) continue;
      n += current.length - next.length;
      const gone: Record<string, number> = {};
      for (const a of current) {
        if (ids.has(a.id) && isShareable(a)) gone[a.id] = a.updatedAt;
      }
      this.markDeleted(gone);
      this.replace(song, next);
    }
    return n;
  }

  // ── Lo borrado (para que no vuelva de un directo o de un repertorio) ──

  /** Lo que este aparato borró: id → versión (`updatedAt`) borrada. */
  loadDeleted(): Promise<Record<string, number>> {
    if (!this.deletedLoaded) {
      this.deletedLoaded = this.files
        .read(DELETED_FILE)
        .then((text) => parseDeleted(text))
        .catch(() => ({}))
        .then((map) => {
          // Lo marcado mientras se leía también cuenta.
          addDeleted(map, this.deleted ?? {});
          this.deleted = map;
          return map;
        });
    }
    return this.deletedLoaded;
  }

  private markDeleted(entries: Record<string, number>): void {
    if (!Object.keys(entries).length) return;
    // Al momento en memoria (lo usa quien publica justo después)…
    addDeleted((this.deleted ??= {}), entries);
    // …y al disco cuando ya se ha leído lo de antes (si no, se perdería).
    void this.loadDeleted()
      .then((map) => {
        addDeleted(map, entries);
        capDeleted(map);
        return this.files.write(DELETED_FILE, JSON.stringify(map));
      })
      .catch((e) => logger.warn('[apuntes] borrados', e));
  }

  // ── Capas visibles ──
  private loadLayers(): Promise<void> {
    if (!this.layersLoaded) {
      this.layersLoaded = this.files
        .read(LAYERS_FILE)
        .then((text) => {
          if (!text) return;
          const raw = JSON.parse(text) as unknown;
          if (Array.isArray(raw)) {
            this.set({
              hidden: raw.filter(
                (x): x is ApunteLayer => typeof x === 'string',
              ),
            });
          }
        })
        .catch(() => {});
    }
    return this.layersLoaded;
  }

  setHidden(hidden: ApunteLayer[]): void {
    this.set({ hidden });
    this.files
      .write(LAYERS_FILE, JSON.stringify(hidden))
      .catch((e) => logger.warn('[apuntes] capas', e));
  }
}

/** Junta dos listas por `id`: gana el `updatedAt` mayor. */
export function mergeById(a: Apunte[], b: Apunte[]): Apunte[] {
  const map = new Map<string, Apunte>();
  for (const x of [...a, ...b]) {
    const prev = map.get(x.id);
    if (!prev || x.updatedAt >= prev.updatedAt) map.set(x.id, x);
  }
  return [...map.values()];
}

/** `borrados.json` → id → versión borrada (lo que no tenga forma, fuera). */
export function parseDeleted(text: string | null): Record<string, number> {
  if (!text) return {};
  try {
    const raw = JSON.parse(text) as unknown;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
    const out: Record<string, number> = {};
    for (const [id, at] of Object.entries(raw as Record<string, unknown>)) {
      if (typeof at === 'number' && Number.isFinite(at)) out[id] = at;
    }
    return out;
  } catch {
    return {};
  }
}

function addDeleted(
  map: Record<string, number>,
  entries: Record<string, number>,
): void {
  for (const [id, at] of Object.entries(entries)) {
    map[id] = Math.max(map[id] ?? 0, at);
  }
}

/** Deja solo los `MAX_DELETED` borrados más recientes (en el sitio). */
export function capDeleted(map: Record<string, number>): void {
  const ids = Object.keys(map);
  if (ids.length <= MAX_DELETED) return;
  ids
    .sort((a, b) => map[a] - map[b])
    .slice(0, ids.length - MAX_DELETED)
    .forEach((id) => delete map[id]);
}
