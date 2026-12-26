/**
 * `CatalogStore`: el almacén único del cantoral en el dispositivo
 * (`02-datos-offline.md` §3). Las pantallas leen de aquí, nunca de Firebase.
 *
 *  - **Nunca vacío**: arranca con lo guardado o con la semilla del binario
 *    (lo más nuevo de los dos, nodo a nodo).
 *  - **De la web del editor** (`utils/webCatalog.ts`); si no contesta, de
 *    Firebase. La configuración se mira en los dos: vale la más nueva.
 *  - **Nunca re-baja** lo que ya tiene: de la web, solo las categorías que
 *    cambian; de Firebase, solo si el `updatedAt` es mayor.
 *  - **Escritura atómica**: `nuevo.json.tmp` → se relee y valida → el actual
 *    pasa a `anterior.json` → el temporal pasa a `actual.json` → `meta`. Un
 *    corte a mitad deja el catálogo anterior intacto.
 *  - **No se congela en directo** (D-21): un cantoral nuevo se aplica al
 *    momento; quien pinta una canción la repinta en el mismo sitio.
 *
 * Todo lo externo (disco, red, reloj, esperas, semilla) entra por
 * constructor: `__tests__/catalogStore.test.ts` lo prueba sin nada de eso.
 */
import { logger } from '@/utils/logger';
import type { SongsData } from '@/utils/filterSongsData';
import {
  isNewerNode,
  type WebIndex,
  type WebNode,
  type WebNodeName,
} from '@/utils/webCatalog';
import type { CatalogFiles } from './filesTypes';
import {
  countSongs,
  diffSongs,
  DATA_TIMEOUT_FACTOR,
  DOWNLOAD_TIMEOUT_MS,
  mergeNewest,
  parseCatalog,
  retryDelay,
  shouldCheck,
  shouldDownload,
  toMs,
  validateSongs,
} from './logic';
import {
  CATALOG_NODES,
  NODE_PATHS,
  type Catalog,
  type CatalogDiff,
  type CatalogMeta,
  type CatalogNode,
  type CatalogNodeName,
  type CatalogRemoteMeta,
} from './types';

const WEB_NODES: WebNodeName[] = ['songs', 'tags', 'packs'];

export const FILE_CURRENT = 'actual.json';
export const FILE_META = 'actual.meta.json';
export const FILE_PREVIOUS = 'anterior.json';
export const FILE_TMP = 'nuevo.json.tmp';

/** Lo que el almacén necesita de Firebase (o de un doble en los tests). */
export interface CatalogRemote {
  /** El valor de una ruta (`songs/updatedAt`, `songs/data`…); `null` si no hay. */
  read(path: string): Promise<unknown>;
}

/** La web del editor (`utils/webCatalog.ts`), o un doble en los tests. */
export interface CatalogWeb {
  index(version?: string): Promise<WebIndex>;
  node(
    index: WebIndex,
    name: WebNodeName,
    local?: CatalogNode,
  ): Promise<WebNode>;
}

export interface CatalogDeps {
  files: CatalogFiles;
  remote: CatalogRemote;
  /** Sin ella todo sale de Firebase. */
  web?: CatalogWeb;
  /** La semilla empaquetada (puede venir vacía en desarrollo). */
  seed: () => Catalog | null;
  now?: () => number;
  sleep?: (ms: number) => Promise<void>;
  timeoutMs?: number;
}

export interface CatalogState {
  catalog: Catalog | null;
  /** Ya se ha leído lo local (o la semilla): se puede pintar. */
  ready: boolean;
  /** Mirando la nube ahora mismo. */
  checking: boolean;
  /** La última vez que se miró la nube (con o sin éxito). */
  lastCheckAt: number | null;
  /** La última comprobación falló por red. */
  offline: boolean;
  /** Último cambio aplicado (para el aviso discreto). */
  lastDiff: CatalogDiff | null;
  /** Sube en cada cambio: sirve de clave para memorizar. */
  version: number;
}

export type RefreshResult =
  | { status: 'skipped' }
  | { status: 'unchanged' }
  | { status: 'updated'; nodes: CatalogNodeName[]; diff: CatalogDiff | null }
  | { status: 'rejected'; reason: string }
  | { status: 'offline' };

