/**
 * El directo de punta a punta en un aparato: `ChoirSessionProvider`,
 * `LiveProvider` y `LocalLiveBridge` de verdad, contra una nube de mentira
 * (como RTDB: tira lo vacío y sin red deja las escrituras en cola) y una wifi
 * de mentira (el `LocalHub` de verdad al otro lado de un cable en memoria).
 */
import React from 'react';
import { act, renderHook } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import LocalLiveBridge from '@/components/live/LocalLiveBridge';
import {
  ChoirSessionProvider,
  useChoirSession,
} from '@/contexts/ChoirSessionContext';
import { LiveProvider, useLive } from '@/contexts/LiveContext';
import { LocalHub } from '@/services/live/local/hub';
import type { LiveSocket } from '@/services/live/local/wire';
import {
  initialState,
  nextState,
  pinHash,
  type LiveState,
} from '@/services/live/protocol';

// ─── La nube ─────────────────────────────────────────────────────────────────

jest.mock('firebase/database', () => {
  let tree: any = {};
  let online = true;
  let queue: (() => void)[] = [];
  const subs = new Set<{ path: string; cb: (s: any) => void }>();
  const parts = (p: string) => p.split('/').filter(Boolean);
  // Como RTDB: ni null ni objetos o listas vacías.
  const prune = (v: any): any => {
    if (v === null || v === undefined) return null;
    if (typeof v !== 'object') return v;
    const out: any = Array.isArray(v) ? [] : {};
    let n = 0;
    for (const [k, x] of Object.entries(v)) {
      const y = prune(x);
      if (y === null) continue;
      out[k] = y;
      n++;
    }
    return n ? out : null;
  };
  const read = (p: string) => {
    let cur = tree;
    for (const k of parts(p)) cur = cur?.[k];
    return cur == null ? null : JSON.parse(JSON.stringify(cur));
  };
  const write = (p: string, v: any) => {
    const ks = parts(p);
    let cur = tree;
    for (const k of ks.slice(0, -1)) cur = cur[k] ??= {};
    cur[ks[ks.length - 1]] = v === undefined ? null : v;
    tree = prune(tree) ?? {};
  };
  const snap = (p: string) => {
    const v = read(p);
    return { exists: () => v !== null, val: () => v };
  };
  const fire = () => subs.forEach((s) => s.cb(snap(s.path)));
  const op = (run: () => any) =>
    new Promise<any>((resolve) => {
      const go = () => resolve(run());
      if (online) go();
      else queue.push(go);
    });
  return {
    getDatabase: () => ({}),
    ref: (_db: any, path = '') => ({ path }),
    get: (r: any) =>
      online
        ? Promise.resolve(snap(r.path))
        : Promise.reject(new Error('Client is offline.')),
    set: (r: any, v: any) => op(() => (write(r.path, v), fire())),
    remove: (r: any) => op(() => (write(r.path, null), fire())),
    update: (r: any, patch: any) =>
      op(() => {
        for (const [k, v] of Object.entries(patch)) write(`${r.path}/${k}`, v);
        fire();
      }),
    runTransaction: (r: any, fn: any) =>
      op(() => {
        const next = fn(read(r.path));
        if (next === undefined) return { committed: false };
        write(r.path, next);
        fire();
        return { committed: true };
      }),
    onValue: (r: any, cb: any) => {
      const s = { path: r.path, cb };
      subs.add(s);
      if (online) cb(snap(r.path));
      return () => subs.delete(s);
    },
    onDisconnect: () => ({ remove: () => Promise.resolve() }),
    __cloud: {
      read,
      write: (p: string, v: any) => {
        write(p, v);
        fire();
      },
      reset: () => {
        tree = {};
        online = true;
        queue = [];
        subs.clear();
      },
      offline: () => {
        online = false;
      },
      online: () => {
        online = true;
        queue.splice(0).forEach((go) => go());
        fire();
      },
    },
  };
});
const cloud = jest.requireMock('firebase/database').__cloud as {
  read: (path: string) => any;
  write: (path: string, v: unknown) => void;
  reset: () => void;
  offline: () => void;
  online: () => void;
};

// ─── La wifi del coro ────────────────────────────────────────────────────────

interface Wifi {
  /** `host:puerto` → el servidor que hay ahí. */
  hubs: Map<string, LocalHub>;
  /** Los servidores que ha abierto este aparato. */
  own: LocalHub[];
  finders: ((f: any) => void)[];
}
const mockWifi: Wifi = { hubs: new Map(), own: [], finders: [] };
const mockCables = new Set<() => void>();

