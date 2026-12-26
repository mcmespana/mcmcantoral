/**
 * Almacén de repertorios: un fichero por repertorio (`repertorios/<id>.json`)
 * y un índice (`repertorios/indice.json`) con el orden y cuál está activo
 * (`02-datos-offline.md` §5). El activo es el que editan las pantallas de
 * siempre («Tu selección»): `SelectedSongsContext` lo lee y lo escribe.
 *
 * La primera vez migra la selección de MCM App (`@mcm_playlist_v2`) a un
 * repertorio, para que nadie pierda lo que tenía.
 *
 * **Activo ≠ destino del «+»** (`12-playlists-y-eventos.md` §4). El activo es
 * lo que se toca (puede ser la copia de trabajo de un repertorio de evento,
 * `isEventCopy`); el destino (`playlistId`) es la última PLAYLIST que se ha
 * usado, y es adonde van las canciones del «+». Así, tras ensayar «Mañana 1»,
 * lo que añades para la misa de mañana no acaba dentro del bloque.
 *
 * Disco y reloj por constructor (`__tests__/repertoriosStore.test.ts`).
 */
import { logger } from '@/utils/logger';
import type { CatalogFiles } from '@/services/catalog/filesTypes';
import { playlistSignature } from '@/utils/playlistSync';
import { withTitles } from './merge';
import {
  duplicate as duplicateModel,
  isPlaylist,
  isSong,
  newRepertorio,
  toSelection,
  type Repertorio,
} from './model';
import { cloudState, shareRev } from './share';

/** El nombre de la playlist que la app crea sola. */
export const DEFAULT_PLAYLIST_NAME = 'Mi playlist';

const INDEX = 'indice.json';

interface StoredIndex {
  v: 1;
  ids: string[];
  activeId: string | null;
  /** La playlist adonde va el «+» (desde el 11/12/2026; antes, el activo). */
  playlistId?: string | null;
}

export interface RepertoriosState {
  ready: boolean;
  /** Los del dispositivo, en su orden (el primero, el más reciente). */
  list: Repertorio[];
  activeId: string | null;
  /** La playlist adonde van las canciones del «+» (`getPlaylist`). */
  playlistId: string | null;
  version: number;
}

export interface RepertoriosDeps {
  files: CatalogFiles;
  now?: () => number;
  /** Lo que había en MCM App, para migrarlo la primera vez. */
  legacy?: () => Promise<Repertorio | null>;
  /** El título del cantoral: cada lista se guarda con los suyos. */
  titleOf?: (filename: string) => string | undefined;
  /** La canción con su fichero de hoy (el mismo objeto si no ha cambiado). */
  current?: <T extends { filename: string; category?: string }>(ref: T) => T;
}

const fileOf = (id: string) => `${id.replace(/[^a-zA-Z0-9_-]/g, '_')}.json`;

export class RepertoriosStore {
  private state: RepertoriosState = {
    ready: false,
    list: [],
    activeId: null,
    playlistId: null,
    version: 0,
  };
  private listeners = new Set<() => void>();
  private initPromise: Promise<void> | null = null;
  private writes: Promise<void> = Promise.resolve();
  /** Algo no se ha podido guardar: el disco no tiene lo que se ve. */
  private unsaved = false;
  private readonly deps: Required<Pick<RepertoriosDeps, 'files' | 'now'>> &
    RepertoriosDeps;

  constructor(deps: RepertoriosDeps) {
    this.deps = { now: () => Date.now(), ...deps };
  }

  getState = (): RepertoriosState => this.state;

  subscribe = (l: () => void): (() => void) => {
    this.listeners.add(l);
    return () => {
      this.listeners.delete(l);
    };
  };

  private set(patch: Partial<RepertoriosState>) {
    this.state = { ...this.state, ...patch, version: this.state.version + 1 };
    this.listeners.forEach((l) => l());
  }

  /**
   * Con los ficheros y los títulos de hoy (una lista que no cambia, la misma).
   */
  private titled(rep: Repertorio): Repertorio {
    const { titleOf } = this.deps;
    const current = this.placed(rep);
    const items = titleOf ? withTitles(current.items, titleOf) : current.items;
    return items === current.items ? current : { ...current, items };
  }

