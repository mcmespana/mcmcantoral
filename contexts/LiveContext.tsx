/**
 * El DIRECTO por encima del «modo coro» (`docs/planes/fork-cantoral/04-directo.md`).
 *
 * `ChoirSessionContext` sigue llevando lo de siempre (la clave, el modo, el
 * nodo `/choirSessions/<clave>` con `current` y `playlist`, que es lo que lee
 * MCM App). Aquí se monta encima el protocolo nuevo (`services/live/`):
 *
 *  - **Una vista** (`LiveView`) que junta lo que llega por los dos caminos
 *    —la nube y la wifi del coro— con el reductor puro: lo último manda por
 *    `seq` y los duplicados no cuentan.
 *  - **Quien dirige** publica un estado completo (canción, sección, cuenta
 *    atrás…) por los caminos elegidos, manda avisos y apunta lo cantado para
 *    el resumen. Sigue escribiendo `current` para MCM App.
 *  - **Quien sigue** recibe `remote` (la canción del maestro, con la forma de
 *    siempre), avisos dirigidos a su instrumento y reacciones; puede «ir por
 *    libre» y volver; deja su presencia (con latido) para que el maestro sepa
 *    cuántos le siguen.
 *
 * El reloj de los avisos NO vive aquí (un tic por segundo repintaría toda la
 * app): lo llevan los componentes de `components/live/`.
 */
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useChoirSession } from '@/contexts/ChoirSessionContext';
import { indexOfTurn } from '@/utils/atrilList';
import { useAppSettings } from '@/contexts/AppSettingsContext';
import { useToast } from '@/contexts/AppToastContext';
import {
  fetchLiveChoirSession,
  type ChoirCurrentSong,
} from '@/services/choirSessionService';
import {
  heartbeatPresence,
  presenceEntry,
  publishLiveState,
  readCloudExtras,
  registerMaster,
  registerPresence,
  removePresence,
  sendAviso as cloudSendAviso,
  sendReaccion as cloudSendReaccion,
  unregisterMaster,
} from '@/services/live/cloud';
import {
  announceChoirLive,
  clearChoirLive,
} from '@/services/choirDirectoryService';
import { useMyChoir } from '@/hooks/useMyChoir';
import {
  EMPTY_VIEW,
  initialState,
  liveReducer,
  logSong,
  nextState,
  pinHash,
  summarize,
  type Aviso,
  type AvisoKind,
  type Instrumento,
  type LiveMessage,
  type LiveRepertorioItem,
  type LiveState,
  type LiveTransport,
  type LiveView,
  type PresenceEntry,
  type SectionMark,
  type SungEntry,
} from '@/services/live/protocol';
import { type ListEdit } from '@/utils/atrilList';
import { liveMasters, type LiveMaster } from '@/utils/liveConsole';
import {
  currentToLiveSong,
  editedRepertorio,
  keyOfSessionId,
  liveSongToCurrent,
  replacedRepertorio,
  repertorioPlaylist,
  repertorioToLive,
} from '@/services/live/convert';
import { toSelection, type Repertorio } from '@/services/repertorios';
import { useLiveListSync } from '@/hooks/useLiveListSync';
import { useCloudUp } from '@/hooks/useCloudUp';
import { withTimeout } from '@/utils/withTimeout';
import { useLiveApuntesSync } from '@/hooks/useLiveApuntesSync';
import { catalogStore } from '@/services/catalog';
import { logger } from '@/utils/logger';
import { LOCAL_LIVE_AVAILABLE } from '@/services/live/local/native';
import type { CapoMode } from '@/utils/songVoicing';
import type { MiInstrumento } from '@/utils/instrumentPresets';

export {
  currentToLiveSong,
  keyOfSessionId,
  liveSongToCurrent,
  repertorioToLive,
} from '@/services/live/convert';

export type LiveRole = 'off' | 'master' | 'follower';

/** Preferencias de quien sigue (en este dispositivo). */
export interface LivePrefs {
  /** Instrumentos: los avisos dirigidos solo llegan a quien toca. */
  inst: Instrumento[];
  /** Reacciones escondidas en este dispositivo. */
  reactionsMuted: boolean;
  /** Cantoral más nuevo del maestro: aplicarlo sin preguntar. */
  autoCatalog: boolean;
  /** Brillo al máximo con el Atril delante en directo. */
  brightUp: boolean;
  /** Cejilla: solo la guitarra (auto), siempre, o nunca (tono real). */
  capoMode: CapoMode;
  /** Mi instrumento transporta (Si♭: +2, Mi♭: −3). */
  shift: number;
  /**
   * Partituras, con la cejilla puesta: en lo que suena (de serie: violín,
   * flauta…) o como los acordes que se ven (un teclado que transporta).
   */
  abcFollowCapo: boolean;
  /** «¿Qué tocas?» concreto (`utils/instrumentPresets.ts`); null = sin decir. */
  instrument: MiInstrumento | null;
  /** Ya se le ha preguntado «¿Cantas o tocas?» (`ChordsAsk`). */
  chordsAsked: boolean;
  /**
   * Quien dirige: la cinta de avisos de un toque debajo de la letra. Apagada
   * de serie (ocupa sitio de letra); se enciende en la consola.
   */
  avisosRibbon: boolean;
  /**
   * Quien sigue, con la hoja en páginas: pasar sola a la página de la
   * sección por la que va el maestro. Encendido de serie; se apaga junto a
   * «Ir por libre» (pasar página no es cambiar de canción).
   */
  autoPage: boolean;
  /**
   * Quien dirige: al pasar página, «vamos por aquí» salta a la primera
   * sección de su página (con una espera, para que dos toques seguidos no
   * hagan parpadear a nadie). Se apaga en la consola.
   */
  cueOnTurn: boolean;
  /**
   * Veces que se ha tocado «Ir por libre» / «Volver a directo» (hasta
   * `FREE_LABEL_USES`): a partir de ahí ya se sabe qué es y queda solo el
   * icono (usuario, 10/12/2026).
   */
  freeUses: number;
  /**
   * «Partituras abiertas»: además de las de lo que tocas, las de estos
   * instrumentos salen desplegadas (el mismo iPad para violín y trompeta, o
   * el violín que quiere ver también la trompeta; usuario, 10/12/2026).
   */
  scoreInst: Instrumento[];
}

