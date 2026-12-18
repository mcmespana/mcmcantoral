/**
 * ¿Qué vale como clave de un directo (`choirSessions/<clave>`)?
 *
 *  - Un código de 4 cifras (directo suelto, `utils/playlistCodes.ts`).
 *  - Un id de coro (`consolacion-castellon-4f2a`, `utils/choirIds.ts`).
 *  - La clave con nombre de un evento, la que pone MCM Panel en
 *    `songs/cantoralConfig` → `event.liveKey` (`vs26`, `ensayos-2026`).
 *
 * Las tres caben en una: letras y cifras, con guiones solo entre medias, de
 * 3 a 48 caracteres; si son solo cifras, exactamente las del código (un
 * `12345` no es nada). Es una clave válida de Realtime Database (sin
 * `. $ # [ ] /`). Antes solo se aceptaban las dos primeras y la del evento
 * `vs26` (sin guion) no dejaba ni dirigir ni seguir (18/12/2026).
 *
 * Lógica pura: `__tests__/liveKeys.test.ts`.
 */
import { isValidCode } from '@/utils/playlistCodes';

const NAMED_KEY = /^[A-Za-z0-9]+(-[A-Za-z0-9]+)*$/;

/** ¿Es una clave con nombre (no un código de cifras)? */
export function isNamedLiveKey(key: unknown): key is string {
  if (typeof key !== 'string') return false;
  if (key.length < 3 || key.length > 48) return false;
  if (!NAMED_KEY.test(key)) return false;
  // Solo cifras, sin guion: eso es un código, y los códigos son de 4.
  return /[A-Za-z-]/.test(key);
}

/** ¿Vale como clave de directo? */
export function isLiveKey(key: unknown): key is string {
  if (typeof key !== 'string') return false;
  return isValidCode(key) || isNamedLiveKey(key);
}
