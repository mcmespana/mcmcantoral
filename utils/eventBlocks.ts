/**
 * «Bloques de hoy» (Inicio en modo Navidad, `08-pendiente-vs-maqueta.md` §2):
 * de cada bloque del evento, si está **en curso**, ya ha pasado o está por
 * venir, y qué se pinta encima de su título («En curso · 10:00», «11:00»,
 * «BLOQUE 3»).
 *
 * Lo que se sabe y nada más:
 *  - Si estás dentro del directo y su repertorio es un bloque, ESE está en
 *    curso (lo ha cargado quien dirige), sea la hora que sea.
 *  - Si no, por la hora: un bloque con `start` (`songs/packs/<id>/start`)
 *    está en curso desde su hora durante sus `targetMinutes` (sin pasar de
 *    la hora del siguiente; sin minutos, hasta el siguiente o una hora), y
 *    solo el día del evento.
 *  - Sin hora no se adivina: «BLOQUE 2».
 *
 * Lógica PURA: `__tests__/eventBlocks.test.ts`.
 */
import { parseClock, type Repertorio } from '@/services/repertorios';

export type BlockStatus = 'now' | 'done' | 'later';

export interface BlockSlot {
  id: string;
  status: BlockStatus;
  /** Lo de encima del título: «En curso · 10:00», «11:00», «BLOQUE 3». */
  label: string;
  /** Para el lector de pantalla: «en curso», «ya ha pasado», «a las 11:00». */
  a11y: string;
}

/** `YYYY-MM-DD` del día local de `now`. */
export function localDay(now: Date): string {
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${m}-${d}`;
}

/** Lo que dura «el día» del evento pasada la medianoche (recogiendo). */
const DAY_GRACE_MS = 6 * 3_600_000;

/** ¿Ya pasó el día del evento? Sin fecha no se sabe: no. */
export function eventIsPast(date: string | undefined, now: Date): boolean {
  if (!date) return false;
  return date < localDay(new Date(now.getTime() - DAY_GRACE_MS));
}

const DEFAULT_BLOCK_MINUTES = 60;

export function blockSchedule(
  blocks: Pick<Repertorio, 'id' | 'start' | 'date' | 'targetMinutes'>[],
  o: {
    now: Date;
    /** Día del evento, para los bloques que no traen el suyo. */
    eventDate?: string;
    /** Repertorio del directo en el que estás (null = en ninguno). */
    liveRepId?: string | null;
  },
): BlockSlot[] {
  const today = localDay(o.now);
  const minutes = o.now.getHours() * 60 + o.now.getMinutes();
  const liveIdx = o.liveRepId
    ? blocks.findIndex((b) => b.id === o.liveRepId)
    : -1;

  return blocks.map((b, i) => {
    const start = parseClock(b.start);
    const sameDay = (b.date ?? o.eventDate) === today;
    const nextStart = parseClock(blocks[i + 1]?.start);
    // Lo que dura: sus minutos (sin pasar de la hora del siguiente); sin
    // minutos, hasta el siguiente; y si no hay siguiente, una hora.
    const nextAt =
      start !== null && nextStart !== null && nextStart > start
        ? nextStart
        : null;
    const end =
      start === null
        ? null
        : b.targetMinutes
          ? Math.min(start + b.targetMinutes, nextAt ?? Infinity)
          : (nextAt ?? start + DEFAULT_BLOCK_MINUTES);

    let status: BlockStatus = 'later';
    if (liveIdx >= 0) {
      if (i === liveIdx) status = 'now';
      else if (sameDay && end !== null && minutes >= end) status = 'done';
    } else if (sameDay && start !== null && end !== null) {
      if (minutes >= end) status = 'done';
      else if (minutes >= start) status = 'now';
    }

    const time = start === null ? null : (b.start ?? null);
    const label =
      status === 'now'
        ? `En curso${time ? ` · ${time}` : ''}`
        : (time ?? `Repertorio ${i + 1}`);
    const a11y =
      status === 'now'
        ? 'en curso'
        : status === 'done'
          ? 'ya ha pasado'
          : time
            ? `a las ${time}`
            : `repertorio ${i + 1}`;
    return { id: b.id, status, label, a11y };
  });
}

/**
 * Por dónde abrir el carrusel: el que está en curso; si no, el primero que
 * queda por hacer; si no, el primero.
 */
export function blockFocusIndex(slots: BlockSlot[]): number {
  const now = slots.findIndex((s) => s.status === 'now');
  if (now >= 0) return now;
  const next = slots.findIndex((s) => s.status === 'later');
  return next >= 0 ? next : 0;
}
