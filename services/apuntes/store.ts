/**
 * Almacén de apuntes (`05` §7): un fichero JSON por canción
 * (`apuntes/<categoría>~<fichero>.json`) más `capas.json` con las capas
 * escondidas. Se carga por canción al abrirla; en memoria, un índice.
 */
import type { CatalogFiles } from '@/services/catalog/filesTypes';
import { logger } from '@/utils/logger';
import { songSlug } from '@/utils/songRef';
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
  return fileForKey(songKey(song));
}

const fileForKey = (key: string) =>
  `${encodeURIComponent(key).replace(/%2F/gi, '~')}.json`;

/** La canción de un fichero de apuntes, o `null` si es otra cosa. */
function songOfFile(file: string): ApunteSong | null {
  if (!file.endsWith('.json')) return null;
  try {
    const key = decodeURIComponent(file.slice(0, -5).replace('~', '%2F'));
    const at = key.indexOf('/');
    if (at < 1) return null;
    const category = key.slice(0, at);
    return {
      category: category === '_' ? '' : category,
      filename: key.slice(at + 1),
    };
  } catch {
    return null;
  }
}

export class ApuntesStore {
  private state: ApuntesState = { bySong: {}, hidden: [], version: 0 };
  private listeners = new Set<() => void>();
  private loading = new Map<string, Promise<Apunte[]>>();
  /** Canciones cuyo fichero ya se ha leído (y juntado con lo de aquí). */
  private loaded = new Set<string>();
  /** Lo borrado de una canción antes de leer su fichero (por `songKey`). */
  private dropped = new Map<string, Set<string>>();
  private layersLoaded: Promise<void> | null = null;
  private deleted: Record<string, number> | null = null;
  private deletedLoaded: Promise<Record<string, number>> | null = null;
  private deletedRead = false;
  private writes: Promise<void> = Promise.resolve();
  /** Algo no se ha podido guardar: el disco no tiene lo que se ve. */
  private unsaved = false;
  private watching = false;

  constructor(
    private readonly files: CatalogFiles,
    /** La canción con su fichero de hoy (el mismo objeto si no ha cambiado). */
    private readonly current: <T extends ApunteSong>(song: T) => T = (s) => s,
  ) {}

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

  // ── Disco: de una en una, y nunca encima del bueno ──

  private enqueue(job: () => Promise<void>): Promise<void> {
    this.writes = this.writes.then(job).catch((e) => {
      this.unsaved = true;
      logger.warn('[apuntes] guardar', e);
    });
    return this.writes;
  }

  /**
   * Por un temporal: si la app se cierra a media escritura, el fichero de
   * antes sigue entero (antes quedaba cortado y se perdían los apuntes).
   */
  private save(name: string, value: unknown): Promise<void> {
    return this.enqueue(() => this.write(name, value));
  }

  private async write(name: string, value: unknown): Promise<void> {
    await this.files.write(`${name}.tmp`, JSON.stringify(value));
    await this.files.move(`${name}.tmp`, name);
  }

  /** Un fichero o, si se cortó al ponerlo, su temporal (si es JSON entero). */
  private async readText(name: string): Promise<string | null> {
    for (const file of [name, `${name}.tmp`]) {
      const text = await this.files.read(file);
      if (!text) continue;
      try {
        JSON.parse(text);
        return text;
      } catch (e) {
        logger.warn(`[apuntes] ${file} ilegible`, e);
      }
    }
    return null;
  }

  /** Espera a que se haya guardado todo (tests). */
  flush(): Promise<void> {
    return this.writes;
  }

  /**
   * Otra pestaña ha guardado algo: entran sus cambios. Si no, lo siguiente
   * que se apuntase aquí escribiría la canción tal como era antes.
   */
  private syncTabs(): Promise<void> {
    return this.enqueue(async () => {
      // Con algo de aquí sin guardar, lo que se ve vale más que el disco.
      if (this.unsaved) return;
      const before = this.state.bySong;
      const next = { ...before };
      let changed = false;
      for (const key of Object.keys(before)) {
        // Lo aún sin leer se junta al leerlo (`load`).
        if (!this.loaded.has(key)) continue;
        const list = parseList(await this.readText(fileForKey(key)));
        if (JSON.stringify(list) === JSON.stringify(before[key])) continue;
        next[key] = list;
        changed = true;
      }
      if (this.deletedLoaded) {
        const map = await this.deletedLoaded;
        addDeleted(map, parseDeleted(await this.readText(DELETED_FILE)));
      }
      // Mientras se leía se ha tocado algo aquí: otra vez, tras guardarlo.
      if (this.state.bySong !== before) return void this.syncTabs();
      if (changed) this.set({ bySong: next });
    });
  }

  /** Lo de una canción (lo cargado; vacío si aún no). */
  get(song: ApunteSong): Apunte[] {
    return this.state.bySong[songKey(song)] ?? [];
  }

