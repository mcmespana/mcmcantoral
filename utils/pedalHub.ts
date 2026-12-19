/**
 * Centralita del pedal (`04-directo.md` §8): un solo sitio que oye las
 * teclas y se las da a UNA pantalla, la última que lo pidió (`usePedal`).
 *
 * Por qué (iPad 7 con un iRig BlueTurn, 19/12/2026: el pedal valía una vez
 * por canción y luego se quedaba mudo hasta salir y volver a entrar):
 *
 * - **El foco se iba.** En iPadOS, tras la primera flecha la vista oculta de
 *   `expo-key-event` dejaba de tener el foco del teclado y se lo quedaba la
 *   hoja (un WebView). Ahora la hoja reenvía las suyas
 *   (`PEDAL_KEY_FORWARD_SCRIPT` → `emitPedalKey`) y, tras cada suelta, la
 *   vista oculta vuelve a pedir el foco (`regrab`).
 * - **La vista nativa es UNA para toda la app.** Cada `usePedal` la quitaba
 *   al desactivarse o desmontarse aunque otro la siguiera usando (y el hook
 *   de la librería, también al desmontar). Aquí se cuenta: se pone con el
 *   primero que escucha y se quita con el último. Se usa el módulo nativo
 *   directamente, sin el hook.
 * - **Todos oían todo.** Los `usePedal` desactivados (la pantalla de debajo
 *   de Ajustes o de la pantalla completa) también pasaban página. Ahora solo
 *   la de arriba de la pila.
 * - **Dos pulsaciones muy seguidas lo dejaban mudo otra vez** (19/12/2026):
 *   pedir el foco con la tecla aún abajo perdía su suelta. Ahora se espera a
 *   que se suelte, y un vigilante (`WATCHDOG_MS`) lo vuelve a pedir solo si
 *   el pedal lleva un rato callado: nada de salir y volver a entrar.
 */
import { AppState, Platform, TextInput } from 'react-native';
import { requireOptionalNativeModule } from 'expo';
import { logger } from '@/utils/logger';
import { normalizeKeyCode, type PedalPlatform } from '@/utils/pedalKeys';

export interface PedalKeyEvent {
  /** Código ya normalizado (`ArrowDown`, `PageDown`, `Space`…). */
  code: string;
  phase: 'press' | 'release';
  /** Repetición con la tecla aún abajo (solo lo sabe quien la manda). */
  repeat: boolean;
}

export interface PedalConsumer {
  onKey: (e: PedalKeyEvent) => void;
  /** Otra pantalla cogió el pedal por encima: soltar lo pendiente. */
  onYield?: () => void;
}

/** De dónde salen las teclas: la vista nativa (iOS/Android) o la ventana (web). */
export interface PedalKeySource {
  start: () => void;
  stop: () => void;
  subscribe: (onKey: (e: PedalKeyEvent) => void) => () => void;
}

const PLATFORM: PedalPlatform =
  Platform.OS === 'ios' || Platform.OS === 'android' ? Platform.OS : 'web';

/** Tras soltar, cuánto se espera para volver a pedir el foco (ms). */
export const REGRAB_DELAY_MS = 60;
/**
 * Cada cuánto el vigilante vuelve a pedir el foco mientras alguien escucha
 * (ms). Por si se fue sin que llegara ninguna tecla (otra vista, la hoja al
 * recargar): como mucho, ese rato sordo.
 */
export const WATCHDOG_MS = 2500;
/** El vigilante no toca nada si hubo una tecla hace menos de esto (ms). */
export const WATCHDOG_QUIET_MS = 800;
/** Una tecla «abajo» sin noticias desde hace esto se da por soltada (ms). */
export const HELD_STALE_MS = 2500;

type RawKey = { key?: string | number | null; repeat?: boolean } | null;
interface KeyEventModule {
  startListening: () => void;
  stopListening: () => void;
  addListener: (
    name: 'onKeyPress' | 'onKeyRelease',
    cb: (e: RawKey) => void,
  ) => { remove: () => void };
}