/** Usos de «Ir por libre» con texto; después, solo el icono. */
export const FREE_LABEL_USES = 3;

export const DEFAULT_LIVE_PREFS: LivePrefs = {
  inst: [],
  reactionsMuted: false,
  autoCatalog: false,
  brightUp: false,
  capoMode: 'auto',
  shift: 0,
  abcFollowCapo: true,
  instrument: null,
  chordsAsked: false,
  avisosRibbon: false,
  autoPage: true,
  cueOnTurn: true,
  freeUses: 0,
  scoreInst: [],
};

const PREFS_KEY = '@cantoral_live_prefs_v1';
/**
 * El «código para dirigir» en claro de quien dirige (`09` §2: lo tiene a
 * mano en su menú de directo para dárselo a quien vaya a co-dirigir). Solo en
 * este aparato, junto a su clave; se borra al terminar.
 */
const LEAD_CODE_KEY = '@cantoral_live_lead_code_v1';

function rememberLeadCode(key: string, pin: string | null) {
  const op = pin
    ? AsyncStorage.setItem(LEAD_CODE_KEY, JSON.stringify({ key, pin }))
    : AsyncStorage.removeItem(LEAD_CODE_KEY);
  op.catch(() => {});
}
/** Latido de la presencia en la nube (`04` §4). */
export const PRESENCE_HEARTBEAT_MS = 30_000;
/** Lo que dura una cinta si nadie la toca (`04` §6). */
export const AVISO_TTL_MS = 8_000;

export interface LiveSummary {
  name: string;
  songs: number;
  totalMs: number;
  entries: (SungEntry & { ms: number })[];
  items: LiveRepertorioItem[];
}

export interface StartLiveOptions {
  code: string;
  repertorio: Repertorio;
  pin: string;
  transports: LiveTransport[];
  choirName?: string;
}

export type JoinMasterResult = 'ok' | 'bad-pin' | 'no-live' | 'no-pin';

/**
 * Un camino extra (la wifi del coro): lo engancha `services/live/local/`.
 * Recibe todo lo que el maestro publica y avisa de lo que llega.
 */
export interface LiveLink {
  send(msg: LiveMessage): void;
  stop(): void;
  /** Aceptar el cantoral que ofrece el servidor local. */
  acceptCatalog?(): void;
}

/** Un directo que va (también) por la wifi del coro, sin pasar por la nube. */
export interface LocalSession {
  /** La clave del directo. */
  key: string;
  role: 'master' | 'follower';
  /** `LiveState.sessionId` (lo anuncia Bonjour). */
  sessionId?: string;
  /** Servidor al que conectarse (si no, se busca por Bonjour). */
  host?: string;
  port?: number;
}

/** Un directo encontrado por la wifi (para unirse). */
export interface NearbyLive {
  sessionId?: string;
  host: string;
  port: number;
}

const CLOUD_START_TIMEOUT_MS = 10_000;

interface LiveContextValue {
  role: LiveRole;
  view: LiveView;
  /** Caminos por los que va el directo (los que eligió quien lo abrió). */
  transports: LiveTransport[];
  /** Caminos por los que está llegando algo ahora mismo. */
  via: LiveTransport[];
  /** Quien sigue: la canción del maestro con la forma de `current`. */
  remote: ChoirCurrentSong | null;
  /** Quien sigue va «por libre»: no se le cambia de canción. */
  free: boolean;
  setFree: (free: boolean) => void;
  /** Presencia (para quien dirige). */
  presence: Record<string, PresenceEntry>;
  masterCount: number;
  /**
   * Quién dirige, por orden de llegada (para la consola: «David (tú) · Ana»).
   * Por la nube se saben los nombres; si no, al menos tú.
   */
  masters: LiveMaster[];
  /** El maestro tiene un cantoral más nuevo que el de este dispositivo. */
  catalogNewer: boolean;
  updateCatalog: () => Promise<void>;
  prefs: LivePrefs;
  setPrefs: (patch: Partial<LivePrefs>) => void;
  /** El resumen del último directo que dirigiste (hasta cerrarlo). */
  lastSummary: LiveSummary | null;
  clearSummary: () => void;

