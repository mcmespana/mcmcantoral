/**
 * Lógica PURA del pedal (`04-directo.md` §8): de una tecla o de un cambio de
 * volumen a una acción de paso de página. Sin React ni módulos nativos, para
 * poder probarla entera (`__tests__/pedalKeys.test.ts`). El hook `usePedal`
 * solo la enchufa a `expo-key-event` y a `react-native-volume-manager`.
 */

/**
 * - `next`/`prev`: página siguiente/anterior; al final de la canción, la
 *   siguiente canción (eso lo decide la pantalla, no esta lógica).
 * - `nextSong`/`prevSong`: pulsación larga, salta de canción directamente.
 */
export type PedalAction = 'next' | 'prev' | 'nextSong' | 'prevSong';

export type PedalPlatform = 'ios' | 'android' | 'web';

/** Pulsación larga por defecto (ms) y sus límites en Ajustes. */
export const DEFAULT_LONG_PRESS_MS = 600;
export const MIN_LONG_PRESS_MS = 300;
export const MAX_LONG_PRESS_MS = 1500;

/** Códigos «web» (`KeyboardEvent.code`) → acción. Todas las teclas comunes. */
const KEY_ACTIONS: Record<string, 'next' | 'prev'> = {
  ArrowRight: 'next',
  ArrowDown: 'next',
  PageDown: 'next',
  Space: 'next',
  Enter: 'next',
  NumpadEnter: 'next',
  ArrowLeft: 'prev',
  ArrowUp: 'prev',
  PageUp: 'prev',
};

/**
 * Códigos que `expo-key-event` deja SIN traducir (devuelve el número tal cual
 * si no está en su tabla). Por plataforma: HID de iOS (`pressesBegan`) y
 * `KeyEvent` de Android. Es la red de seguridad de `normalizeKeyCode`.
 */
const RAW_CODES: Record<'ios' | 'android', Record<string, string>> = {
  ios: {
    '79': 'ArrowRight',
    '80': 'ArrowLeft',
    '81': 'ArrowDown',
    '82': 'ArrowUp',
    '78': 'PageDown',
    '75': 'PageUp',
    '44': 'Space',
    '40': 'Enter',
    '88': 'NumpadEnter',
  },
  android: {
    '22': 'ArrowRight',
    '21': 'ArrowLeft',
    '20': 'ArrowDown',
    '19': 'ArrowUp',
    '93': 'PageDown',
    '92': 'PageUp',
    '62': 'Space',
    '66': 'Enter',
    '160': 'NumpadEnter',
  },
  // En web no hay códigos numéricos: `code` ya viene como texto.
};

/** Nombres antiguos o de `KeyboardEvent.key` que llegan como «código». */
const ALIASES: Record<string, string> = {
  Right: 'ArrowRight',
  Left: 'ArrowLeft',
  Down: 'ArrowDown',
  Up: 'ArrowUp',
  Spacebar: 'Space',
  ' ': 'Space',
  Return: 'Enter',
  DpadRight: 'ArrowRight',
  DpadLeft: 'ArrowLeft',
  DpadDown: 'ArrowDown',
  DpadUp: 'ArrowUp',
  DpadCenter: 'Enter',
};

/**
 * Deja el código de una tecla en el vocabulario web (`ArrowRight`, `PageDown`,
 * `Space`, `Enter`…), venga de iOS, Android o web. Lo desconocido pasa tal
 * cual (no es ninguna acción, pero sirve para depurar).
 */
export function normalizeKeyCode(
  key: string | null | undefined,
  platform: PedalPlatform = 'web',
): string {
  if (key == null) return '';
  const raw = String(key);
  if (platform !== 'web' && /^\d+$/.test(raw)) {
    return RAW_CODES[platform][raw] ?? raw;
  }
  return ALIASES[raw] ?? raw;
}

/** La acción corta de una tecla, o `null` si no es del pedal. */
export function keyToAction(
  key: string | null | undefined,
  platform: PedalPlatform = 'web',
): 'next' | 'prev' | null {
  return KEY_ACTIONS[normalizeKeyCode(key, platform)] ?? null;
}

/** La versión «salto de canción» de una acción corta. */
export function longVariant(action: 'next' | 'prev'): 'nextSong' | 'prevSong' {
  return action === 'next' ? 'nextSong' : 'prevSong';
}

/** Acota la pulsación larga al rango admitido (valores raros → por defecto). */
export function clampLongPressMs(ms: unknown): number {
  if (typeof ms !== 'number' || !Number.isFinite(ms))
    return DEFAULT_LONG_PRESS_MS;
  return Math.min(
    MAX_LONG_PRESS_MS,
    Math.max(MIN_LONG_PRESS_MS, Math.round(ms)),
  );
}

/** Texto corto de una acción, para «Pulsa el pedal para probar». */
export const PEDAL_ACTION_LABEL: Record<PedalAction, string> = {
  next: 'Siguiente',
  prev: 'Anterior',
  nextSong: 'Canción siguiente',
  prevSong: 'Canción anterior',
};