class TimeoutError extends Error {
  constructor() {
    super('timeout');
    this.name = 'TimeoutError';
  }
}

/** Lo de la web y lo de Firebase, en un solo resultado. */
function joinResults(
  web: RefreshResult | null,
  rest: RefreshResult,
): RefreshResult {
  if (!web) return rest;
  if (web.status === 'updated' && rest.status === 'updated') {
    return { ...web, nodes: [...web.nodes, ...rest.nodes] };
  }
  return rest.status === 'updated' || web.status === 'unchanged' ? rest : web;
}

export class CatalogStore {
  private state: CatalogState = {
    catalog: null,
    ready: false,
    checking: false,
    lastCheckAt: null,
    offline: false,
    lastDiff: null,
    version: 0,
  };
  private listeners = new Set<() => void>();
  private initPromise: Promise<void> | null = null;
  private refreshPromise: Promise<RefreshResult> | null = null;
  /** Los catálogos nuevos se guardan en fila (`apply`). */
  private applying: Promise<unknown> = Promise.resolve();
  /** Fecha del último cantoral de la nube rechazado: ese no se reintenta. */
  private rejectedSongsAt: number | null = null;
  /** Lo mismo con el de la web, por su huella. */
  private rejectedHuella: string | null = null;
  private readonly deps: Required<Omit<CatalogDeps, 'web'>> &
    Pick<CatalogDeps, 'web'>;

  constructor(deps: CatalogDeps) {
    this.deps = {
      now: () => Date.now(),
      sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
      timeoutMs: DOWNLOAD_TIMEOUT_MS,
      ...deps,
    };
  }

  getState = (): CatalogState => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  private set(patch: Partial<CatalogState>) {
    this.state = { ...this.state, ...patch, version: this.state.version + 1 };
    this.listeners.forEach((l) => l());
  }

  /** Lee lo guardado y la semilla. Idempotente: se puede llamar mil veces. */
  init(): Promise<void> {
    if (!this.initPromise) this.initPromise = this.load();
    return this.initPromise;
  }

  private async readCatalogFile(name: string): Promise<Catalog | null> {
    try {
      return parseCatalog(await this.deps.files.read(name));
    } catch (e) {
      logger.warn(`[catálogo] no se pudo leer ${name}`, e);
      return null;
    }
  }

  private async load(): Promise<void> {
    // El actual; si se cortó justo entre quitarlo y poner el nuevo, el
    // temporal (ya validado antes de moverlo) o el anterior.
    let local = await this.readCatalogFile(FILE_CURRENT);
    if (!local) local = await this.readCatalogFile(FILE_TMP);
    if (!local) local = await this.readCatalogFile(FILE_PREVIOUS);
    let seed: Catalog | null = null;
    try {
      seed = this.deps.seed();
    } catch (e) {
      logger.warn('[catálogo] semilla ilegible', e);
    }
    const catalog = mergeNewest(local, seed);
    const fromSeed =
      !!catalog?.songs &&
      catalog.songs === seed?.songs &&
      catalog.songs !== local?.songs;
    this.set({ catalog, ready: true });
    // La primera vez (o con una semilla más nueva que lo guardado) se copia
    // al disco, para no depender del binario la próxima vez.
    if (catalog && (fromSeed || !local)) {
      await this.persist(catalog, fromSeed ? 'seed' : 'local').catch((e) =>
        logger.warn('[catálogo] no se pudo guardar la semilla', e),
      );
    }
  }

  /** Escritura atómica (ver cabecera). Lanza si algo falla: lo de antes queda. */
  private async persist(
    catalog: Catalog,
    source: CatalogMeta['source'],
  ): Promise<void> {
    const { files } = this.deps;
    const text = JSON.stringify(catalog);
    await files.write(FILE_TMP, text);
    const back = parseCatalog(await files.read(FILE_TMP));
    if (!back) throw new Error('el temporal no se relee');
    const current = await files.read(FILE_CURRENT);
    if (current !== null) await files.move(FILE_CURRENT, FILE_PREVIOUS);
    await files.move(FILE_TMP, FILE_CURRENT);
    const meta: CatalogMeta = {
      songsUpdatedAt: catalog.songs?.updatedAt ?? 0,
      count: countSongs(catalog.songs?.data),
      savedAt: this.deps.now(),
      source,
    };
    await files.write(FILE_META, JSON.stringify(meta));
  }

