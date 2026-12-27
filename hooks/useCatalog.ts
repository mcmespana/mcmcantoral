/**
 * Lectura del catálogo offline desde las pantallas (`services/catalog/`).
 *
 * Sustituye a `useFirebaseData('songs', …)`: los datos salen SIEMPRE del
 * dispositivo (lo guardado o la semilla) y la nube solo añade. La forma que
 * devuelve es la misma que la de antes (`data`, `loading`, `offline`,
 * `refresh`) para no reescribir las pantallas.
 */
import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react';
import { catalogStore, type CatalogState } from '@/services/catalog';
import { publishedPacks } from '@/services/repertorios/eventCopy';
import { eventPacksStore } from '@/services/eventPacks';
import {
  filterByReviewTag,
  filterSongsData,
  preferMarkup,
  type SongsData,
} from '@/utils/filterSongsData';
import {
  DEFAULT_CANTORAL_CONFIG,
  effectiveMode,
  localIsoDate,
  parseCantoralConfig,
  type CantoralConfig,
  type CantoralMode,
} from '@/utils/cantoralConfig';

/** El estado entero del catálogo (se re-pinta con cada cambio). */
export function useCatalogState(): CatalogState {
  return useSyncExternalStore(
    catalogStore.subscribe,
    catalogStore.getState,
    catalogStore.getState,
  );
}

interface NodeResult<T> {
  data: T | null;
  /** Aún no se ha leído ni lo local ni la semilla. */
  loading: boolean;
  /** La última comprobación con la nube falló por red. */
  offline: boolean;
  /** Tirar para actualizar: mira la nube ya (sin esperar a los 15 min). */
  refresh: () => Promise<void>;
}

function useRefresh() {
  return useCallback(async () => {
    await catalogStore.refresh({ force: true });
  }, []);
}

/**
 * `songs/data`. Por defecto sin borradores ni pendientes (`filterSongsData`);
 * con `{ raw: true }`, tal cual (el editor y «Tu selección» lo necesitan).
 */
export function useCatalogSongs(
  opts: { raw?: boolean } = {},
): NodeResult<SongsData> {
  const state = useCatalogState();
  const refresh = useRefresh();
  const stored = state.catalog?.songs?.data ?? null;
  // Modo revisión (editor, Ajustes → App MCM Cantoral): solo las de una etiqueta,
  // también en bruto, para que no se cuele nada por ningún sitio.
  const reviewTag = useCatalogConfig().reviewTag;
  // La versión CON marcado (2ª voz…) donde la haya: esta app sí lo pinta.
  const raw = useMemo(
    () => filterByReviewTag(preferMarkup(stored), reviewTag),
    [stored, reviewTag],
  );
  const data = useMemo(
    () => (opts.raw ? raw : filterSongsData(raw)),
    [raw, opts.raw],
  );
  return { data, loading: !state.ready, offline: state.offline, refresh };
}

/** `songs/tags/data` (catálogo de etiquetas, opcional). */
export function useCatalogTags(): unknown {
  const state = useCatalogState();
  return state.catalog?.tags?.data ?? null;
}

/** `songs/packs/data` (bloques de villancicos y demás). */
export function useCatalogPacks(): unknown {
  const state = useCatalogState();
  const config = useCatalogConfig();
  // Los que se han publicado desde la app en el coro del evento (`12` §8):
  // se suman aquí para que todas las pantallas (y el directo) los vean igual.
  const choirId = config.reviewTag ? undefined : config.event?.choir?.id;
  const published = useSyncExternalStore(
    eventPacksStore.subscribe,
    eventPacksStore.getState,
    eventPacksStore.getState,
  );
  useEffect(() => {
    if (choirId) eventPacksStore.watch(choirId);
  }, [choirId]);
  const packs = state.catalog?.packs?.data ?? null;
  return useMemo(
    () =>
      choirId && published.choirId === choirId
        ? publishedPacks(
            packs as Record<string, unknown> | null,
            published.packs,
          )
        : packs,
    [packs, published, choirId],
  );
}

/** `songs/cantoralConfig` ya leído, con el modo que manda hoy. */
export function useCatalogConfig(): CantoralConfig & {
  effectiveMode: CantoralMode;
} {
  const state = useCatalogState();
  const raw = state.catalog?.cantoralConfig?.data;
  // Con la app abierta de un día para otro, el modo cambia con la fecha.
  const today = localIsoDate(new Date());
  return useMemo(() => {
    const config = raw ? parseCantoralConfig(raw) : DEFAULT_CANTORAL_CONFIG;
    return { ...config, effectiveMode: effectiveMode(config, today) };
  }, [raw, today]);
}