  /** Las canciones que cambiaron de número o de categoría, en su sitio. */
  private placed(rep: Repertorio): Repertorio {
    const { current } = this.deps;
    if (!current) return rep;
    const items = rep.items.map((it) => (isSong(it) ? current(it) : it));
    if (items.every((it, i) => it === rep.items[i])) return rep;
    const next = { ...rep, items };
    // La que estaba al día con la nube lo sigue estando.
    if (!rep.link || cloudState(rep) !== 'synced') return next;
    return {
      ...next,
      link: {
        ...rep.link,
        signature: playlistSignature(toSelection(next)),
        ...(rep.link.rev && { rev: shareRev(next) }),
      },
    };
  }

  /**
   * El cantoral ha cambiado: cada lista sigue a sus canciones. Al reordenar
   * una categoría cambian de fichero, y sin esto desaparecían de la lista. No
   * es una edición de nadie: la fecha de la lista se queda como estaba.
   */
  async relocate(): Promise<void> {
    await this.init();
    const list = this.state.list.map((r) => this.placed(r));
    const moved = list.filter((r, i) => r !== this.state.list[i]);
    if (!moved.length) return;
    this.set({ list });
    await Promise.all(moved.map((r) => this.persistOne(r)));
  }

  init(): Promise<void> {
    if (!this.initPromise)
      this.initPromise = this.load().then(() =>
        this.deps.files.watch?.(() => void this.syncTabs()),
      );
    return this.initPromise;
  }

  /**
   * Otra pestaña ha guardado algo: entran sus listas y sus cambios. Si no,
   * lo siguiente que se guardase aquí escribiría el índice sin las suyas, o
   * una lista tal como era antes. Lo activo es de cada pestaña.
   */
  private syncTabs(): Promise<void> {
    return this.enqueue(async () => {
      // Con algo de aquí sin guardar, lo que se ve vale más que el disco.
      if (this.unsaved) return;
      const before = this.state;
      const raw = await this.deps.files.read(INDEX);
      if (!raw) return;
      const list: Repertorio[] = [];
      for (const id of (JSON.parse(raw) as StoredIndex).ids) {
        const rep = await this.readOne(fileOf(id));
        const mine = this.get(id);
        const same = mine && JSON.stringify(mine) === JSON.stringify(rep);
        if (rep) list.push(same ? mine : rep);
      }
      // Mientras se leía se ha tocado algo aquí: otra vez, tras guardarlo.
      if (this.state !== before) return void this.syncTabs();
      if (
        !list.length ||
        (list.length === before.list.length &&
          list.every((r, i) => r === before.list[i]))
      )
        return;
      const activeId = list.some((r) => r.id === before.activeId)
        ? before.activeId
        : (list.find(isPlaylist) ?? list[0]).id;
      const playlistId = this.pickPlaylist(list, before.playlistId, activeId);
      this.set({ list, activeId, playlistId });
    });
  }

  private async load(): Promise<void> {
    const { files } = this.deps;
    let rebuilt = false;
    let index: StoredIndex | null = null;
    try {
      const raw = await files.read(INDEX);
      index = raw ? (JSON.parse(raw) as StoredIndex) : null;
    } catch (e) {
      logger.warn('[repertorios] índice ilegible', e);
    }
    const list: Repertorio[] = [];
    if (index) {
      for (const id of index.ids ?? []) {
        const rep = await this.readOne(fileOf(id));
        if (rep) list.push(rep);
      }
    } else {
      // Sin índice (la app se cerró mientras se escribía), las listas siguen
      // en sus ficheros: se rehace con ellos en vez de empezar de cero.
      const own = new Set(this.state.list.map((r) => r.id));
      const found = (await this.readAll()).filter((r) => !own.has(r.id));
      if (found.length) {
        list.push(...found);
        index = { v: 1, ids: [], activeId: found[0].id };
        rebuilt = true;
      }
    }
    // Lo que ha entrado mientras se leía el disco (un `.mcm` que abre la app).
    const early = this.state;
    list.unshift(...early.list);
    let activeId = early.activeId ?? index?.activeId ?? null;
    if (!index) {
      // Primera vez: lo de MCM App (o uno vacío) pasa a ser la playlist activa.
      const legacy = (await this.deps.legacy?.().catch(() => null)) ?? null;
      const first =
        legacy ?? newRepertorio(DEFAULT_PLAYLIST_NAME, this.deps.now());
      if (legacy || !list.some(isPlaylist)) list.push(first);
      activeId ??= first.id;
      const playlistId = this.pickPlaylist(list, early.playlistId, activeId);
      this.set({ list, activeId, playlistId, ready: true });
      this.persistAll();
      return;
    }
    // Las copias GUARDADAS de un bloque (antes de 11/12/2026 se quedaban con
    // `source: pack`) son playlists: se sueltan del bloque. La copia de
    // trabajo de cada bloque se distingue por su id (`b…`, `activate`).
    const migrated: Repertorio[] = [];
    for (let i = 0; i < list.length; i++) {
      const r = list[i];
      if (r.source?.kind === 'pack' && !r.readOnly && !r.id.startsWith('b')) {
        const { source: _s, ...rest } = r;
        list[i] = rest;
        migrated.push(rest);
      }
    }
    if (activeId && !list.some((r) => r.id === activeId)) {
      activeId = list[0]?.id ?? null;
    }
    const playlistId = this.pickPlaylist(
      list,
      early.playlistId ?? index.playlistId,
      activeId,
    );
    this.set({ list, activeId, playlistId, ready: true });
    migrated.forEach((r) => void this.persistOne(r));
    if (
      rebuilt ||
      early.list.length ||
      playlistId !== (index.playlistId ?? null)
    )
      void this.persistIndex();
  }

