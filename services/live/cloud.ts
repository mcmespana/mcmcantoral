/**
 * Camino 1 del directo: la NUBE (`04-directo.md` §4). Todo va dentro de
 * `/choirSessions/<clave>` y es ADITIVO: lo de siempre (`current`, `playlist`,
 * `master`) lo sigue escribiendo `services/choirSessionService.ts`, así que un
 * móvil con MCM App sigue al maestro del fork canción a canción (D-10).
 *
 *   state                 ← estado completo del protocolo (LiveState)
 *   masters/<deviceId>    ← varios maestros { name, joinedAt, at }
 *   masterPinHash         ← huella del PIN de maestro (D-08)
 *   presence/<deviceId>   ← quién sigue { name, inst, app, via, at }
 *   avisos/<id>           ← avisos del maestro (se podan: los últimos 20)
 *   reacciones/<deviceId> ← la última reacción de cada uno (acota el tamaño
 *                            y hace de límite de ritmo: 1 por dispositivo)
 *   apuntes/<idApunte>    ← apuntes del directo, uno por apunte (`09` §6)
 *
 * Las reglas de hoy ya permiten escribir en `choirSessions/<clave>` a quien
 * tenga la clave: no hace falta tocarlas (`04` §4).
 */
import {
  get,
  getDatabase,
  onDisconnect,
  onValue,
  ref,
  remove,
  runTransaction,
  set,
  update,
} from 'firebase/database';
import { getFirebaseApp } from '@/utils/firebaseApp';
import { logger } from '@/utils/logger';
import type { ChoirCurrentSong } from '@/services/choirSessionService';
import type { PublicFeed } from './publicView';
import {
  MAX_AVISOS,
  type ApunteEvento,
  type Aviso,
  type Instrumento,
  type LiveState,
  type LiveTransport,
  type PresenceEntry,
  type Reaccion,
} from './protocol';

const ROOT = 'choirSessions';

function nodeRef(key: string, sub = '') {
  return ref(
    getDatabase(getFirebaseApp()),
    `${ROOT}/${key}${sub ? `/${sub}` : ''}`,
  );
}

/** Firebase no admite `undefined`: fuera antes de escribir. */
function clean<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

/**
 * Publica el estado del maestro SOLO si es más nuevo que el que hay
 * (transacción sobre `state`): si dos maestros pulsan a la vez, gana uno y
 * el otro ve el resultado. Devuelve si se escribió.
 */
export async function publishLiveState(
  key: string,
  state: LiveState,
): Promise<boolean> {
  const res = await runTransaction(
    nodeRef(key, 'state'),
    (current: LiveState | null) => {
      if (current && current.sessionId === state.sessionId) {
        if (current.seq >= state.seq) return undefined;
      }
      return clean(state);
    },
  );
  return res.committed;
}

/** Se apunta como maestro (y guarda la huella del PIN si es quien lo abre). */
export async function registerMaster(
  key: string,
  who: { deviceId: string; name?: string },
  opts: { pinHash?: string; now: number },
): Promise<void> {
  const patch: Record<string, unknown> = {
    [`masters/${who.deviceId}`]: clean({
      name: who.name,
      joinedAt: opts.now,
      at: opts.now,
    }),
  };
  if (opts.pinHash) patch.masterPinHash = opts.pinHash;
  await update(nodeRef(key), patch);
}

export async function unregisterMaster(
  key: string,
  deviceId: string,
): Promise<void> {
  await remove(nodeRef(key, `masters/${deviceId}`));
}

/**
 * Presencia de quien sigue: se borra sola al perder la conexión
 * (`onDisconnect`) y se refresca con `heartbeatPresence` cada 30 s.
 */
export async function registerPresence(
  key: string,
  deviceId: string,
  entry: Omit<PresenceEntry, 'at'>,
  now: number,
): Promise<void> {
  const r = nodeRef(key, `presence/${deviceId}`);
  try {
    await onDisconnect(r).remove();
  } catch (e) {
    logger.warn('[directo] onDisconnect de presencia', e);
  }
  await set(r, clean({ ...entry, app: 'cantoral', via: 'cloud', at: now }));
}

export async function heartbeatPresence(
  key: string,
  deviceId: string,
  now: number,
): Promise<void> {
  await update(nodeRef(key, `presence/${deviceId}`), { at: now });
}

export async function removePresence(
  key: string,
  deviceId: string,
): Promise<void> {
  await remove(nodeRef(key, `presence/${deviceId}`));
}

/**
 * Manda un aviso. `sentIds` son los que este maestro ya ha mandado: se borran
 * los más viejos para dejar como mucho `MAX_AVISOS` (poda barata, sin leer).
 */
export async function sendAviso(
  key: string,
  aviso: Aviso,
  sentIds: string[],
): Promise<string[]> {
  const patch: Record<string, unknown> = {
    [`avisos/${aviso.id}`]: clean(aviso),
  };
  const ids = [...sentIds, aviso.id];
  const drop =
    ids.length > MAX_AVISOS ? ids.slice(0, ids.length - MAX_AVISOS) : [];
  for (const id of drop) patch[`avisos/${id}`] = null;
  await update(nodeRef(key), patch);
  return ids.slice(drop.length);
}

/**
 * Apuntes del directo (`09` §6): `apuntes/<idDelApunte>` = el apunte; editar
 * lo sobrescribe y borrar escribe `null`. Todo en una sola escritura.
 */
export async function syncApuntesLive(
  key: string,
  upserts: ApunteEvento[],
  deletes: string[],
): Promise<void> {
  if (!upserts.length && !deletes.length) return;
  const patch: Record<string, unknown> = {};
  for (const ev of upserts) patch[`apuntes/${ev.id}`] = clean(ev);
  for (const id of deletes) patch[`apuntes/${id}`] = null;
  await update(nodeRef(key), patch);
}

