/**
 * Las «llaves» sencillas de MCM Cantoral, que no tiene usuarios:
 *
 *  - `tecnico`: el área del equipo técnico (Material y montaje). Por defecto
 *    «cocos» (usuario, 05/12/2026).
 *  - `edicion`: la edición rápida de acordes en la hoja. Por defecto «coco».
 *    También la tiene quien es admin y quien ha puesto el código del evento.
 *
 * No es seguridad de verdad (la llave por defecto va en la app): es que no
 * entre cualquiera por despiste. Se cambian sin publicar versión desde
 * `songs/cantoralConfig/data` con su huella (`techKeyHash`, `editKeyHash`):
 *
 *     huella = contentHash('<llave>:' + texto en minúsculas, sin tildes ni espacios)
 *
 * El móvil recuerda la huella con la que se abrió (`hooks/useAccessKeys.ts`):
 * si la huella de la configuración cambia, se vuelve a pedir.
 *
 * Lógica PURA: `__tests__/accessKeys.test.ts`.
 */
import { contentHash } from '@/services/live/protocol';

export type AccessScope = 'tecnico' | 'edicion';

export const DEFAULT_KEYS: Record<AccessScope, string> = {
  tecnico: 'cocos',
  edicion: 'coco',
};

/** «  Cocos » → «cocos»; «Có co» → «coco». */
export function normalizeKey(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\s+/g, '');
}

export function keyHash(scope: AccessScope, text: string): string {
  return contentHash(`${scope}:${normalizeKey(text)}`);
}

/** La huella que vale ahora: la de la configuración o la de la llave de serie. */
export function expectedHash(
  scope: AccessScope,
  configHash: string | undefined,
): string {
  return configHash || keyHash(scope, DEFAULT_KEYS[scope]);
}

export function checkKey(
  scope: AccessScope,
  text: string,
  configHash: string | undefined,
): boolean {
  if (!normalizeKey(text)) return false;
  return keyHash(scope, text) === expectedHash(scope, configHash);
}
