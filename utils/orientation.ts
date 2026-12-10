/**
 * El giro de pantalla. En el **iPhone y los móviles Android** la app va en
 * vertical, **menos dentro de una canción** (la letra, su pantalla completa)
 * y el **modo mando** del directo, que pueden girarse: en horizontal la letra
 * va más ancha y el mando se pone en dos columnas (usuario, 09/12/2026). El
 * iPad y las tabletas giran siempre, como antes.
 *
 * Cómo:
 *  - `app.json` deja todas las orientaciones (`orientation: default`) y el
 *    plugin de `expo-screen-orientation` arranca la app en vertical
 *    (`initialOrientation: PORTRAIT_UP`): nada gira antes de que corra el JS.
 *  - Cada pantalla que puede girar pide permiso (`allowRotation`, o el hook
 *    `useAllowRotation`) y lo suelta al irse. Mientras alguna lo tenga, el
 *    móvil gira libre; cuando ninguna, vuelve a vertical.
 *  - En una tableta no se bloquea nunca (`initOrientation` la desbloquea al
 *    arrancar, por si el plugin la dejó en vertical).
 *
 * Un binario sin el módulo nativo (OTA sobre una build vieja) no rompe: no
 * hace nada y la app sigue fija en vertical como estaba.
 */
import { Dimensions, Platform } from 'react-native';
import { logger } from '@/utils/logger';

type ScreenOrientationModule = typeof import('expo-screen-orientation');

let mod: ScreenOrientationModule | null | undefined;

/** El módulo nativo, o `null` (web, tests sin él o binario viejo). */
function screenOrientation(): ScreenOrientationModule | null {
  if (mod !== undefined) return mod;
  if (Platform.OS === 'web') return (mod = null);
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    mod = require('expo-screen-orientation') as ScreenOrientationModule;
  } catch {
    mod = null;
  }
  return mod;
}

/** Desde aquí (el lado corto, en pt) es una tableta: gira siempre. */
export const TABLET_MIN_SIDE = 600;

/** ¿Móvil (se bloquea en vertical) o tableta (gira siempre)? */
export function isPhoneForm(
  os: string,
  isPad: boolean,
  width: number,
  height: number,
): boolean {
  if (os === 'web') return false;
  if (os === 'ios') return !isPad;
  return Math.min(width, height) < TABLET_MIN_SIDE;
}

function isPhone(): boolean {
  const { width, height } = Dimensions.get('screen');
  return isPhoneForm(
    Platform.OS,
    Platform.OS === 'ios' && Platform.isPad,
    width,
    height,
  );
}

let holds = 0;

function apply() {
  const so = screenOrientation();
  if (!so || !isPhone()) return;
  const done =
    holds > 0 ? so.unlockAsync() : so.lockAsync(so.OrientationLock.PORTRAIT_UP);
  done.catch((e: unknown) => logger.warn('[orientation] no se pudo:', e));
}

/** Al arrancar: el móvil, en vertical; la tableta, libre. */
export function initOrientation() {
  const so = screenOrientation();
  if (!so) return;
  if (isPhone()) apply();
  else
    so.unlockAsync().catch((e: unknown) =>
      logger.warn('[orientation] no se pudo desbloquear:', e),
    );
}

/**
 * Deja girar el móvil hasta que se llame a lo que devuelve. Se pueden
 * solapar (la canción y el mando encima): gira mientras quede alguno.
 */
export function allowRotation(): () => void {
  holds += 1;
  apply();
  let released = false;
  return () => {
    if (released) return;
    released = true;
    holds = Math.max(0, holds - 1);
    apply();
  };
}

/** Solo para los tests. */
export function resetOrientationForTests(
  next?: ScreenOrientationModule | null,
) {
  mod = next;
  holds = 0;
}