/**
 * Lo justo para saber si un directo sigue vivo (`09` §4), sin bajarse el
 * nodo entero (puede traer 300 apuntes): cuándo caduca y su último estado.
 */
export async function fetchLiveness(
  key: string,
): Promise<{ expiresAt: number | null; stateAt: number | null }> {
  const [exp, at] = await Promise.all([
    get(nodeRef(key, 'expiresAt')),
    get(nodeRef(key, 'state/at')),
  ]);
  const num = (v: unknown) => (typeof v === 'number' ? v : null);
  return { expiresAt: num(exp.val()), stateAt: num(at.val()) };
}

/** La última reacción de este dispositivo (una por persona: límite de ritmo). */
export async function sendReaccion(
  key: string,
  deviceId: string,
  reaccion: Reaccion,
): Promise<void> {
  await set(nodeRef(key, `reacciones/${deviceId}`), clean(reaccion));
}

/** Lo nuevo del directo que viene dentro del nodo de la sesión (si lo hay). */
export interface CloudLiveExtras {
  state: LiveState | null;
  avisos: Aviso[];
  reacciones: Reaccion[];
  apuntes: ApunteEvento[];
  presence: Record<string, PresenceEntry>;
  masters: Record<string, { name?: string; joinedAt: number; at: number }>;
  masterPinHash: string | null;
}

/**
 * Saca lo del protocolo del nodo `/choirSessions/<clave>` que ya escucha
 * `ChoirSessionContext`. Tolerante: lo que no tenga forma se ignora (puede
 * ser una sesión de MCM App, que no trae nada de esto).
 */
export function readCloudExtras(node: unknown): CloudLiveExtras {
  const n = (node && typeof node === 'object' ? node : {}) as Record<
    string,
    unknown
  >;
  const obj = (v: unknown) =>
    v && typeof v === 'object' ? (v as Record<string, unknown>) : {};
  const state =
    n.state && typeof n.state === 'object' && 'seq' in (n.state as object)
      ? (n.state as LiveState)
      : null;
  const avisos = Object.values(obj(n.avisos)).filter(
    (a): a is Aviso =>
      !!a && typeof a === 'object' && (a as Aviso).t === 'aviso',
  );
  const reacciones = Object.values(obj(n.reacciones)).filter(
    (r): r is Reaccion =>
      !!r && typeof r === 'object' && (r as Reaccion).t === 'reaccion',
  );
  const apuntes = Object.values(obj(n.apuntes)).filter(
    (a): a is ApunteEvento =>
      !!a &&
      typeof a === 'object' &&
      (a as ApunteEvento).t === 'apunte' &&
      typeof (a as ApunteEvento).id === 'string',
  );
  return {
    state,
    avisos,
    reacciones,
    apuntes,
    presence: obj(n.presence) as Record<string, PresenceEntry>,
    masters: obj(n.masters) as CloudLiveExtras['masters'],
    masterPinHash: typeof n.masterPinHash === 'string' ? n.masterPinHash : null,
  };
}

/** Presencia como la escribe este fork (para la UI del maestro). */
export function presenceEntry(o: {
  name?: string;
  inst?: Instrumento[];
  via?: LiveTransport;
}): Omit<PresenceEntry, 'at'> {
  return { name: o.name, inst: o.inst, via: o.via ?? 'cloud', app: 'cantoral' };
}

/**
 * La letra para el público (`/letra`, `services/live/publicView.ts`): SOLO
 * LECTURA de lo justo —`state`, `current` y `expiresAt`—, nunca del nodo
 * entero (puede traer 300 apuntes y la presencia de todo el coro, y aquí
 * pueden mirar cientos de móviles a la vez). No escribe nada: ni presencia.
 */
export function watchPublicLive(
  key: string,
  onChange: (feed: PublicFeed) => void,
): () => void {
  const seen = { state: false, current: false, expiresAt: false };
  const feed: PublicFeed = {
    loaded: false,
    state: null,
    current: null,
    expiresAt: null,
    error: false,
  };
  const emit = () => {
    feed.loaded = seen.state && seen.current && seen.expiresAt;
    onChange({ ...feed });
  };
  const fail = (e: Error) => {
    logger.warn('[letra] lectura del directo', e);
    feed.error = true;
    feed.loaded = true;
    onChange({ ...feed });
  };
  const offs = [
    onValue(
      nodeRef(key, 'state'),
      (snap) => {
        const v = snap.val() as unknown;
        feed.state =
          v && typeof v === 'object' && 'seq' in (v as object)
            ? (v as LiveState)
            : null;
        seen.state = true;
        emit();
      },
      fail,
    ),
    onValue(
      nodeRef(key, 'current'),
      (snap) => {
        const v = snap.val() as unknown;
        feed.current =
          v && typeof v === 'object' && 'filename' in (v as object)
            ? (v as ChoirCurrentSong)
            : null;
        seen.current = true;
        emit();
      },
      fail,
    ),
    onValue(
      nodeRef(key, 'expiresAt'),
      (snap) => {
        const v = snap.val() as unknown;
        feed.expiresAt = typeof v === 'number' ? v : null;
        seen.expiresAt = true;
        emit();
      },
      fail,
    ),
  ];
  return () => offs.forEach((off) => off());
}

/** ¿Hay conexión con el servidor? (ruta del propio cliente de Firebase). */
export function watchCloudConnected(cb: (on: boolean) => void): () => void {
  return onValue(
    ref(getDatabase(getFirebaseApp()), '.info/connected'),
    (snap) => cb(snap.val() === true),
  );
}