  // ── Quien dirige ──
  start: (opts: StartLiveOptions) => Promise<void>;
  joinWithPin: (code: string, pin: string) => Promise<JoinMasterResult>;
  /** `turn`: qué vez, si suena dos veces en la lista (`utils/atrilList.ts`). */
  publishSong: (
    current: Omit<ChoirCurrentSong, 'updatedAt'>,
    turn?: number,
  ) => void;
  /**
   * Cambia el repertorio del directo en marcha (orden, quitar, añadir) sin
   * mover la canción que suena (`utils/atrilList.ts`). Lo ven todos.
   */
  editRepertorio: (edit: ListEdit<LiveRepertorioItem>) => void;
  /**
   * Cambia el repertorio entero del directo: quien dirige se ha puesto a
   * tocar otra lista (`replacedRepertorio`). Lo ven todos.
   */
  setRepertorio: (repertorio: LiveState['repertorio']) => void;
  sendAviso: (a: {
    kind: AvisoKind;
    text: string;
    to?: Aviso['to'];
    preset?: string;
  }) => void;
  /** `mark`: de dónde sale (de serie, la consola; ver `SectionMark`). */
  cueSection: (
    section: number | null,
    label?: string,
    mark?: SectionMark,
  ) => void;
  startCountdown: (label: string, ms: number) => void;
  clearCountdown: () => void;
  setReactionsOff: (off: boolean) => void;
  /** Cierra (o deja) el directo. Devuelve el resumen si dirigías. */
  end: () => Promise<LiveSummary | null>;

  // ── Quien sigue ──
  react: (emoji: string) => void;

  /** Unirse a un directo encontrado por la wifi (con PIN: para dirigir). */
  joinLocal: (found: NearbyLive, pin?: string) => void;
  /** Último problema con el camino local, para decirlo («PIN incorrecto»). */
  localError: string | null;

  // ── Para el puente local (`components/live/LocalLiveBridge.tsx`) ──
  localSession: LocalSession | null;
  /** Este dispositivo sirve el directo por la wifi (dueño o relevo). */
  serving: boolean;
  becomeServer: () => void;
  /** Huella del PIN de maestro (para el servidor local). */
  masterPinHash: string | null;
  /**
   * El «código para dirigir» en claro (`09` §2): quien abrió el directo o
   * entró con él. Lo enseña su menú de directo y lo usa el puente local.
   */
  masterPin: string | null;
  getMasterState: () => LiveState | null;
  attachLocal: (link: LiveLink | null) => void;
  receiveLocal: (msgs: LiveMessage[]) => void;
  setLocalAlive: (alive: boolean) => void;
  setLocalOffer: (offer: boolean) => void;
  setLocalPresence: (p: Record<string, PresenceEntry>) => void;
  reportLocalError: (msg: string | null) => void;
}

const LiveContext = createContext<LiveContextValue | undefined>(undefined);

function localCatalogUpdatedAt(): number {
  return catalogStore.getState().catalog?.songs?.updatedAt ?? 0;
}

