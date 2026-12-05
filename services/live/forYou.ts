/**
 * «Directos para ti» (`09-directo-sencillo.md` §4): el de tu coro va
 * primero. Quien abre un directo y tiene «mi coro» lo anuncia en
 * `choirs/<choirId>/live`; quien sigue lo lee, comprueba que de verdad está
 * vivo y lo pone arriba en Inicio. Lógica PURA: `__tests__/liveForYou.test.ts`.
 */
/** Un directo anunciado en el nodo de un coro. */
export interface ChoirLive {
  key: string;
  title: string;
  by?: { deviceId?: string; name?: string };
  at: number;
}

/**
 * Un anuncio vale como mucho esto desde el último estado: 12 h, lo que dura
 * una sesión (`CHOIR_SESSION_TTL_MS`; lo vigila `liveForYou.test.ts`).
 */
export const CHOIR_LIVE_MAX_AGE_MS = 12 * 60 * 60 * 1000;

/** Lo que haya en `choirs/<id>/live`, sin fiarse de su forma. */
export function parseChoirLive(raw: unknown): ChoirLive | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const key = typeof r.key === 'string' ? r.key.trim() : '';
  // Una clave de sesión (4 cifras o id de coro), nunca una ruta.
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(key) || typeof r.at !== 'number') {
    return null;
  }
  const title =
    typeof r.title === 'string' && r.title.trim() ? r.title.trim() : 'Directo';
  let by: ChoirLive['by'];
  if (typeof r.by === 'string' && r.by.trim()) by = { name: r.by.trim() };
  else if (r.by && typeof r.by === 'object') {
    const b = r.by as Record<string, unknown>;
    by = {
      deviceId: typeof b.deviceId === 'string' ? b.deviceId : undefined,
      name:
        typeof b.name === 'string' && b.name.trim() ? b.name.trim() : undefined,
    };
  }
  return { key, title, by, at: r.at };
}

/**
 * ¿Sigue vivo de verdad? La sesión tiene que existir, no haber caducado y
 * tener un estado (o el anuncio, si es una sesión sin estado) de menos de
 * 12 h. Un anuncio que nadie borró (la app se cerró a medias) no sale.
 */
export function isChoirLiveFresh(
  live: ChoirLive | null,
  session: { expiresAt: number | null; stateAt: number | null } | null,
  now: number,
): boolean {
  if (!live || !session) return false;
  if (session.expiresAt !== null && session.expiresAt <= now) return false;
  if (session.expiresAt === null && session.stateAt === null) return false;
  const last = session.stateAt ?? live.at;
  return now - last < CHOIR_LIVE_MAX_AGE_MS;
}

/** «Ensayo del sábado · dirige David». */
export function choirLiveLine(live: ChoirLive): string {
  return live.by?.name
    ? `«${live.title}» · dirige ${live.by.name}`
    : `«${live.title}»`;
}

export type HomeLiveCard =
  | { kind: 'mine' }
  | { kind: 'choir'; live: ChoirLive }
  | {
      kind: 'event';
      choirLive: ChoirLive | null;
      /** Estoy dentro del directo del evento (dirijo o sigo). */
      mine: boolean;
    };

/**
 * Orden de Inicio (`09` §4): 1) el mío, si estoy dentro; 2) el de mi coro;
 * 3) el del evento. Si el de mi coro es el del evento (misma clave), sale
 * una sola tarjeta (la del evento, con quién dirige); si es el mío, no se
 * repite. Y si el mío ES el del evento, también una sola: la del evento,
 * que dice que estás dentro (la maqueta del 21/11 tiene una tarjeta, no dos).
 */