// ── Pulsación corta / larga ────────────────────────────────────────────────

export interface PedalGestureOptions {
  /** Umbral de pulsación larga en ms (se lee en cada pulsación). */
  longPressMs: () => number;
  onAction: (action: PedalAction) => void;
  /** Inyectables para probar sin reloj real. */
  setTimer?: (fn: () => void, ms: number) => unknown;
  clearTimer?: (id: unknown) => void;
  now?: () => number;
}

/**
 * Repeticiones del teclado con la tecla abajo: la primera llega tras el
 * retardo del sistema (≤ ~0,6 s) y las demás, seguidas. Una «repetición»
 * que llega más tarde no lo es: es otra pulsación cuya suelta se perdió (la
 * hoja de iPadOS marca así la siguiente pulsación si no vio soltarse la
 * anterior). Sin este tope, el pedal se quedaba mudo para siempre con dos
 * pulsaciones muy seguidas (usuario, 19/12/2026).
 */
export const REPEAT_FIRST_MS = 1000;
export const REPEAT_NEXT_MS = 600;

export interface PedalGesture {
  /**
   * Tecla pulsada (código ya normalizado). `repeat` = repetición del teclado
   * con la tecla aún abajo (Android y la web lo saben; iOS no repite): se
   * ignora. Una pulsación NUEVA con otra aún «abajo» es que se perdió la
   * suelta de aquella (el foco se fue a otra vista): la vieja se da por
   * soltada y la nueva cuenta. Antes se descartaba, y una sola suelta
   * perdida dejaba el pedal mudo hasta salir de la pantalla (iPad con un
   * iRig BlueTurn, 19/12/2026).
   */
  press: (code: string, repeat?: boolean) => void;
  /** Tecla soltada. */
  release: (code: string) => void;
  /** Descarta lo pendiente (al perder el foco o desactivar). */
  cancel: () => void;
  /** Cambia el umbral y/o el receptor sin perder la pulsación en curso. */
  update: (
    next: Partial<Pick<PedalGestureOptions, 'longPressMs' | 'onAction'>>,
  ) => void;
}

/**
 * Máquina de pulsación corta/larga. Si la tecla se suelta antes del umbral
 * sale la acción corta (al soltar); si se mantiene hasta el umbral sale la
 * larga (`nextSong`/`prevSong`) y al soltar ya no sale nada más. Con umbral
 * ≤ 0 no hay pulsación larga y la corta sale al pulsar.
 *
 * Solo hay una tecla activa a la vez (un pedal no manda dos teclas juntas):
 * una pulsación nueva sin soltar la anterior cierra la anterior (su acción
 * corta, si no había salido la larga) y empieza la nueva.
 */
export function createPedalGesture(initial: PedalGestureOptions): PedalGesture {
  const opts = { ...initial };
  const setTimer = opts.setTimer ?? ((fn, ms) => setTimeout(fn, ms));
  const clearTimer =
    opts.clearTimer ??
    ((id) => clearTimeout(id as ReturnType<typeof setTimeout>));
  const now = opts.now ?? (() => Date.now());

  let active: {
    code: string;
    short: 'next' | 'prev';
    fired: boolean;
    timer: unknown;
    /** Última vez que llegó (pulsación o repetición) y cuántas repeticiones. */
    lastAt: number;
    repeats: number;
  } | null = null;

  const clear = () => {
    if (active?.timer != null) clearTimer(active.timer);
    active = null;
  };

  return {
    press(code, repeat = false) {
      const short = keyToAction(code);
      if (!short) return;
      const t = now();
      if (active) {
        if (repeat && active.code === code) {
          // La misma tecla, aún abajo… si llega a su ritmo.
          const limit = active.repeats > 0 ? REPEAT_NEXT_MS : REPEAT_FIRST_MS;
          if (t - active.lastAt <= limit) {
            active.lastAt = t;
            active.repeats += 1;
            return;
          }
        }
        // Se perdió la suelta de la anterior: se da por soltada.
        const prev = active;
        clear();
        if (!prev.fired) opts.onAction(prev.short);
      }
      const ms = opts.longPressMs();
      if (!(ms > 0)) {
        opts.onAction(short);
        // Marcamos la tecla como «usada» para ignorar repeticiones hasta soltar.
        active = {
          code,
          short,
          fired: true,
          timer: null,
          lastAt: t,
          repeats: 0,
        };
        return;
      }
      const state = {
        code,
        short,
        fired: false,
        timer: null as unknown,
        lastAt: t,
        repeats: 0,
      };
      state.timer = setTimer(() => {
        if (active !== state) return;
        state.fired = true;
        state.timer = null;
        opts.onAction(longVariant(short));
      }, ms);
      active = state;
    },
    release(code) {
      if (!active || active.code !== code) return;
      const { short, fired } = active;
      clear();
      if (!fired) opts.onAction(short);
    },
    cancel: clear,
    update(next) {
      if (next.longPressMs) opts.longPressMs = next.longPressMs;
      if (next.onAction) opts.onAction = next.onAction;
    },
  };
}

