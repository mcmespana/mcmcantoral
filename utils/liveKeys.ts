/**
 * ¿Qué vale como clave de un directo (`choirSessions/<clave>`)?
 *
 *  - Un código de 4 cifras (directo suelto, `utils/playlistCodes.ts`).
 *  - Un id de coro (`consolacion-castellon-4f2a`, `utils/choirIds.ts`).
 *  - La clave con nombre de un evento, la que pone el editor en
 *    `songs/cantoralConfig` → `event.liveKey` (`vs26`, `vs-26`, `ensayos_2026`).
 *
 * Las tres caben en una: letras y cifras, con guiones o guiones bajos solo
 * entre medias, de 3 a 48 caracteres; si son solo cifras, exactamente las del
 * código (un `12345` no es nada). Es una clave válida de Realtime Database
 * (sin `. $ # [ ] /`). Antes solo se aceptaban las dos primeras y la del
 * evento `vs26` (sin guion) no dejaba ni dirigir ni seguir (18/12/2026).
 *
 * Y la clave que el panel pone en el evento vale SIEMPRE (`trustLiveKey`, la
 * llama `utils/cantoralConfig.ts` al leer la configuración), con la única
 * condición de que sea una clave de Realtime Database: una regla de aquí que
 * no coincida con la del panel no puede volver a dejar el evento sin directo.
 * El editor valida con esta misma regla (`mcmapp-cantoral:editor/src/motor/navidad.ts`).
 *
 * Lógica pura: `__tests__/liveKeys.test.ts`.
 */
import { isValidCode } from '@/utils/playlistCodes';

const NAMED_KEY = /^[A-Za-z0-9]+([-_][A-Za-z0-9]+)*$/;

/**
 * ¿Se puede usar tal cual como un trozo de ruta de Realtime Database? (Sin
 * `. $ # [ ] /`, sin espacios ni caracteres de control, y no larguísima.)
 */
export function isSafeDbKey(key: unknown): key is string {
  if (typeof key !== 'string' || key.length === 0 || key.length > 128) {
    return false;
  }
  if (/[.$#[\]/\s]/.test(key)) return false;
  for (let i = 0; i < key.length; i++) {
    const c = key.charCodeAt(i);
    if (c < 32 || c === 127) return false;
  }
  return true;
}

/** Claves de evento que llegan de la configuración (`songs/cantoralConfig`). */
const trusted = new Set<string>();

/**
 * La clave del directo del evento, tal como la puso el panel: vale aunque no
 * siga la forma de arriba (solo tiene que ser una clave de Realtime
 * Database). Se llama al leer la configuración; devuelve si se aceptó.
 */
export function trustLiveKey(key: unknown): boolean {
  if (!isSafeDbKey(key)) return false;
  trusted.add(key);
  return true;
}

/** Solo para los tests. */
export function clearTrustedLiveKeys(): void {
  trusted.clear();
}

function isTrusted(key: string): boolean {
  return trusted.has(key);
}

/** ¿Es una clave con nombre (no un código de cifras)? */
export function isNamedLiveKey(key: unknown): key is string {
  if (typeof key !== 'string') return false;
  // La del evento, sea como sea (salvo que sea un código de 4 cifras: eso
  // sigue siendo un código, sin apuntes que guardar).
  if (isTrusted(key)) return !isValidCode(key);
  if (key.length < 3 || key.length > 48) return false;
  if (!NAMED_KEY.test(key)) return false;
  // Solo cifras, sin guion: eso es un código, y los códigos son de 4.
  return /[A-Za-z_-]/.test(key);
}

/** ¿Vale como clave de directo? */
export function isLiveKey(key: unknown): key is string {
  if (typeof key !== 'string') return false;
  return isValidCode(key) || isTrusted(key) || isNamedLiveKey(key);
}