/** Un cable entre el cliente y el hub (cada escritura llega en otra vuelta). */
function mockDial(at: string): LiveSocket {
  let closed = false;
  const ends = [0, 1].map(() => ({
    data: null as ((s: string) => void) | null,
    close: null as (() => void) | null,
  }));
  const close = () => {
    if (closed) return;
    closed = true;
    mockCables.delete(close);
    queueMicrotask(() => ends.forEach((e) => e.close?.()));
  };
  const side = (me: number): LiveSocket => ({
    write: (line) =>
      queueMicrotask(() => {
        if (!closed) ends[1 - me].data?.(line);
      }),
    end: close,
    onData: (cb) => {
      ends[me].data = cb;
    },
    onClose: (cb) => {
      ends[me].close = cb;
    },
  });
  const hub = mockWifi.hubs.get(at);
  if (hub) {
    mockCables.add(close);
    hub.attach(side(1));
  } else close();
  return side(0);
}

jest.mock('@/services/live/local/native', () => ({
  LOCAL_LIVE_AVAILABLE: true,
  startLocalServer: async (hub: any) => {
    mockWifi.own.push(hub);
    return { port: 1, stop: async () => hub.stop() };
  },
  connectLocal: (host: string, port: number, client: any) => {
    client.start(() => mockDial(`${host}:${port}`));
    return () => client.stop();
  },
  discoverLive: (onFound: any) => {
    mockWifi.finders.push(onFound);
    return () => {
      mockWifi.finders = mockWifi.finders.filter((f) => f !== onFound);
    };
  },
}));

// ─── Lo demás ────────────────────────────────────────────────────────────────

jest.mock('@/utils/firebaseApp', () => ({ getFirebaseApp: () => ({}) }));
jest.mock('expo-keep-awake', () => ({
  activateKeepAwakeAsync: jest.fn(async () => {}),
  deactivateKeepAwake: jest.fn(async () => {}),
}));
jest.mock('@/services/catalog', () => ({
  catalogStore: {
    getState: () => ({ catalog: null }),
    subscribe: () => () => {},
    refresh: async () => {},
    applyExternal: async () => {},
  },
}));
jest.mock('@/hooks/useLiveApuntesSync', () => ({
  useLiveApuntesSync: () => {},
}));
jest.mock('@/hooks/useMyChoir', () => ({
  useMyChoir: () => ({ choir: null }),
}));

const KEY = '1234';
const PIN = '4321';
const SESSION = `${KEY}-abc`;
const node = `choirSessions/${KEY}`;

const song = (filename: string) => ({
  filename,
  transpose: 0,
  title: filename,
  content: `letra de ${filename}`,
});

function remoteState(over: Partial<LiveState> = {}): LiveState {
  return {
    ...initialState({
      sessionId: SESSION,
      repertorio: {
        id: 'otro',
        name: 'Ensayo',
        items: [{ category: 'x', filename: 'a.cho', title: 'A' }],
      },
      by: { deviceId: 'maestro', name: 'Quien dirige' },
      catalogUpdatedAt: 0,
      transports: ['local'],
      now: Date.now(),
    }),
    ...over,
  };
}

function openHub(at: string, state = remoteState(), serverId = 'maestro') {
  const hub = new LocalHub({
    serverId,
    sessionId: SESSION,
    initialState: state,
    masterPinHash: pinHash(PIN, SESSION),
  });
  hub.start();
  mockWifi.hubs.set(at, hub);
  return hub;
}

/** El servidor desaparece de golpe (móvil bloqueado, sin batería). */
function killHub(at: string) {
  mockWifi.hubs.get(at)?.stop();
  mockWifi.hubs.delete(at);
}

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <ChoirSessionProvider>
    <LiveProvider>
      <LocalLiveBridge />
      {children}
    </LiveProvider>
  </ChoirSessionProvider>
);

const tick = (ms = 0) =>
  act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });

async function mount() {
  const hook = await renderHook(
    () => ({ live: useLive(), choir: useChoirSession() }),
    { wrapper },
  );
  await tick();
  expect(hook.result.current.choir.deviceId).not.toBe('');
  return hook.result;
}

beforeEach(async () => {
  jest.useFakeTimers();
  await AsyncStorage.clear();
  cloud.reset();
});
afterEach(() => {
  for (const hub of [...mockWifi.hubs.values(), ...mockWifi.own]) hub.stop();
  mockWifi.hubs.clear();
  mockWifi.own = [];
  mockWifi.finders = [];
  jest.useRealTimers();
});