  /**
   * Una lista del disco. Si se cortó justo entre quitar la vieja y poner la
   * nueva (`persistOne`), la nueva está entera en el temporal.
   */
  private async readOne(name: string): Promise<Repertorio | null> {
    for (const file of [name, `${name}.tmp`]) {
      try {
        const raw = await this.deps.files.read(file);
        if (!raw) continue;
        const rep = JSON.parse(raw) as Repertorio | null;
        if (rep?.id && Array.isArray(rep.items)) return rep;
      } catch (e) {
        logger.warn(`[repertorios] ${file} ilegible`, e);
      }
    }
    return null;
  }

  /** Todas las listas que hay en el disco, la más reciente primero. */
  private async readAll(): Promise<Repertorio[]> {
    let names: string[] = [];
    try {
      names = (await this.deps.files.list()) ?? [];
    } catch (e) {
      logger.warn('[repertorios] no se pudo mirar qué listas hay', e);
    }
    const lists = new Set(
      names
        .map((n) => n.replace(/\.tmp$/, ''))
        .filter((n) => n.endsWith('.json') && n !== INDEX),
    );
    const out: Repertorio[] = [];
    for (const name of lists) {
      const rep = await this.readOne(name);
      if (rep) out.push(rep);
    }
    return out.sort((a, b) => (b.updatedAt ?? 0) - (a.updatedAt ?? 0));
  }

  /** La playlist destino: la guardada si sigue siendo una, la activa o la primera. */
  private pickPlaylist(
    list: Repertorio[],
    stored: string | null | undefined,
    activeId: string | null,
  ): string | null {
    const ok = (id: string | null | undefined) =>
      !!id && list.some((r) => r.id === id && isPlaylist(r));
    if (ok(stored)) return stored!;
    if (ok(activeId)) return activeId;
    return list.find(isPlaylist)?.id ?? null;
  }

  /** Escrituras en cola: nunca dos a la vez sobre el mismo fichero. */
  private enqueue(job: () => Promise<void>) {
    this.writes = this.writes.then(job).catch((e) => {
      this.unsaved = true;
      logger.warn('[repertorios] no se pudo guardar', e);
    });
    return this.writes;
  }

  private persistIndex() {
    // Sin haber leído las que hay, el índice las borraría: lo guarda `load`.
    if (!this.state.ready) return this.init();
    const index: StoredIndex = {
      v: 1,
      ids: this.state.list.map((r) => r.id),
      activeId: this.state.activeId,
      playlistId: this.state.playlistId,
    };
    return this.enqueue(() =>
      this.deps.files.write(INDEX, JSON.stringify(index)),
    );
  }

  private persistOne(rep: Repertorio) {
    return this.enqueue(async () => {
      const name = fileOf(rep.id);
      await this.deps.files.write(`${name}.tmp`, JSON.stringify(rep));
      await this.deps.files.move(`${name}.tmp`, name);
    });
  }

  private persistAll() {
    this.state.list.forEach((r) => void this.persistOne(r));
    return this.persistIndex();
  }

  /** Espera a que se haya guardado todo (tests y al salir). */
  flush(): Promise<void> {
    return this.writes;
  }

  get(id: string | null): Repertorio | undefined {
    return id ? this.state.list.find((r) => r.id === id) : undefined;
  }

  getActive(): Repertorio | undefined {
    return this.get(this.state.activeId);
  }

