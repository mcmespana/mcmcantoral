/**
 * El «código para dirigir» del evento (`09-directo-sencillo.md` §2): MCM
 * Panel (`/cantoral-navidad`) guarda solo su huella en
 * `songs/cantoralConfig/data/event.leadPinHash`, con esta misma fórmula
 * (el panel la espeja):
 *
 *     leadPinHash = contentHash('evento:' + liveKey + ':' + código)
 *
 * El código nunca se guarda en claro. Son 4 cifras: no es seguridad fuerte,
 * es que no se ponga a dirigir cualquiera por despiste. Al abrir el directo
 * del evento, el `pin` del directo es ese mismo código. Lógica PURA.
 */
import type { CantoralEvent } from '@/utils/cantoralConfig';
import { contentHash, isValidPin } from './protocol';

/**
 * Qué se dice si no se pudo abrir el directo. Antes todo era «¿Hay
 * conexión?», también cuando la conexión iba bien y lo que fallaba era la
 * clave (18/12/2026): así no había por dónde tirar.
 */
export function liveStartErrorText(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e ?? '');
  if (msg === 'timeout') {
    return 'Internet no contesta y no se pudo abrir el directo. Prueba otra vez en un momento.';
  }
  if (/inv[aá]lid/i.test(msg)) {
    return 'La clave de este directo no vale. Revisa la del evento en los Ajustes del editor del cantoral.';
  }
  return 'No se pudo abrir el directo. ¿Hay conexión?';
}

/** Lo que se dice si el código no casa (`09` §3). */
export const BAD_EVENT_CODE = 'Ese no es el código del evento.';

export function eventLeadHash(liveKey: string, code: string): string {
  return contentHash(`evento:${liveKey}:${code.trim()}`);
}

/** ¿Tiene el evento código para dirigir? (Un panel viejo no lo pone.) */
export function hasEventLead(
  event: CantoralEvent | null | undefined,
): event is CantoralEvent & { liveKey: string; leadPinHash: string } {
  return !!event?.liveKey && !!event.leadPinHash;
}

/** ¿Es este el código del evento? */
export function checkEventLeadCode(
  event: CantoralEvent | null | undefined,
  code: string,
): boolean {
  if (!hasEventLead(event) || !isValidPin(code)) return false;
  return eventLeadHash(event.liveKey, code) === event.leadPinHash;
}

export type EventLeadStep =
  | 'bad-code'
  | 'join-local'
  | 'join-cloud'
  | 'pick-block'
  | 'start'
  | 'no-blocks';

/**
 * «Dirigir» el evento con su código (`09` §3): si ya hay directo, se entra a
 * dirigirlo (por la wifi del coro si está cerca, si no por internet); si no
 * lo hay, se abre con el bloque si el evento tiene exactamente uno, y si no
 * (varios, o ninguno: el evento de los ensayos no trae `packs`) se elige
 * entre sus bloques y las listas propias de quien dirige.
 */
export function eventLeadStep(o: {
  codeOk: boolean;
  nearby: boolean;
  cloudLive: boolean;
  /** Bloques del evento. */
  blocks: number;
  /** Listas propias (playlists / repertorios) de quien dirige. */
  own?: number;
}): EventLeadStep {
  if (!o.codeOk) return 'bad-code';
  if (o.nearby) return 'join-local';
  if (o.cloudLive) return 'join-cloud';
  if (o.blocks === 1) return 'start';
  if (o.blocks === 0 && !o.own) return 'no-blocks';
  return 'pick-block';
}

/**
 * Las listas propias para elegir, la activa primero. Con `usable`, fuera las
 * que no sirven (una lista sin canciones abriría un directo vacío).
 */
export function ownListsForLead<T extends { id: string }>(
  list: T[],
  activeId: string | null | undefined,
  usable: (r: T) => boolean = () => true,
): T[] {
  const ok = list.filter(usable);
  const active = ok.find((r) => r.id === activeId);
  return active ? [active, ...ok.filter((r) => r !== active)] : ok;
}