  private async withTimeout<T>(p: Promise<T>, ms: number): Promise<T> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new TimeoutError()), ms);
    });
    try {
      return await Promise.race([p, timeout]);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  /**
   * Lee una ruta con tiempo máximo y reintentos con espera creciente.
   *
   * `heavy` (los `/data`): más tiempo y, si se agota, no se reintenta. Una
   * lectura de Firebase no se puede cancelar: con cobertura mala, cada
   * reintento bajaba el cantoral entero OTRA vez encima del que aún venía.
   */
  private async readRemote(path: string, heavy = false): Promise<unknown> {
    const ms = this.deps.timeoutMs * (heavy ? DATA_TIMEOUT_FACTOR : 1);
    for (let attempt = 0; ; attempt += 1) {
      try {
        return await this.withTimeout(this.deps.remote.read(path), ms);
      } catch (e) {
        if (heavy && e instanceof TimeoutError) throw e;
        const delay = retryDelay(attempt);
        if (delay === null) throw e;
        await this.deps.sleep(delay);
      }
    }
  }

  /**
   * Mira la nube y aplica lo que sea más nuevo. Como mucho cada 15 min salvo
   * `force` (tirar para actualizar) o que la última vez no hubiera red. Nunca rechaza: devuelve qué pasó.
   */
  refresh(opts: { force?: boolean } = {}): Promise<RefreshResult> {
    if (this.refreshPromise) return this.refreshPromise;
    const now = this.deps.now();
    const again = opts.force || this.state.offline;
    if (!shouldCheck(this.state.lastCheckAt, now, again)) {
      return Promise.resolve({ status: 'skipped' });
    }
    this.refreshPromise = this.doRefresh(!!opts.force).finally(() => {
      this.refreshPromise = null;
    });
    return this.refreshPromise;
  }

  /**
   * Pregunta solo a la web (1 KB) y, si hay algo nuevo, lo baja YA, sin
   * esperar a los 15 min: una partitura que alguien añade la ven todos
   * enseguida. Con `version`, la que avisa Firebase (`watchRemoteSongs`) o en
   * la que ya está una canción recién guardada: si es la que hay, ni pregunta. Si no hay nada
   * nuevo no toca el estado: nadie se vuelve a pintar.
   */
  async checkWeb(version?: string): Promise<RefreshResult> {
    await this.init();
    if (!this.deps.web) return { status: 'skipped' };
    let index: WebIndex;
    try {
      index = await this.deps.web.index(version);
    } catch (e) {
      logger.info('[catálogo] la web del editor no contesta', e);
      return { status: 'offline' };
    }
    // Una vuelta en marcha pudo leer el índice de antes.
    await this.refreshPromise;
    // Si la última vez no hubo red, falta mirar lo demás (configuración…).
    if (this.state.offline) return this.refresh();
    if (!this.pendingFromWeb(index).length && !this.newConfig(index)) {
      return { status: 'unchanged' };
    }
    const result = await this.fromWeb(index, false).catch((e) => {
      logger.warn('[catálogo] a medio bajar de la web del editor', e);
      return null;
    });
    return result ?? { status: 'offline' };
  }

  private pendingFromWeb(index: WebIndex, force = false): WebNodeName[] {
    const current = this.state.catalog;
    return WEB_NODES.filter(
      (n) =>
        isNewerNode(current?.[n], index[n], true) &&
        // Uno rechazado no se vuelve a bajar hasta que publiquen otro (o
        // hasta que alguien tire para actualizar).
        (force || n !== 'songs' || index.songs.huella !== this.rejectedHuella),
    );
  }

  /** La configuración que trae el índice, si es más nueva que la de aquí. */
  private newConfig(index: WebIndex): CatalogNode | null {
    const { updatedAt, data } = index.cantoralConfig ?? {};
    if (!data || typeof data !== 'object') return null;
    return shouldDownload(this.state.catalog?.cantoralConfig, updatedAt)
      ? { updatedAt: toMs(updatedAt), data }
      : null;
  }

  /** Lo que haya cambiado en la web del editor. Lanza si no se puede bajar. */
  private async fromWeb(
    index: WebIndex,
    force: boolean,
  ): Promise<RefreshResult> {
    const { web } = this.deps;
    const next: Catalog = { v: 1 };
    const applied: CatalogNodeName[] = [];
    let rejected: string | null = null;
    const pending = this.pendingFromWeb(index, force);
    const nodes = await Promise.all(
      pending.map((n) => web!.node(index, n, this.state.catalog?.[n])),
    );
    pending.forEach((name, i) => {
      const node = nodes[i];
      if (name === 'songs') {
        const check = validateSongs(
          node.data,
          countSongs(this.state.catalog?.songs?.data),
        );
        if (!check.ok) {
          logger.warn(`[catálogo] cantoral rechazado: ${check.reason}`);
          this.rejectedHuella = node.huella;
          rejected = check.reason;
          return;
        }
      }
      (next as unknown as Record<string, unknown>)[name] = node;
      applied.push(name);
    });
    const config = this.newConfig(index);
    if (config) {
      next.cantoralConfig = config;
      applied.push('cantoralConfig');
    }
    if (applied.length) return this.apply(next, applied, 'cloud');
    return rejected
      ? { status: 'rejected', reason: rejected }
      : { status: 'unchanged' };
  }

  private async doRefresh(force: boolean): Promise<RefreshResult> {
    await this.init();
    this.set({ checking: true });
    // Las canciones primero, de la web y sin esperar a Firebase.
    let web: RefreshResult | null = null;
    if (this.deps.web) {
      try {
        web = await this.fromWeb(await this.deps.web.index(), force);
      } catch (e) {
        logger.warn('[catálogo] sin la web del editor: a Firebase', e);
      }
    }
    try {
      const rest = await this.fromFirebase(
        web ? ['cantoralConfig'] : [...CATALOG_NODES],
        force,
      );
      return joinResults(web, rest);
    } catch (e) {
      // Sin red (o la del sitio va lenta) no llega a Sentry: lo filtra
      // `utils/sentryFilter.ts`. El catálogo local sigue valiendo.
      logger.warn('[catálogo] sin conexión con la nube', e);
      this.set({ offline: true });
      return web?.status === 'updated' ? web : { status: 'offline' };
    } finally {
      this.set({ checking: false, lastCheckAt: this.deps.now() });
    }
  }

  private async fromFirebase(
    names: CatalogNodeName[],
    force: boolean,
  ): Promise<RefreshResult> {
    const current = this.state.catalog ?? { v: 1 as const };
    // Solo los `updatedAt` (bytes): lo que no ha cambiado no se baja.
    const dates = await Promise.all(
      names.map((n) => this.readRemote(`${NODE_PATHS[n]}/updatedAt`)),
    );
    const next: Catalog = { v: 1 };
    let rejected: string | null = null;
    const applied: CatalogNodeName[] = [];
    for (const [i, node] of names.entries()) {
      const date = dates[i];
      if (!shouldDownload(current[node], date)) continue;
      if (!force && node === 'songs' && toMs(date) === this.rejectedSongsAt)
        continue;
      const data = await this.readRemote(`${NODE_PATHS[node]}/data`, true);
      if (data === null || data === undefined) continue;
      if (node === 'songs') {
        const meta = (await this.readRemote('songs/meta').catch(
          () => null,
        )) as CatalogRemoteMeta | null;
        const check = validateSongs(
          data,
          countSongs(current.songs?.data),
          meta,
        );
        if (!check.ok) {
          logger.warn(`[catálogo] cantoral rechazado: ${check.reason}`);
          this.rejectedSongsAt = toMs(date);
          rejected = check.reason;
          // Los bloques y la configuración sí pueden entrar.
          continue;
        }
      }
      (next as unknown as Record<string, unknown>)[node] = {
        updatedAt: toMs(date),
        data,
      };
      applied.push(node);
    }
    this.set({ offline: false });
    if (applied.length) return this.apply(next, applied, 'cloud');
    return rejected
      ? { status: 'rejected', reason: rejected }
      : { status: 'unchanged' };
  }

  /**
   * Lo que hay AHORA con los nodos nuevos encima: mientras bajaban ha podido
   * llegar otra cosa por la wifi o editarse una canción aquí.
   */
  private withNodes(
    fresh: Catalog,
    nodes: CatalogNodeName[],
    source: CatalogMeta['source'],
  ): Catalog {
    const out: Catalog = { ...(this.state.catalog ?? { v: 1 as const }) };
    for (const node of nodes) {
      const n = fresh[node];
      if (n && isNewerNode(out[node], n, source === 'cloud'))
        (out as unknown as Record<string, unknown>)[node] = n;
    }
    return out;
  }

  /** De uno en uno: dos a la vez se pisarían el fichero temporal. */
  private apply(
    fresh: Catalog,
    nodes: CatalogNodeName[],
    source: CatalogMeta['source'],
  ): Promise<RefreshResult> {
    const mine = this.applying.then(() => this.applyNow(fresh, nodes, source));
    this.applying = mine.catch(() => undefined);
    return mine;
  }

  /** Guarda (atómico) y publica un catálogo nuevo; calcula qué cambió. */
  private async applyNow(
    fresh: Catalog,
    nodes: CatalogNodeName[],
    source: CatalogMeta['source'],
  ): Promise<RefreshResult> {
    const next = this.withNodes(fresh, nodes, source);
    const prev = this.state.catalog;
    const diff = nodes.includes('songs')
      ? diffSongs(prev?.songs?.data, next.songs?.data as SongsData | undefined)
      : null;
    try {
      await this.persist(next, source);
    } catch (e) {
      // Sin disco se sigue con el nuevo en memoria: mejor que nada.
      logger.warn('[catálogo] no se pudo guardar; queda en memoria', e);
    }
    this.set({
      catalog: this.withNodes(fresh, nodes, source),
      lastDiff: diff,
    });
    return { status: 'updated', nodes, diff };
  }

  /**
   * Un catálogo que llega por otro camino (el maestro o el equipo base por la
   * wifi del coro, `04` §5.6). Se aplica nodo a nodo solo si es más nuevo y
   * pasa la misma validación. Devuelve si cambió algo.
   */
  async applyExternal(incoming: Catalog): Promise<boolean> {
    await this.init();
    const current = this.state.catalog ?? { v: 1 as const };
    const next: Catalog = { v: 1 };
    const nodes: CatalogNodeName[] = [];
    for (const node of CATALOG_NODES) {
      const inc = incoming[node];
      if (!inc) continue;
      if (!isNewerNode(current[node], inc)) continue;
      if (node === 'songs') {
        const check = validateSongs(inc.data, countSongs(current.songs?.data));
        if (!check.ok) continue;
      }
      (next as unknown as Record<string, unknown>)[node] = inc;
      nodes.push(node);
    }
    if (!nodes.length) return false;
    await this.apply(next, nodes, 'local');
    return true;
  }

  /** Solo para tests: deja el catálogo tal cual, ya listo, sin disco ni red. */
  __setForTests(catalog: Catalog | null): void {
    this.initPromise = Promise.resolve();
    this.refreshPromise = null;
    this.set({
      catalog,
      ready: true,
      checking: false,
      offline: false,
      lastCheckAt: this.deps.now(),
      lastDiff: null,
    });
  }

  /**
   * Cambia `songs/data` en memoria YA (lo que uno mismo acaba de editar), sin
   * tocar `updatedAt`: en cuanto la nube publique la versión buena, manda ella.
   * Las categorías tocadas dejan de contar como bajadas, para que lo sean.
   */
  patchSongs(patch: (data: SongsData) => SongsData | undefined): void {
    const current = this.state.catalog;
    if (!current?.songs) return;
    const data = patch(current.songs.data);
    if (data === undefined) return;
    const { data: before, partes } = current.songs;
    const songs = { ...current.songs, data };
    if (partes) {
      songs.partes = Object.fromEntries(
        Object.entries(partes).filter(([k]) => data[k] === before[k]),
      );
    }
    this.set({ catalog: { ...current, songs } });
  }
}