// ── Fin de la canción: pulsar otra vez para cambiar ────────────────────────

/** Tiempo para la segunda pulsación que cambia de canción (ms). */
export const EDGE_CONFIRM_MS = 4000;

export interface EdgeConfirm {
  /**
   * El pedal llegó al final (o al principio) de la canción. `'arm'` = primera
   * vez: avisar «pulsa otra vez»; `'go'` = segunda en el mismo sentido y a
   * tiempo: cambiar de canción.
   */
  hit: (dir: 1 | -1) => 'arm' | 'go';
  /** Un paso del pedal: si va en el otro sentido, la espera se anula. */
  step: (dir: 1 | -1) => void;
  /** Olvida la espera (otra canción, otra pantalla). */
  reset: () => void;
}

/**
 * Pasar de canción con el pedal pide dos pulsaciones al llegar al borde: con
 * la canción entera en pantalla una sola pulsación la cambiaba sin aviso (o
 * desplazaba un poco y nada más), y en directo cambiar de canción la publica
 * a todo el coro (usuario, 19/12/2026). La pulsación larga sigue saltando de
 * canción directamente.
 */
export function createEdgeConfirm(
  now: () => number = () => Date.now(),
  windowMs: number = EDGE_CONFIRM_MS,
): EdgeConfirm {
  let armed: { dir: 1 | -1; at: number } | null = null;
  return {
    hit(dir) {
      const t = now();
      if (armed && armed.dir === dir && t - armed.at <= windowMs) {
        armed = null;
        return 'go';
      }
      armed = { dir, at: t };
      return 'arm';
    },
    step(dir) {
      if (armed && armed.dir !== dir) armed = null;
    },
    reset() {
      armed = null;
    },
  };
}

/** Lo que se le dice a quien pisa el pedal en el borde de la canción. */
export function edgeHint(dir: 1 | -1, canGo: boolean): string {
  if (!canGo)
    return dir > 0 ? 'No hay canción siguiente' : 'No hay canción anterior';
  return dir > 0
    ? 'Pulsa otra vez para pasar a la siguiente canción'
    : 'Pulsa otra vez para volver a la canción anterior';
}

// ── Botones de volumen como pedal ──────────────────────────────────────────

/** Escala a la que se re-centra el volumen tras cada pulsación. */
export const VOLUME_CENTER = 0.5;
/** Cambio mínimo para considerar que hubo pulsación (los pasos son ≥ 1/16). */
export const VOLUME_EPSILON = 0.02;

export interface VolumeGestureOptions {
  /** Pone el volumen del sistema (0-1) sin sonido ni indicador. */
  setVolume: (value: number) => void;
  center?: number;
  epsilon?: number;
}

export interface VolumeGesture {
  /** Un cambio de volumen que avisa el sistema. Devuelve la acción o `null`. */
  onVolume: (volume: number) => 'next' | 'prev' | null;
  /** Deja el volumen a media escala (al activar). El cambio propio se ignora. */
  recenter: () => void;
}

/**
 * Subir = `next`, bajar = `prev`, deduciéndolo de la DIRECCIÓN del cambio.
 *
 * - Tras cada pulsación se vuelve a media escala: en iOS solo llegan
 *   *cambios*, y con el volumen al tope «subir» no cambiaría nada (ni al
 *   mínimo «bajar»). Re-centrando, los dos sentidos siempre tienen margen.
 * - El propio re-centrado también dispara un cambio de volumen: se ignora el
 *   primer evento que cae en el centro. Una pulsación real nunca cae ahí
 *   (desde 0,5 el salto mínimo es 1/16).
 */
export function createVolumeGesture(opts: VolumeGestureOptions): VolumeGesture {
  const center = opts.center ?? VOLUME_CENTER;
  const eps = opts.epsilon ?? VOLUME_EPSILON;
  let last: number | null = null;

  const recenter = () => {
    last = center;
    opts.setVolume(center);
  };

  return {
    recenter,
    onVolume(volume) {
      if (!Number.isFinite(volume)) return null;
      if (Math.abs(volume - center) <= eps) {
        // El eco de nuestro re-centrado (o el usuario ya estaba en el centro).
        last = volume;
        return null;
      }
      // Cualquier otra cosa es una pulsación (si el eco del re-centrado no
      // llegó porque el volumen ya estaba centrado, no pasa nada).
      const from = last ?? center;
      const delta = volume - from;
      if (Math.abs(delta) <= eps) return null;
      const action = delta > 0 ? 'next' : 'prev';
      recenter();
      return action;
    },
  };
}

/** ¿Permite el interruptor remoto (D-17) los botones de volumen aquí? */
export function volumeAllowedRemotely(
  config: { volumeButtons: { ios: boolean; android: boolean } },
  platform: PedalPlatform,
): boolean {
  if (platform === 'ios') return config.volumeButtons.ios;
  if (platform === 'android') return config.volumeButtons.android;
  return false;
}