  /** La playlist adonde van las canciones del «+» (puede no haber ninguna). */
  getPlaylist(): Repertorio | undefined {
    const rep = this.get(this.state.playlistId);
    return rep && isPlaylist(rep) ? rep : undefined;
  }

  /**
   * La playlist destino; si no hay ninguna, crea una («Mi playlist») SIN
   * tocar lo activo: quien está tocando un bloque sigue con él.
   */
  ensurePlaylist(name: string = DEFAULT_PLAYLIST_NAME): Repertorio {
    return (
      this.getPlaylist() ?? this.create(name, { activate: false, target: true })
    );
  }

  /** Cambia la playlist destino del «+» sin tocar lo activo. */
  setPlaylist(id: string): void {
    const rep = this.get(id);
    if (!rep || !isPlaylist(rep) || this.state.playlistId === id) return;
    this.set({ playlistId: id });
    void this.persistIndex();
  }

  /**
   * Crea uno (vacío o a partir de otro) y lo deja el primero; de serie,
   * activo. Una playlist activa (o con `target`) pasa a ser el destino del «+».
   */
  create(
    nameOrRep: string | Repertorio,
    opts: { activate?: boolean; target?: boolean } = { activate: true },
  ): Repertorio {
    const now = this.deps.now();
    const rep = this.titled(
      typeof nameOrRep === 'string'
        ? newRepertorio(nameOrRep, now)
        : { ...nameOrRep, readOnly: undefined, updatedAt: now },
    );
    const list = [rep, ...this.state.list.filter((r) => r.id !== rep.id)];
    const activate = opts.activate !== false;
    this.set({
      list,
      activeId: activate ? rep.id : this.state.activeId,
      playlistId:
        isPlaylist(rep) && (activate || opts.target)
          ? rep.id
          : this.state.playlistId,
    });
    void this.persistOne(rep);
    void this.persistIndex();
    return rep;
  }

  /** Copia editable (de un bloque del cantoral, por ejemplo). */
  duplicate(rep: Repertorio): Repertorio {
    return this.create(duplicateModel(rep, this.deps.now()));
  }

  update(id: string, fn: (rep: Repertorio) => Repertorio): void {
    const current = this.get(id);
    if (!current || current.readOnly) return;
    const edited = fn(current);
    // Sin cambios no se escribe (ni se avisa a nadie).
    if (edited === current) return;
    const next = this.titled({ ...edited, id, updatedAt: this.deps.now() });
    this.set({
      list: this.state.list.map((r) => (r.id === id ? next : r)),
    });
    void this.persistOne(next);
  }

  rename(id: string, name: string): void {
    const clean = name.trim();
    if (!clean) return;
    this.update(id, (r) => ({ ...r, name: clean }));
  }

  setActive(id: string): void {
    const rep = this.get(id);
    if (!rep) return;
    // Activar una playlist (tocarla, editarla) la deja de destino del «+».
    const playlistId = isPlaylist(rep) ? id : this.state.playlistId;
    if (this.state.activeId === id && this.state.playlistId === playlistId) {
      return;
    }
    this.set({ activeId: id, playlistId });
    void this.persistIndex();
  }

  remove(id: string): void {
    const list = this.state.list.filter((r) => r.id !== id);
    let activeId = this.state.activeId;
    if (activeId === id) {
      activeId = (list.find(isPlaylist) ?? list[0])?.id ?? null;
    }
    if (!list.some(isPlaylist)) {
      // Siempre queda una playlist donde ir añadiendo canciones.
      const empty = newRepertorio(DEFAULT_PLAYLIST_NAME, this.deps.now());
      list.unshift(empty);
      if (!activeId || activeId === id) activeId = empty.id;
      void this.persistOne(empty);
    }
    const playlistId = this.pickPlaylist(
      list,
      this.state.playlistId === id ? null : this.state.playlistId,
      activeId,
    );
    this.set({ list, activeId, playlistId });
    void this.enqueue(() => this.deps.files.remove(fileOf(id)));
    void this.persistIndex();
  }

  /** Solo para tests: vuelve a empezar (con otro disco si se da). */
  __reset(files?: CatalogFiles): void {
    if (files) (this.deps as { files: CatalogFiles }).files = files;
    this.initPromise = null;
    this.unsaved = false;
    this.writes = Promise.resolve();
    this.state = {
      ready: false,
      list: [],
      activeId: null,
      playlistId: null,
      version: 0,
    };
    this.listeners.forEach((l) => l());
  }
}