export function LiveProvider({ children }: { children: ReactNode }) {
  const choir = useChoirSession();
  const { choir: myChoir } = useMyChoir();
  const { settings } = useAppSettings();
  const { toast } = useToast();
  const myName = settings.choirName?.trim() || undefined;

  // Lo recibido por la wifi y lo propio, junto a la sesión a la que
  // pertenece: al salir o cambiar de directo deja de contar solo.
  const [own, setOwn] = useState<{ key: string | null; view: LiveView }>({
    key: null,
    view: EMPTY_VIEW,
  });
  const [freeBox, setFreeBox] = useState<{ key: string | null; free: boolean }>(
    { key: null, free: false },
  );
  const [transportsChoice, setTransportsChoice] = useState<LiveTransport[]>([
    'cloud',
  ]);
  const [prefs, setPrefsState] = useState<LivePrefs>(DEFAULT_LIVE_PREFS);
  const [lastSummary, setLastSummary] = useState<LiveSummary | null>(null);
  const [localPresence, setLocalPresence] = useState<
    Record<string, PresenceEntry>
  >({});
  const [localAlive, setLocalAlive] = useState(false);
  const [localOffer, setLocalOffer] = useState(false);
  const [localError, reportLocalError] = useState<string | null>(null);
  const [localSession, setLocalSession] = useState<LocalSession | null>(null);
  const [relayServing, setRelayServing] = useState(false);
  const [ownPinHash, setOwnPinHash] = useState<string | null>(null);
  const [masterPin, setMasterPin] = useState<string | null>(null);

  const masterStateRef = useRef<LiveState | null>(null);
  const sentAvisosRef = useRef<string[]>([]);
  const songLogRef = useRef<SungEntry[]>([]);
  /** La canción abierta antes de conocer el directo (`publishSong`). */
  const waitingSongRef = useRef<Parameters<
    LiveContextValue['publishSong']
  > | null>(null);
  const localRef = useRef<LiveLink | null>(null);
  const transportsRef = useRef<LiveTransport[]>(['cloud']);

  const role: LiveRole =
    choir.mode === 'master'
      ? 'master'
      : choir.mode === 'slave'
        ? 'follower'
        : (localSession?.role ?? 'off');

  const code = choir.code ?? localSession?.key ?? null;
  const sessionKey = role === 'off' ? null : (code ?? 'local');
  const free = freeBox.key === sessionKey && freeBox.free;
  const setFree = useCallback(
    (f: boolean) => setFreeBox({ key: sessionKey, free: f }),
    [sessionKey],
  );

  /** Este dispositivo abrió el directo (por la nube o solo por la wifi). */
  const owner =
    choir.isOwner || (localSession?.role === 'master' && !localSession.host);

  const by = useMemo(
    () => ({ deviceId: choir.deviceId, name: myName }),
    [choir.deviceId, myName],
  );

  // ── Preferencias ──
  useEffect(() => {
    AsyncStorage.getItem(PREFS_KEY)
      .then((raw) => {
        if (!raw) return;
        const p = JSON.parse(raw) as Partial<LivePrefs>;
        setPrefsState({ ...DEFAULT_LIVE_PREFS, ...p });
      })
      .catch(() => {});
  }, []);
  const setPrefs = useCallback((patch: Partial<LivePrefs>) => {
    setPrefsState((prev) => {
      const next = { ...prev, ...patch };
      AsyncStorage.setItem(PREFS_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  }, []);

  const apply = useCallback(
    (msgs: LiveMessage[]) => {
      if (!msgs.length || !sessionKey) return;
      setOwn((prev) => {
        const base = prev.key === sessionKey ? prev.view : EMPTY_VIEW;
        const now = Date.now();
        return {
          key: sessionKey,
          view: msgs.reduce((acc, m) => liveReducer(acc, m, now), base),
        };
      });
    },
    [sessionKey],
  );

  // ── Fuera del directo: se olvida lo del maestro ──
  useEffect(() => {
    if (role !== 'off') return;
    masterStateRef.current = null;
    waitingSongRef.current = null;
    transportsRef.current = ['cloud'];
    sentAvisosRef.current = [];
    localRef.current?.stop();
    localRef.current = null;
  }, [role]);

  // ── Camino nube: lo nuevo viene dentro del nodo que ya se escucha, y se
  //    junta con lo propio y lo de la wifi con el mismo reductor ──
  const extras = useMemo(() => readCloudExtras(choir.session), [choir.session]);
  const ownView = own.key === sessionKey && sessionKey ? own.view : EMPTY_VIEW;
  const view = useMemo<LiveView>(() => {
    if (!sessionKey) return EMPTY_VIEW;
    const msgs: LiveMessage[] = [];
    if (extras.state) msgs.push({ type: 'state', state: extras.state });
    for (const a of extras.avisos) msgs.push({ type: 'event', event: a });
    for (const r of extras.reacciones) msgs.push({ type: 'event', event: r });
    for (const a of extras.apuntes) msgs.push({ type: 'event', event: a });
    // Reloj de la ventana de reacciones: la más reciente que haya (puro).
    const latest = [...extras.reacciones, ...ownView.reacciones].reduce(
      (m, r) => Math.max(m, r.at),
      0,
    );
    return msgs.reduce((acc, m) => liveReducer(acc, m, latest), ownView);
  }, [sessionKey, extras, ownView]);

  // ── Quien sigue: presencia en la nube con latido ──
  const instKey = prefs.inst.join(',');
  useEffect(() => {
    if (role !== 'follower' || !code || !choir.deviceId) return;
    const deviceId = choir.deviceId;
    const entry = presenceEntry({
      name: myName,
      inst: instKey ? (instKey.split(',') as Instrumento[]) : undefined,
      via: 'cloud',
    });
    registerPresence(code, deviceId, entry, Date.now()).catch((e) =>
      logger.warn('[directo] presencia', e),
    );
    const timer = setInterval(() => {
      heartbeatPresence(code, deviceId, Date.now()).catch(() => {});
    }, PRESENCE_HEARTBEAT_MS);
    return () => {
      clearInterval(timer);
      removePresence(code, deviceId).catch(() => {});
    };
  }, [role, code, choir.deviceId, myName, instKey]);

  // ── Quien dirige ──

  /** El estado del maestro; si falta (app reabierta, directo antiguo), se monta. */
  const ensureMasterState = useCallback((): LiveState | null => {
    const mine = masterStateRef.current;
    const seen = view.state;
    // Otro maestro puede haber avanzado: se parte siempre del más nuevo.
    if (mine && seen && seen.sessionId === mine.sessionId) {
      const newest = seen.seq > mine.seq ? seen : mine;
      masterStateRef.current = newest;
      return newest;
    }
    if (mine) return mine;
    if (!code) return null;
    if (view.state) {
      masterStateRef.current = view.state;
      transportsRef.current = view.state.transports;
      return view.state;
    }
    // Recién abierta la app (o recién entrado a dirigir) aún no se sabe qué
    // hay: inventarse uno vacío pisaría el repertorio de todos.
    if (!choir.session) return null;
    const playlist = choir.session.playlist ?? [];
    const s = initialState({
      sessionId: `${code}-${Date.now().toString(36)}`,
      repertorio: {
        id: 'directo',
        name: choir.session.choirName || 'Directo',
        items: playlist.map((p) => ({
          category: p.categoryHint ?? '',
          filename: p.filename,
          transpose: p.transpose,
          capo: p.capoOverride ?? undefined,
        })),
      },
      by,
      catalogUpdatedAt: localCatalogUpdatedAt(),
      transports: transportsRef.current,
      now: Date.now(),
    });
    masterStateRef.current = s;
    return s;
  }, [code, view.state, choir.session, by]);

  const broadcast = useCallback(
    (msg: LiveMessage) => {
      apply([msg]);
      localRef.current?.send(msg);
    },
    [apply],
  );

  const commit = useCallback(
    (patch: Parameters<typeof nextState>[1]) => {
      const prev = ensureMasterState();
      if (!prev || !code) return;
      const s = nextState(prev, patch, by, Date.now());
      masterStateRef.current = s;
      broadcast({ type: 'state', state: s });
      if (s.transports.includes('cloud') && choir.mode !== 'off') {
        publishLiveState(code, s).catch((e) =>
          logger.warn('[directo] publicar estado', e),
        );
      }
    },
    [ensureMasterState, code, by, broadcast, choir.mode],
  );

  const start = useCallback<LiveContextValue['start']>(
    async ({ code: key, repertorio, pin, transports, choirName }) => {
      const now = Date.now();
      const wantsLocal = transports.includes('local') && LOCAL_LIVE_AVAILABLE;
      const wantsCloud = transports.includes('cloud');
      if (!wantsLocal && !wantsCloud) throw new Error('Elige por dónde va');
      transportsRef.current = transports;
      setTransportsChoice(transports);
      songLogRef.current = [];
      sentAvisosRef.current = [];
      setLastSummary(null);
      reportLocalError(null);
      setRelayServing(false);
      setMasterPin(pin.trim());
      rememberLeadCode(key, pin.trim());
      const s = initialState({
        sessionId: `${key}-${now.toString(36)}`,
        repertorio: repertorioToLive(repertorio),
        by,
        catalogUpdatedAt: localCatalogUpdatedAt(),
        transports,
        now,
      });
      const hash = pinHash(pin, s.sessionId);
      masterStateRef.current = s;
      setOwnPinHash(hash);
      setOwn({
        key,
        view: liveReducer(EMPTY_VIEW, { type: 'state', state: s }, now),
      });
      // La wifi primero: no depende de que haya internet.
      if (wantsLocal) {
        setLocalSession({ key, role: 'master', sessionId: s.sessionId });
      }
      if (!wantsCloud) return;
      try {
        await withTimeout(
          (async () => {
            await choir.startAsMaster(key, toSelection(repertorio, now), {
              name: myName,
              choirName: choirName ?? repertorio.name,
            });
            await registerMaster(key, by, { pinHash: hash, now });
            await publishLiveState(key, s);
          })(),
          CLOUD_START_TIMEOUT_MS,
        );
        // «Tu coro está en directo» (`09` §4): solo si va por internet.
        if (myChoir) {
          announceChoirLive(myChoir.id, {
            key,
            title: repertorio.name,
            by: { deviceId: by.deviceId, name: by.name },
            at: now,
          }).catch((e) => logger.warn('[directo] anunciar al coro', e));
        }
      } catch (e) {
        // «Los dos» sin internet: sigue solo por la wifi y se dice.
        if (!wantsLocal) throw e;
        logger.warn('[directo] sin nube, solo wifi', e);
        reportLocalError('Sin internet: el directo va solo por la wifi');
      }
    },
    [choir, myName, by, myChoir],
  );

  const joinWithPin = useCallback<LiveContextValue['joinWithPin']>(
    async (key, pin) => {
      const session = await fetchLiveChoirSession(key);
      if (!session) return 'no-live';
      const x = readCloudExtras(session);
      if (!x.state || !x.masterPinHash) return 'no-pin';
      if (pinHash(pin, x.state.sessionId) !== x.masterPinHash) return 'bad-pin';
      await choir.joinAsMaster(key);
      masterStateRef.current = x.state;
      transportsRef.current = x.state.transports;
      setTransportsChoice(x.state.transports);
      setOwnPinHash(x.masterPinHash);
      setMasterPin(pin.trim());
      rememberLeadCode(key, pin.trim());
      songLogRef.current = [];
      setOwn({
        key,
        view: liveReducer(
          EMPTY_VIEW,
          { type: 'state', state: x.state },
          Date.now(),
        ),
      });
      await registerMaster(key, by, { now: Date.now() });
      return 'ok';
    },
    [choir, by],
  );

  const joinLocal = useCallback<LiveContextValue['joinLocal']>((found, pin) => {
    const key = keyOfSessionId(found.sessionId);
    if (!key) return;
    reportLocalError(null);
    setMasterPin(pin?.trim() || null);
    rememberLeadCode(key, pin?.trim() || null);
    // Con su código: si este maestro toma el relevo, los demás lo reconocen.
    setOwnPinHash(pin?.trim() ? pinHash(pin, found.sessionId ?? '') : null);
    setRelayServing(false);
    // Hasta que llegue el estado, por la wifi: sin esto nadie llama al servidor.
    transportsRef.current = ['local'];
    setTransportsChoice(['local']);
    setLocalSession({
      key,
      role: pin ? 'master' : 'follower',
      sessionId: found.sessionId,
      host: found.host,
      port: found.port,
    });
  }, []);

  const publishSong = useCallback<LiveContextValue['publishSong']>(
    (current, turn = 0) => {
      if (role !== 'master') return;
      const song = currentToLiveSong(current);
      const prev = ensureMasterState();
      // Sin saber aún cómo va el directo, la canción espera a que llegue.
      waitingSongRef.current = prev ? null : [current, turn];
      const idx = indexOfTurn(
        prev?.repertorio.items ?? [],
        current.filename,
        turn,
      );
      const sameSong =
        prev?.song?.filename === song.filename &&
        (prev.index < 0 || prev.index === idx);
      songLogRef.current = logSong(songLogRef.current, song, Date.now());
      commit({
        song,
        index: idx,
        // Otra canción: la sección y su anuncio ya no valen.
        ...(sameSong
          ? null
          : { section: null, sectionCue: null, sectionMark: null }),
      });
      // Lo de siempre, para MCM App (y los seguidores de versiones viejas).
      if (transportsRef.current.includes('cloud') && choir.mode === 'master') {
        void choir.publishCurrent(current);
      }
    },
    [role, ensureMasterState, commit, choir],
  );

  const known = !!view.state || !!choir.session;
  useEffect(() => {
    const song = waitingSongRef.current;
    if (role === 'master' && known && song) publishSong(...song);
  }, [role, known, publishSong]);

  const editRepertorio = useCallback<LiveContextValue['editRepertorio']>(
    (edit) => {
      const prev = role === 'master' ? ensureMasterState() : null;
      const next = prev && editedRepertorio(prev, edit);
      if (!next) return;
      commit(next);
      // MCM App (y los seguidores viejos) leen la playlist del coro.
      if (transportsRef.current.includes('cloud') && choir.mode === 'master')
        void choir.publishPlaylist(
          repertorioPlaylist(next.repertorio.items, Date.now()),
        );
    },
    [role, ensureMasterState, commit, choir],
  );

  const setRepertorio = useCallback<LiveContextValue['setRepertorio']>(
    (repertorio) => {
      const prev = role === 'master' ? ensureMasterState() : null;
      const next = prev && replacedRepertorio(prev, repertorio);
      if (!next) return;
      commit(next);
      // Como `editRepertorio`: MCM App lee la playlist del coro.
      if (transportsRef.current.includes('cloud') && choir.mode === 'master')
        void choir.publishPlaylist(
          repertorioPlaylist(next.repertorio.items, Date.now()),
        );
    },
    [role, ensureMasterState, commit, choir],
  );

  useLiveListSync({
    master: role === 'master',
    started: masterStateRef,
    seen: view.state,
    current: ensureMasterState,
    commit,
    onChange: (repertorio) => {
      // Como `editRepertorio`: MCM App lee la playlist del coro.
      if (transportsRef.current.includes('cloud') && choir.mode === 'master')
        void choir.publishPlaylist(
          repertorioPlaylist(repertorio.items, Date.now()),
        );
    },
  });

  const sendAviso = useCallback<LiveContextValue['sendAviso']>(
    ({ kind, text, to, preset }) => {
      if (role !== 'master' || !code) return;
      const now = Date.now();
      const aviso: Aviso = {
        t: 'aviso',
        id: `${choir.deviceId}-${now.toString(36)}`,
        kind,
        text: text.trim(),
        preset,
        to: to ?? 'todos',
        ttlMs: AVISO_TTL_MS,
        from: myName ?? choir.deviceId,
        at: now,
      };
      if (!aviso.text) return;
      broadcast({ type: 'event', event: aviso });
      if (transportsRef.current.includes('cloud') && choir.mode !== 'off') {
        cloudSendAviso(code, aviso, sentAvisosRef.current)
          .then((ids) => {
            sentAvisosRef.current = ids;
          })
          .catch((e) => logger.warn('[directo] aviso', e));
      }
    },
    [role, code, choir.deviceId, choir.mode, myName, broadcast],
  );

  const cueSection = useCallback<LiveContextValue['cueSection']>(
    (section, label, mark = 'console') => {
      if (role !== 'master') return;
      commit({
        section,
        sectionCue:
          section != null && label ? { section, label, at: Date.now() } : null,
        sectionMark: section != null ? mark : null,
      });
    },
    [role, commit],
  );

  const startCountdown = useCallback<LiveContextValue['startCountdown']>(
    (label, ms) => {
      if (role !== 'master') return;
      commit({ countdown: { label, endsAt: Date.now() + ms } });
    },
    [role, commit],
  );
  const clearCountdown = useCallback(() => {
    if (role !== 'master') return;
    commit({ countdown: null });
  }, [role, commit]);

  const setReactionsOff = useCallback(
    (off: boolean) => {
      if (role !== 'master') return;
      commit({ reactionsOff: off });
    },
    [role, commit],
  );

  /** Lo cantado mientras se dirigía; si hay algo, sale su hoja. */
  const closeSummary = useCallback((now: number): LiveSummary => {
    const st = masterStateRef.current;
    const sum = summarize(logSong(songLogRef.current, null, now), now);
    const summary = {
      name: st?.repertorio.name ?? 'Directo',
      ...sum,
      items: st?.repertorio.items ?? [],
    };
    if (sum.songs > 0) setLastSummary(summary);
    return summary;
  }, []);

  /** Lo que solo tiene sentido con ESTE papel en ESTE directo. */
  const forgetLead = useCallback(() => {
    localRef.current?.stop();
    localRef.current = null;
    setLocalAlive(false);
    setLocalOffer(false);
    setLocalPresence({});
    setLocalSession(null);
    setTransportsChoice(['cloud']);
    setRelayServing(false);
    setMasterPin(null);
    rememberLeadCode('', null);
    setOwnPinHash(null);
    songLogRef.current = [];
  }, []);

  const end = useCallback(async (): Promise<LiveSummary | null> => {
    const wasMaster = role === 'master';
    const key = code;
    const deviceId = choir.deviceId;
    let summary: LiveSummary | null = null;
    if (wasMaster) {
      const now = Date.now();
      summary = closeSummary(now);
      if (owner) {
        localRef.current?.send({ type: 'event', event: { t: 'fin', at: now } });
      }
      if (key && !owner && choir.mode !== 'off') {
        unregisterMaster(key, deviceId).catch(() => {});
      }
      // El anuncio del coro se borra solo si sigue siendo esta clave.
      if (key && owner && myChoir) {
        clearChoirLive(myChoir.id, key).catch(() => {});
      }
    } else if (key && deviceId && choir.mode !== 'off') {
      removePresence(key, deviceId).catch(() => {});
    }
    forgetLead();
    if (choir.mode !== 'off') await choir.leave();
    return summary;
  }, [role, code, choir, owner, myChoir, closeSummary, forgetLead]);

  // ── Otra persona toma el mando (MCM App no sabe de códigos): se la sigue ──
  const { onTakenOver } = choir;
  useEffect(
    () =>
      onTakenOver((by) => {
        const now = Date.now();
        closeSummary(now);
        // Quien seguía solo por la wifi se quedaría mirando la última canción.
        if (owner) {
          localRef.current?.send({
            type: 'event',
            event: { t: 'fin', at: now },
          });
        }
        forgetLead();
        masterStateRef.current = null;
        waitingSongRef.current = null;
        sentAvisosRef.current = [];
        transportsRef.current = ['cloud'];
        // Fuera el estado propio: taparía la canción de quien dirige ahora.
        setOwn((prev) => ({
          key: prev.key,
          view: { ...EMPTY_VIEW, apuntes: prev.view.apuntes },
        }));
        toast.show({
          variant: 'warning',
          label: `${by?.trim() || 'Otra persona'} dirige ahora. Sigues su pantalla.`,
        });
      }),
    [onTakenOver, owner, closeSummary, forgetLead, toast],
  );

  // ── Apuntes del directo (`09` §6): `hooks/useLiveApuntesSync.ts` ──
  useLiveApuntesSync({
    role,
    code,
    sessionKey,
    view,
    broadcast,
    isCloud: () =>
      transportsRef.current.includes('cloud') && choir.mode !== 'off',
    cloudNode: !!choir.session,
    cloudApuntes: extras.apuntes,
    cloudSessionId: extras.state?.sessionId ?? null,
    deviceId: choir.deviceId,
  });

  // El código para dirigir sigue a mano tras reabrir la app.
  useEffect(() => {
    if (role !== 'master' || !code || masterPin) return;
    let cancelled = false;
    AsyncStorage.getItem(LEAD_CODE_KEY)
      .then((raw) => {
        if (cancelled || !raw) return;
        const saved = JSON.parse(raw) as { key?: string; pin?: string };
        if (saved.key === code && saved.pin) setMasterPin(saved.pin);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [role, code, masterPin]);

  const react = useCallback(
    (emoji: string) => {
      if (role === 'off' || !code) return;
      const r = {
        t: 'reaccion' as const,
        e: emoji,
        from: choir.deviceId,
        at: Date.now(),
      };
      broadcast({ type: 'event', event: r });
      if (choir.mode !== 'off') {
        cloudSendReaccion(code, choir.deviceId, r).catch(() => {});
      }
    },
    [role, code, choir.deviceId, choir.mode, broadcast],
  );

  // ── Camino local (lo engancha `services/live/local/`) ──
  const attachLocal = useCallback((link: LiveLink | null) => {
    localRef.current?.stop();
    localRef.current = link;
    setLocalAlive(!!link);
  }, []);
  const receiveLocal = useCallback(
    (msgs: LiveMessage[]) => {
      setLocalAlive(true);
      apply(msgs);
    },
    [apply],
  );
  const getMasterState = useCallback(
    () => ensureMasterState(),
    [ensureMasterState],
  );
  const becomeServer = useCallback(() => setRelayServing(true), []);

  // Solo por la wifi: el «fin» del maestro cierra el directo de quien sigue
  // (por la nube lo hace el borrado del nodo).
  const endRef = useRef<() => Promise<LiveSummary | null>>(async () => null);
  useEffect(() => {
    endRef.current = end;
  });
  const endedLocally =
    role === 'follower' && view.ended && !!localSession && choir.mode === 'off';
  useEffect(() => {
    if (endedLocally) void endRef.current();
  }, [endedLocally]);

  // ── Lo que sale de la vista ──
  const remote = useMemo<ChoirCurrentSong | null>(() => {
    if (role !== 'follower') return null;
    if (view.state?.song)
      return liveSongToCurrent(view.state.song, view.state.at);
    return choir.session?.current ?? null;
  }, [role, view.state, choir.session]);

  const catalogNewer =
    localOffer ||
    (!!view.state && view.state.catalogUpdatedAt > localCatalogUpdatedAt());

  const updateCatalog = useCallback(async () => {
    const link = localRef.current;
    if (localOffer && link?.acceptCatalog) {
      link.acceptCatalog();
      setLocalOffer(false);
      return;
    }
    try {
      await catalogStore.refresh({ force: true });
    } catch (e) {
      logger.warn('[directo] actualizar cantoral', e);
    }
  }, [localOffer]);

  // «Actualizar siempre sin preguntar».
  useEffect(() => {
    if (role === 'follower' && catalogNewer && prefs.autoCatalog) {
      void updateCatalog();
    }
  }, [role, catalogNewer, prefs.autoCatalog, updateCatalog]);

  // La sesión sigue en memoria sin red: por sí sola no dice que haya nube.
  const cloudUp = useCloudUp(role !== 'off' && !!choir.session);
  const via = useMemo<LiveTransport[]>(() => {
    const out: LiveTransport[] = [];
    if (localAlive) out.push('local');
    if (choir.session && cloudUp) out.push('cloud');
    return out;
  }, [localAlive, choir.session, cloudUp]);

  const serving =
    role === 'master' &&
    (view.state?.transports ?? transportsChoice).includes('local') &&
    (owner || relayServing);
  const masterPinHash = ownPinHash ?? extras.masterPinHash;

  const presence = useMemo(
    () => ({ ...extras.presence, ...localPresence }),
    [extras.presence, localPresence],
  );

  const masters = useMemo(
    () =>
      liveMasters(extras.masters, {
        deviceId: choir.deviceId,
        name: myName,
        leading: role === 'master',
      }),
    [extras.masters, choir.deviceId, myName, role],
  );

  const value = useMemo<LiveContextValue>(
    () => ({
      role,
      view,
      transports: view.state?.transports ?? transportsChoice,
      via,
      remote,
      free,
      setFree,
      presence,
      masterCount: Math.max(1, Object.keys(extras.masters).length),
      masters,
      catalogNewer,
      updateCatalog,
      prefs,
      setPrefs,
      lastSummary,
      clearSummary: () => setLastSummary(null),
      start,
      joinWithPin,
      publishSong,
      editRepertorio,
      setRepertorio,
      sendAviso,
      cueSection,
      startCountdown,
      clearCountdown,
      setReactionsOff,
      end,
      react,
      joinLocal,
      localError,
      localSession,
      serving,
      becomeServer,
      masterPinHash,
      masterPin,
      getMasterState,
      attachLocal,
      receiveLocal,
      setLocalAlive,
      setLocalOffer,
      setLocalPresence,
      reportLocalError,
    }),
    [
      role,
      view,
      transportsChoice,
      via,
      remote,
      free,
      setFree,
      presence,
      extras.masters,
      masters,
      catalogNewer,
      updateCatalog,
      prefs,
      setPrefs,
      lastSummary,
      start,
      joinWithPin,
      publishSong,
      editRepertorio,
      setRepertorio,
      sendAviso,
      cueSection,
      startCountdown,
      clearCountdown,
      setReactionsOff,
      end,
      react,
      joinLocal,
      localError,
      localSession,
      serving,
      becomeServer,
      masterPinHash,
      masterPin,
      getMasterState,
      attachLocal,
      receiveLocal,
    ],
  );

  return <LiveContext.Provider value={value}>{children}</LiveContext.Provider>;
}

const noop = () => {};
const noopAsync = async () => {};

/** Sin proveedor (tests, pantallas sueltas): un directo apagado. */
const OFF: LiveContextValue = {
  role: 'off',
  view: EMPTY_VIEW,
  transports: [],
  via: [],
  remote: null,
  free: false,
  setFree: noop,
  presence: {},
  masterCount: 0,
  masters: [],
  catalogNewer: false,
  updateCatalog: noopAsync,
  prefs: DEFAULT_LIVE_PREFS,
  setPrefs: noop,
  lastSummary: null,
  clearSummary: noop,
  start: noopAsync,
  joinWithPin: async () => 'no-live',
  publishSong: noop,
  editRepertorio: noop,
  setRepertorio: noop,
  sendAviso: noop,
  cueSection: noop,
  startCountdown: noop,
  clearCountdown: noop,
  setReactionsOff: noop,
  end: async () => null,
  react: noop,
  joinLocal: noop,
  localError: null,
  localSession: null,
  serving: false,
  becomeServer: noop,
  masterPinHash: null,
  masterPin: null,
  getMasterState: () => null,
  attachLocal: noop,
  receiveLocal: noop,
  setLocalAlive: noop,
  setLocalOffer: noop,
  setLocalPresence: noop,
  reportLocalError: noop,
};

export function useLive(): LiveContextValue {
  return useContext(LiveContext) ?? OFF;
}
