/**
 * Lo que dice la consola de quien dirige (`08-pendiente-vs-maqueta.md` §1, la
 * columna derecha de la maqueta): quién dirige, quién sirve la wifi del coro,
 * por dónde te siguen y, en la Lista, la hora y el relleno del bloque.
 *
 * Lógica PURA: `__tests__/liveConsole.test.ts`.
 */
import type { LiveTransport } from '@/services/live/protocol';
import { parseClock } from '@/services/repertorios';

export interface LiveMaster {
  deviceId: string;
  name?: string;
  joinedAt: number;
  /** Este dispositivo. */
  me: boolean;
}

/**
 * Los maestros por orden de llegada (`choirSessions/<clave>/masters`). Si
 * dirijo y no estoy en la nube (directo solo por la wifi), estoy igual.
 */
export function liveMasters(
  cloud: Record<string, { name?: string; joinedAt?: number }> | null,
  me: { deviceId?: string | null; name?: string; leading: boolean },
): LiveMaster[] {
  const out: LiveMaster[] = Object.entries(cloud ?? {})
    .filter(([, m]) => !!m && typeof m === 'object')
    .map(([deviceId, m]) => ({
      deviceId,
      name:
        typeof m.name === 'string' && m.name.trim() ? m.name.trim() : undefined,
      joinedAt: typeof m.joinedAt === 'number' ? m.joinedAt : 0,
      me: !!me.deviceId && deviceId === me.deviceId,
    }));
  if (me.leading && !out.some((m) => m.me)) {
    out.push({
      deviceId: me.deviceId ?? 'yo',
      name: me.name,
      joinedAt: Number.MAX_SAFE_INTEGER,
      me: true,
    });
  }
  // Mi nombre lo sé aunque la nube no lo tenga.
  for (const m of out) if (m.me && !m.name && me.name) m.name = me.name;
  return out.sort(
    (a, b) => a.joinedAt - b.joinedAt || a.deviceId.localeCompare(b.deviceId),
  );
}

/** «David (tú) · Ana · Marta»; solo tú: «Solo tú». */
export function mastersLine(masters: LiveMaster[]): string {
  if (masters.length === 0 || (masters.length === 1 && masters[0].me)) {
    return 'Solo tú';
  }
  let unnamed = 0;
  const names: string[] = [];
  for (const m of masters) {
    if (m.me) names.push(m.name ? `${m.name} (tú)` : 'Tú');
    else if (m.name) names.push(m.name);
    else unnamed += 1;
  }
  if (unnamed) names.push(unnamed === 1 ? 'otro' : `${unnamed} más`);
  return names.join(' · ');
}

export interface BaseStationStatus {
  /** «Este dispositivo», «Otro dispositivo», «Nadie». */
  value: string;
  meta: string;
  /** Algo va mal: el directo iba por la wifi y no hay quien la sirva. */
  warn: boolean;
}

/**
 * Quién sirve la wifi del coro (el equipo base, `04` §5.2). Si el directo
 * no va por la wifi, no hay fila.
 */
export function baseStationStatus(o: {
  transports: LiveTransport[];
  /** Este dispositivo sirve. */
  serving: boolean;
  /** Hay un servidor en la wifi y estamos conectados a él. */
  localAlive: boolean;
}): BaseStationStatus | null {
  if (!o.transports.includes('local')) return null;
  if (o.serving) {
    return {
      value: 'Este dispositivo',
      meta: 'Sirve la wifi del coro · no lo bloquees',
      warn: false,
    };
  }
  if (o.localAlive) {
    return {
      value: 'Otro dispositivo',
      meta: 'Sirve la wifi del coro',
      warn: false,
    };
  }
  return {
    value: 'Nadie',
    meta: o.transports.includes('cloud')
      ? 'Sin servidor en la wifi: va por internet'
      : 'Sin servidor en la wifi: buscando…',
    warn: true,
  };
}

/**
 * «34 por la wifi del coro · 4 por la nube» (sin las vías a cero); corto,
 * para la fila del maestro en el móvil: «34 wifi · 4 nube».
 */
export function viaBreakdown(
  byVia: Record<LiveTransport, number>,
  o: { short?: boolean } = {},
): string {
  return [
    byVia.local
      ? `${byVia.local} ${o.short ? 'wifi' : 'por la wifi del coro'}`
      : '',
    byVia.cloud ? `${byVia.cloud} ${o.short ? 'nube' : 'por la nube'}` : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

/** «10:00–11:00» de la hora de un bloque y sus minutos. */
export function blockTimeRange(
  start: string | undefined,
  minutes: number | undefined,
): string | null {
  const from = parseClock(start);
  if (from === null) return null;
  const fmt = (m: number) =>
    `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  return minutes ? `${fmt(from)}–${fmt(from + minutes)}` : fmt(from);
}

/** «59 de 60 min»: lo que suma el bloque frente a lo que tiene que durar. */
export function blockFillLine(
  seconds: number,
  targetMinutes: number | undefined,
  unknownSongs = 0,
): string | null {
  if (!targetMinutes || seconds <= 0) return null;
  const n = Math.round(seconds / 60);
  return `${unknownSongs > 0 ? '~' : ''}${n} de ${targetMinutes} min`;
}