function nativeSource(platform: 'ios' | 'android'): PedalKeySource | null {
  const mod = requireOptionalNativeModule<KeyEventModule>('ExpoKeyEvent');
  if (!mod) return null;
  const map =
    (phase: PedalKeyEvent['phase'], onKey: (e: PedalKeyEvent) => void) =>
    (e: RawKey) =>
      onKey({
        code: normalizeKeyCode(e?.key == null ? '' : String(e.key), platform),
        phase,
        // iOS no repite teclas, y la librería marca «repetida» cualquier
        // pulsación de una tecla cuya suelta se perdió: ahí no vale.
        repeat: platform === 'android' && phase === 'press' && !!e?.repeat,
      });
  return {
    start: () => mod.startListening(),
    stop: () => mod.stopListening(),
    subscribe(onKey) {
      const a = mod.addListener('onKeyPress', map('press', onKey));
      const b = mod.addListener('onKeyRelease', map('release', onKey));
      return () => {
        a.remove();
        b.remove();
      };
    },
  };
}

function webSource(): PedalKeySource | null {
  if (typeof window === 'undefined' || !window.addEventListener) return null;
  let on = false;
  return {
    start: () => {
      on = true;
    },
    stop: () => {
      on = false;
    },
    subscribe(onKey) {
      const handler = (phase: PedalKeyEvent['phase']) => (e: KeyboardEvent) => {
        if (!on) return;
        onKey({
          code: normalizeKeyCode(e.code || e.key, 'web'),
          phase,
          repeat: phase === 'press' && e.repeat,
        });
      };
      const down = handler('press');
      const up = handler('release');
      window.addEventListener('keydown', down);
      window.addEventListener('keyup', up);
      return () => {
        window.removeEventListener('keydown', down);
        window.removeEventListener('keyup', up);
      };
    },
  };
}

// ── Estado ────────────────────────────────────────────────────────────────

/** `undefined` = aún sin crear; `null` = no hay (Expo Go, tests). */
let source: PedalKeySource | null | undefined;
let unsubscribe: (() => void) | null = null;
let listening = false;
let regrabTimer: ReturnType<typeof setTimeout> | null = null;
let watchdog: ReturnType<typeof setInterval> | null = null;
const stack: PedalConsumer[] = [];
/** Teclas abajo ahora mismo (código → última noticia) y la última tecla. */
const held = new Map<string, number>();
let lastKeyAt = 0;

function keyHeld(now = Date.now()): boolean {
  for (const [code, at] of held) {
    if (now - at > HELD_STALE_MS) held.delete(code);
    else return true;
  }
  return false;
}

/** ¿Se está escribiendo en un campo? Entonces el foco es suyo. */
function typing(): boolean {
  try {
    return TextInput.State?.currentlyFocusedInput?.() != null;
  } catch {
    return false;
  }
}

function getSource(): PedalKeySource | null {
  if (source === undefined) {
    try {
      source = PLATFORM === 'web' ? webSource() : nativeSource(PLATFORM);
    } catch (e) {
      logger.warn('Pedal: sin módulo de teclas', e);
      source = null;
    }
  }
  return source;
}

function safely(what: string, fn: () => void) {
  try {
    fn();
  } catch (e) {
    logger.warn(`Pedal: no se pudo ${what}`, e);
  }
}

function clearRegrab() {
  if (regrabTimer != null) clearTimeout(regrabTimer);
  regrabTimer = null;
}

function dispatch(e: PedalKeyEvent) {
  const t = Date.now();
  lastKeyAt = t;
  if (e.phase === 'press') held.set(e.code, t);
  else held.delete(e.code);
  const top = stack[stack.length - 1];
  if (!top) return;
  top.onKey(e);
  // Que la siguiente pulsación vuelva a llegar a la vista oculta, aunque el
  // sistema le haya dado el foco a otra vista (la hoja) con esta.
  if (e.phase === 'release') scheduleRegrab();
}

function startListening() {
  const src = getSource();
  if (!src) return;
  if (!unsubscribe) unsubscribe = src.subscribe(dispatch);
  if (listening) return;
  listening = true;
  safely('escuchar el teclado', src.start);
  startWatchdog();
}