  /** Carga los apuntes de una canción (una vez) y las capas. */
  load(song: ApunteSong): Promise<Apunte[]> {
    void this.loadLayers();
    if (!this.watching) {
      this.watching = true;
      this.files.watch?.(() => void this.syncTabs());
    }
    const key = songKey(song);
    if (this.loaded.has(key)) return Promise.resolve(this.get(song));
    let p = this.loading.get(key);
    if (!p) {
      p = this.readSong(song)
        .then((stored) => {
          // Si mientras tanto se añadió o se borró algo, cuenta.
          const dropped = this.dropped.get(key);
          const list = stored.filter((a) => !dropped?.has(a.id));
          const merged = mergeById(list, this.get(song));
          this.dropped.delete(key);
          this.loaded.add(key);
          this.set({ bySong: { ...this.state.bySong, [key]: merged } });
          return merged;
        })
        .catch((e) => {
          logger.warn('[apuntes] leer', e);
          // La próxima vez se vuelve a intentar.
          this.loading.delete(key);
          return this.get(song);
        });
      this.loading.set(key, p);
    }
    return p;
  }

  /**
   * Los de una canción. Si no tiene, puede que los tenga con el fichero de
   * antes (cambió de número o de categoría): pasan al de ahora.
   */
  private async readSong(song: ApunteSong): Promise<Apunte[]> {
    const text = await this.readText(fileFor(song));
    if (text) return parseList(text);
    const key = songKey(song);
    const slug = songSlug(song.filename);
    for (const file of await this.files.list()) {
      const old = songOfFile(file);
      if (!old || songSlug(old.filename) !== slug) continue;
      const now = this.current(old);
      if (now === old || songKey(now) !== key) continue;
      const list = parseList(await this.readText(file)).map((a) => ({
        ...a,
        song: { category: song.category, filename: song.filename },
      }));
      if (!list.length) continue;
      // El viejo se quita cuando el nuevo ya está entero en el disco.
      void this.enqueue(async () => {
        if (!(await this.files.read(fileFor(song))))
          await this.write(fileFor(song), list);
        await this.files.remove(file);
      });
      return list;
    }
    return [];
  }

  private persist(song: ApunteSong) {
    if (this.loaded.has(songKey(song))) {
      const list = this.get(song);
      void this.enqueue(() => this.writeSong(song, list));
      return;
    }
    // Sin haber leído lo de antes, escribir lo de ahora lo borraría.
    void this.enqueue(async () => {
      await this.load(song);
      if (!this.loaded.has(songKey(song))) {
        throw new Error('sin leer lo que había');
      }
      await this.writeSong(song, this.get(song));
    });
  }

  private async writeSong(song: ApunteSong, list: Apunte[]): Promise<void> {
    const name = fileFor(song);
    if (list.length) return this.write(name, list);
    await this.files.remove(`${name}.tmp`);
    await this.files.remove(name);
  }

  /** Sustituye los de una canción (p. ej. tras recolocarlos). */
  replace(song: ApunteSong, list: Apunte[]): void {
    const key = songKey(song);
    if (!this.loaded.has(key)) {
      const kept = new Set(list.map((a) => a.id));
      const gone = this.get(song).filter((a) => !kept.has(a.id));
      gone.forEach((a) => this.drop(key, a.id));
    }
    this.set({ bySong: { ...this.state.bySong, [key]: list } });
    this.persist(song);
  }

  private drop(key: string, id: string): void {
    const ids = this.dropped.get(key) ?? new Set<string>();
    this.dropped.set(key, ids.add(id));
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
    if (!this.loaded.has(songKey(song))) this.drop(songKey(song), id);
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
    for (const raw of list) {
      if (raw.layer === 'yo') continue;
      const song = this.current(raw.song);
      const a = song === raw.song ? raw : { ...raw, song };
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
    for (const { song: raw, id } of list) {
      const song = this.current(raw);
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
      this.deletedLoaded = this.readText(DELETED_FILE)
        .then((text) => {
          const map = parseDeleted(text);
          // Lo marcado mientras se leía también cuenta.
          addDeleted(map, this.deleted ?? {});
          this.deleted = map;
          this.deletedRead = true;
          return map;
        })
        .catch((e) => {
          logger.warn('[apuntes] leer borrados', e);
          // La próxima vez se vuelve a intentar.
          this.deletedLoaded = null;
          return (this.deleted ??= {});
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
        // Sin haber leído los de antes, guardar estos los borraría.
        if (!this.deletedRead) return undefined;
        return this.save(DELETED_FILE, map);
      })
      .catch((e) => logger.warn('[apuntes] borrados', e));
  }

  // ── Capas visibles ──
  private loadLayers(): Promise<void> {
    if (!this.layersLoaded) {
      this.layersLoaded = this.readText(LAYERS_FILE)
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
    void this.save(LAYERS_FILE, hidden);
  }
}

/** Lo de un fichero, validado (lo que no tenga forma de apunte, fuera). */
function parseList(text: string | null): Apunte[] {
  const raw = text ? (JSON.parse(text) as unknown) : null;
  return (Array.isArray(raw) ? raw : [])
    .map((r) => {
      const a = parseApunte(r);
      if (a && (r as Apunte).orphan) a.orphan = true;
      return a;
    })
    .filter((a): a is Apunte => !!a);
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
