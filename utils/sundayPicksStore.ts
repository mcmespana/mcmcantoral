/**
 * Lo elegido en «Canciones para esta semana», por fecha
 * (`@mcm_sunday_songs_v1`). Un almacén y no el estado de una pantalla: se
 * elige desde tres sitios (las casillas, el cantoral abierto para elegir y la
 * propia canción) y los tres tienen que ver lo mismo.
 *
 * Se lee una vez, podado a ±60 días, y se guarda tras cada cambio.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useSyncExternalStore } from 'react';
import { isoDateLocal } from '@/utils/liturgicalDay';
import { logger } from '@/utils/logger';
import {
  SUNDAY_PICKS_KEY,
  parseSundayPicks,
  pruneSundayPicks,
  type StoredSundayPicks,
} from '@/utils/sundaySongs';

interface State {
  /** Ya se ha leído lo guardado: antes no se pinta ni se escribe. */
  ready: boolean;
  all: StoredSundayPicks;
}

const EMPTY: State = { ready: false, all: {} };
let state = EMPTY;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

function set(next: State) {
  state = next;
  listeners.forEach((l) => l());
}

function save() {
  AsyncStorage.setItem(SUNDAY_PICKS_KEY, JSON.stringify(state.all)).catch((e) =>
    logger.warn('[sundaySongs] no se pudo guardar', e),
  );
}

async function load() {
  let all: StoredSundayPicks = {};
  try {
    const raw = await AsyncStorage.getItem(SUNDAY_PICKS_KEY);
    all = pruneSundayPicks(parseSundayPicks(raw), isoDateLocal());
  } catch (e) {
    logger.warn('[sundaySongs] no se pudo leer lo guardado', e);
  }
  set({ ready: true, all });
  save();
}

export function updateSundayPicks(
  change: (all: StoredSundayPicks) => StoredSundayPicks,
): void {
  if (!state.ready) return;
  const all = change(state.all);
  if (all === state.all) return;
  set({ ready: true, all });
  save();
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
const read = () => state;

export function useSundayPicksStore(): State {
  useEffect(() => {
    loading ??= load();
  }, []);
  return useSyncExternalStore(subscribe, read, read);
}

/** Solo tests: como si se acabara de abrir la app. */
export function __resetSundayPicks(): void {
  state = EMPTY;
  loading = null;
}
