/**
 * La nota **antes** del permiso de «Red local» de iOS (`04-directo.md` §5.4).
 *
 * iOS enseña su aviso la primera vez que la app busca o anuncia por la wifi
 * (Bonjour). Sin contexto, mucha gente le da a «No permitir» y luego la wifi
 * del coro no va. Por eso, en iOS, la primera vez se explica antes con una
 * pantalla nuestra; hasta que la persona dice «Continuar» (o empieza o se une
 * a un directo con la nota a la vista) no se busca por la wifi.
 *
 * Android no pregunta (hasta Android 17, `TODO.md`) y la web no tiene wifi
 * del coro: allí `ready` es siempre `true`.
 *
 * Se guarda en AsyncStorage (`localNetworkPrimer`) y se comparte entre todas
 * las hojas montadas a la vez.
 */
import { useCallback, useSyncExternalStore } from 'react';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { logger } from '@/utils/logger';

export const LOCAL_NETWORK_PRIMER_KEY = 'localNetworkPrimer';

/** ¿Hace falta la nota antes de usar la wifi del coro? */
export function localNetworkPrimerDue(
  os: string,
  stored: string | null,
): boolean {
  return os === 'ios' && stored !== '1';
}

type State = 'loading' | 'due' | 'done';
let state: State | null = null;
const listeners = new Set<(s: State) => void>();

function set(next: State) {
  state = next;
  listeners.forEach((l) => l(next));
}

function load() {
  if (state) return;
  if (!localNetworkPrimerDue(Platform.OS, null)) {
    state = 'done';
    return;
  }
  state = 'loading';
  AsyncStorage.getItem(LOCAL_NETWORK_PRIMER_KEY)
    .then((v) => set(localNetworkPrimerDue(Platform.OS, v) ? 'due' : 'done'))
    .catch((e) => {
      logger.warn('localNetworkPrimer: no se pudo leer', e);
      set('due');
    });
}

export function __resetLocalNetworkPrimer(): void {
  state = null;
  listeners.clear();
}

/** Ya explicado: se puede buscar por la wifi (y saldrá el aviso de iOS). */
export function acceptLocalNetworkPrimer(): void {
  if (state === 'done') return;
  set('done');
  AsyncStorage.setItem(LOCAL_NETWORK_PRIMER_KEY, '1').catch((e) =>
    logger.warn('localNetworkPrimer: no se pudo guardar', e),
  );
}

function subscribe(l: (s: State) => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

export function useLocalNetworkPrimer() {
  load();
  const s = useSyncExternalStore(
    subscribe,
    () => state ?? 'loading',
    () => 'done' as State,
  );
  const accept = useCallback(() => acceptLocalNetworkPrimer(), []);
  return {
    /** Se puede usar la wifi del coro sin que el aviso pille por sorpresa. */
    ready: s === 'done',
    /** Toca enseñar la nota (en iOS, la primera vez). */
    due: s === 'due',
    accept,
  };
}