describe('seguir por la wifi del coro («Cerca de ti»)', () => {
  it('tocar el directo encontrado conecta y trae lo que suena', async () => {
    const hub = openHub('10.0.0.1:1');
    const r = await mount();
    await act(async () => {
      r.current.live.joinLocal({
        sessionId: SESSION,
        host: '10.0.0.1',
        port: 1,
      });
    });
    await tick(100);
    expect(r.current.live.view.state?.repertorio.name).toBe('Ensayo');
    await act(async () => {
      hub.ownerCommand({
        type: 'state',
        state: nextState(
          hub.getState()!,
          { song: { category: 'x', filename: 'b.cho', contentHash: 'h' } },
          { deviceId: 'maestro' },
          Date.now(),
        ),
      });
    });
    await tick(100);
    expect(r.current.live.remote?.filename).toBe('b.cho');
    expect(r.current.live.via).toEqual(['local']);
  });

  it('mientras nadie contesta no dice que va por la wifi', async () => {
    const r = await mount();
    await act(async () => {
      r.current.live.joinLocal({
        sessionId: SESSION,
        host: '10.0.0.9',
        port: 1,
      });
    });
    expect(r.current.live.via).toEqual([]);
  });

  it('si quien servía se cae, sigue a quien toma el relevo', async () => {
    openHub('10.0.0.1:1');
    const r = await mount();
    await act(async () => {
      r.current.live.joinLocal({
        sessionId: SESSION,
        host: '10.0.0.1',
        port: 1,
      });
    });
    await tick(100);
    expect(r.current.live.via).toEqual(['local']);

    killHub('10.0.0.1:1');
    await tick(100);
    openHub(
      '10.0.0.2:1',
      remoteState({
        seq: 9,
        song: { category: 'x', filename: 'b.cho', contentHash: 'h' },
      }),
      'otro',
    );
    await act(async () => {
      mockWifi.finders.forEach((f) =>
        f({
          service: 's2',
          title: 'Ensayo',
          sessionId: SESSION,
          serverId: 'otro',
          host: '10.0.0.2',
          port: 1,
        }),
      );
    });
    await tick(100);
    expect(r.current.live.via).toEqual(['local']);
    expect(r.current.live.remote?.filename).toBe('b.cho');
  });

  it('entrar a dirigir por la wifi con el código manda de verdad', async () => {
    const hub = openHub('10.0.0.1:1');
    const r = await mount();
    await act(async () => {
      r.current.live.joinLocal(
        { sessionId: SESSION, host: '10.0.0.1', port: 1 },
        PIN,
      );
    });
    await tick(100);
    await act(async () => {
      r.current.live.publishSong(song('b.cho') as any);
    });
    await tick(100);
    expect(hub.getState()?.song?.filename).toBe('b.cho');
    expect(r.current.live.masterPinHash).toBe(pinHash(PIN, SESSION));
  });
});

it('a quien entra a dirigir por la wifi no se le pierde la canción de antes de conectar', async () => {
  const hub = openHub('10.0.0.1:1');
  const r = await mount();
  await act(async () => {
    r.current.live.joinLocal(
      { sessionId: SESSION, host: '10.0.0.1', port: 1 },
      PIN,
    );
  });
  await act(async () => {
    r.current.live.publishSong(song('b.cho') as any);
  });
  await tick(100);
  await tick(100);
  expect(hub.getState()?.song?.filename).toBe('b.cho');
  expect(hub.getState()?.repertorio.name).toBe('Ensayo');
});

describe('quien dirige reabre la app', () => {
  const reopen = async () => {
    // El mismo aparato que lo abrió: si fuera otro, le habrían tomado el mando.
    await AsyncStorage.setItem('@mcm_device_id', 'yo');
    await AsyncStorage.setItem(
      '@mcm_choir_session_v1',
      JSON.stringify({ mode: 'master', code: KEY, owner: true }),
    );
    cloud.write(node, {
      expiresAt: Date.now() + 3_600_000,
      master: { deviceId: 'yo' },
      playlist: [{ filename: 'a.cho', transpose: 0 }],
      state: remoteState({ transports: ['cloud'], seq: 5 }),
    });
  };

  it('abrir una canción antes de que conteste la nube no borra el repertorio', async () => {
    await reopen();
    cloud.offline();
    const r = await mount();
    await tick();
    expect(r.current.live.role).toBe('master');
    await act(async () => {
      r.current.live.publishSong(song('a.cho') as any);
    });
    await act(async () => cloud.online());
    await tick(100);
    const state = cloud.read(`${node}/state`);
    expect(state.sessionId).toBe(SESSION);
    expect(state.repertorio.name).toBe('Ensayo');
    // Y la canción llega, con su sitio en la lista.
    expect(state.song.filename).toBe('a.cho');
    expect(state.index).toBe(0);
  });
});

it('dirigiendo la que cierra (la misma que abre), quien sigue ve su sitio en la lista', async () => {
  const items = ['a.cho', 'b.cho', 'a.cho'].map((filename) => ({
    category: 'x',
    filename,
    title: filename,
  }));
  const hub = openHub(
    '10.0.0.1:1',
    remoteState({ repertorio: { id: 'otro', name: 'Ensayo', items } }),
  );
  const r = await mount();
  await act(async () => {
    r.current.live.joinLocal(
      { sessionId: SESSION, host: '10.0.0.1', port: 1 },
      PIN,
    );
  });
  await tick(100);
  await act(async () => {
    r.current.live.publishSong(song('a.cho') as any, 1);
  });
  await tick(100);
  expect(hub.getState()?.index).toBe(2);
});
