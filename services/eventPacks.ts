/**
 * Repertorios de evento publicados desde la app
 * (`docs/planes/fork-cantoral/12-playlists-y-eventos.md` §8).
 *
 * Los de siempre los publica el admin del cantoral en `songs/packs`, donde la
 * app no puede escribir. Los que se convierten desde una playlist van al coro
 * del evento, `choirs/<id>/repertorios`, con el MISMO formato: `useCatalogPacks`
 * los suma y el resto de la app no nota la diferencia. Se guarda una copia en
 * el dispositivo para que salgan también sin red.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  removeChoirRepertorio,
  setChoirRepertorio,
  subscribeChoirRepertorios,
} from '@/services/choirDirectoryService';
import { logger } from '@/utils/logger';

export interface EventPacksState {
  choirId: string | null;
  packs: Record<string, unknown>;
}

/** Sin red, Firebase no contesta nunca: el cambio se queda en su cola. */
const WRITE_TIMEOUT_MS = 12_000;
const cacheKey = (choirId: string) => `@event_packs_v1:${choirId}`;

let state: EventPacksState = { choirId: null, packs: {} };
let unsub: (() => void) | null = null;
const listeners = new Set<() => void>();

function set(next: EventPacksState) {
  state = next;
  listeners.forEach((l) => l());
}

/** Empieza a escuchar un coro (idempotente; el último pedido manda). */
function watch(choirId: string): void {
  if (state.choirId === choirId) return;
  unsub?.();
  unsub = null;
  set({ choirId, packs: {} });
  let fromCloud = false;
  AsyncStorage.getItem(cacheKey(choirId))
    .then((raw) => {
      if (!raw || fromCloud || state.choirId !== choirId) return;
      set({ choirId, packs: JSON.parse(raw) });
    })
    .catch((e) => logger.warn('[eventPacks] copia local', e));
  try {
    unsub = subscribeChoirRepertorios(choirId, (packs) => {
      if (state.choirId !== choirId) return;
      fromCloud = true;
      set({ choirId, packs });
      AsyncStorage.setItem(cacheKey(choirId), JSON.stringify(packs)).catch(
        () => undefined,
      );
    });
  } catch (e) {
    logger.warn('[eventPacks] escuchar', e);
  }
}

export const eventPacksStore = {
  getState: (): EventPacksState => state,
  subscribe: (l: () => void): (() => void) => {
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  },
  watch,
};

/** `saved` = ya está en la nube; `queued` = saldrá cuando haya conexión. */
export type WriteResult = 'saved' | 'queued';

async function settle(write: Promise<void>): Promise<WriteResult> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<WriteResult>((resolve) => {
    timer = setTimeout(() => resolve('queued'), WRITE_TIMEOUT_MS);
  });
  try {
    return await Promise.race([write.then((): WriteResult => 'saved'), late]);
  } finally {
    clearTimeout(timer);
  }
}

/** `onSaved`: cuando llega de verdad a la nube, aunque sea más tarde. */
export function publishEventPack(
  choirId: string,
  id: string,
  pack: Record<string, unknown>,
  onSaved?: () => void,
): Promise<WriteResult> {
  const write = setChoirRepertorio(choirId, id, {
    ...pack,
    updatedAt: Date.now(),
  });
  if (onSaved) write.then(onSaved, () => undefined);
  return settle(write);
}

export const removeEventPack = (choirId: string, id: string) =>
  settle(removeChoirRepertorio(choirId, id));