export function homeLiveCards(o: {
  /** La clave del directo en el que estoy (null = en ninguno). */
  mine: string | null;
  choir: ChoirLive | null;
  /** `liveKey` del evento (null = no hay tarjeta del evento). */
  eventKey: string | null;
  /** ¿Hay tarjeta del evento? (modo Navidad con evento). */
  event: boolean;
}): HomeLiveCard[] {
  const out: HomeLiveCard[] = [];
  const mineIsEvent = !!o.mine && o.event && o.mine === o.eventKey;
  if (o.mine && !mineIsEvent) out.push({ kind: 'mine' });
  const choir = o.choir && o.choir.key !== o.mine ? o.choir : null;
  const choirIsEvent = !!choir && !!o.eventKey && choir.key === o.eventKey;
  if (choir && !(choirIsEvent && o.event)) {
    out.push({ kind: 'choir', live: choir });
  }
  if (o.event) {
    out.push({
      kind: 'event',
      choirLive: choirIsEvent ? choir : null,
      mine: mineIsEvent,
    });
  }
  return out;
}

export interface ForYouRow {
  key: string;
  title: string;
  subtitle: string;
  /** Se sabe que está en directo (el del coro): se entra sin esperar. */
  live: boolean;
}

/**
 * «Para ti» en la hoja de unirse (`09` §5): tu coro y el evento, sin
 * repetir (si son el mismo, una fila) y sin el directo en el que ya estás.
 * El del evento, si no se sabe que ha empezado, se espera al tocarlo.
 */
export function joinSheetForYou(o: {
  choir: ChoirLive | null;
  eventKey: string | null;
  eventTitle: string;
  mine: string | null;
}): ForYouRow[] {
  const out: ForYouRow[] = [];
  const choir = o.choir && o.choir.key !== o.mine ? o.choir : null;
  if (choir) {
    const isEvent = !!o.eventKey && choir.key === o.eventKey;
    out.push({
      key: choir.key,
      title: isEvent && o.eventTitle ? o.eventTitle : choir.title,
      subtitle: `Tu coro está en directo${choir.by?.name ? ` · dirige ${choir.by.name}` : ''}`,
      live: true,
    });
  }
  if (o.eventKey && o.eventKey !== o.mine && o.eventKey !== choir?.key) {
    out.push({
      key: o.eventKey,
      title: o.eventTitle || 'El directo del evento',
      subtitle: 'El directo del evento: si aún no ha empezado, entras solo',
      live: false,
    });
  }
  return out;
}

/**
 * La línea «● …» de la tarjeta del evento: solo lo que se sabe. Cuántos
 * siguen solo lo sabe quien dirige (la presencia le llega a él); a los
 * demás no se les inventa una cifra.
 */
export function eventLiveStatus(o: {
  role: 'master' | 'follower' | 'off';
  /** Estoy dentro del directo del evento. */
  mine: boolean;
  masterName?: string | null;
  /** El directo del evento anunciado en mi coro (se sabe que ha empezado). */
  choirLive: ChoirLive | null;
  /** Cuántos me siguen (solo si dirijo). */
  following?: number;
}): string | null {
  if (o.mine && o.role === 'master') {
    const n = o.following ?? 0;
    return `Diriges · ${n} ${n === 1 ? 'te sigue' : 'te siguen'}`;
  }
  if (o.mine && o.role === 'follower') {
    const who = o.masterName?.trim();
    return who ? `Estás dentro · sigues a ${who}` : 'Estás dentro';
  }
  if (o.choirLive) {
    const by = o.choirLive.by?.name;
    return `En directo${by ? ` · dirige ${by}` : ''}`;
  }
  return null;
}

/**
 * La nota de la wifi del coro (si el evento va también por la red local).
 * Quien dirige ve por dónde le siguen; el resto, que le basta la wifi.
 */
export function eventWifiNote(o: {
  /** El directo del evento puede ir por la wifi del coro. */
  local: boolean;
  /** Quien dirige: cuántos le siguen por cada vía (si dirige este). */
  byVia?: { local: number; cloud: number } | null;
}): string | null {
  if (!o.local) return null;
  if (o.byVia && o.byVia.local + o.byVia.cloud > 0) {
    return `${o.byVia.local} por la wifi del coro · ${o.byVia.cloud} por la nube`;
  }
  return 'Wifi del coro · sin internet, solo hace falta eso';
}