function stopListening() {
  const src = getSource();
  clearRegrab();
  stopWatchdog();
  if (!src || !listening) return;
  listening = false;
  safely('dejar de escuchar el teclado', src.stop);
}

function startWatchdog() {
  if (PLATFORM === 'web' || watchdog != null) return;
  watchdog = setInterval(() => {
    if (!listening || regrabTimer != null) return;
    const app: unknown = AppState.currentState;
    if (typeof app === 'string' && app !== 'active') return;
    const t = Date.now();
    if (t - lastKeyAt < WATCHDOG_QUIET_MS || keyHeld(t) || typing()) return;
    regrabPedal();
  }, WATCHDOG_MS);
}

function stopWatchdog() {
  if (watchdog != null) clearInterval(watchdog);
  watchdog = null;
}

/**
 * Vuelve a poner la vista oculta, que así recupera el foco del teclado (lo
 * pierde con un campo de texto, un modal, una hoja o, en iPadOS, la propia
 * hoja de la canción). Sin nadie escuchando, nada.
 */
export function regrabPedal(): void {
  clearRegrab();
  const src = getSource();
  if (!src || !listening || PLATFORM === 'web') return;
  safely('volver a escuchar el teclado', () => {
    src.stop();
    src.start();
  });
}

/**
 * `regrabPedal` un momento después (y una sola vez si se piden varias). Con
 * una tecla abajo espera a que se suelte: cambiar el foco a media pulsación
 * perdía la suelta y el pedal se quedaba mudo.
 */
export function scheduleRegrab(ms = REGRAB_DELAY_MS): void {
  if (PLATFORM === 'web' || !listening) return;
  clearRegrab();
  regrabTimer = setTimeout(() => {
    regrabTimer = null;
    if (keyHeld()) scheduleRegrab(REGRAB_DELAY_MS);
    else regrabPedal();
  }, ms);
}

/**
 * Coge el pedal: desde ahora las teclas van a `consumer` (hasta que otro lo
 * coja por encima o lo suelte). Devuelve la función para soltarlo.
 */
export function acquirePedal(consumer: PedalConsumer): () => void {
  const prevTop = stack[stack.length - 1];
  const i = stack.indexOf(consumer);
  if (i >= 0) stack.splice(i, 1);
  stack.push(consumer);
  if (prevTop && prevTop !== consumer) prevTop.onYield?.();
  if (listening) scheduleRegrab(0);
  else startListening();
  return () => releasePedal(consumer);
}

function releasePedal(consumer: PedalConsumer) {
  const i = stack.indexOf(consumer);
  if (i < 0) return;
  const wasTop = i === stack.length - 1;
  stack.splice(i, 1);
  if (!stack.length) stopListening();
  // La de debajo vuelve a mandar: que el foco vuelva a la vista oculta.
  else if (wasTop) scheduleRegrab(0);
}

/** Una tecla que llega por otro camino (la hoja: `PEDAL_KEY_FORWARD_SCRIPT`). */
export function emitPedalKey(e: PedalKeyEvent): void {
  dispatch(e);
}

/**
 * Lee el mensaje `{ type: 'pedal-key' }` de la hoja. `null` si no lo es o
 * no trae una tecla.
 */
export function parseSheetPedalKey(data: unknown): PedalKeyEvent | null {
  if (!data || typeof data !== 'object') return null;
  const d = data as Record<string, unknown>;
  if (d.type !== 'pedal-key') return null;
  if (d.phase !== 'press' && d.phase !== 'release') return null;
  if (typeof d.code !== 'string' || !d.code) return null;
  return {
    code: normalizeKeyCode(d.code, 'web'),
    phase: d.phase,
    repeat: d.phase === 'press' && d.repeat === true,
  };
}

/** Solo para tests: otra fuente de teclas y la pila vacía. */
export function resetPedalHubForTests(
  next: PedalKeySource | null | undefined = undefined,
): void {
  clearRegrab();
  stopWatchdog();
  unsubscribe?.();
  unsubscribe = null;
  listening = false;
  stack.length = 0;
  held.clear();
  lastKeyAt = 0;
  source = next;
}
