/**
 * La wifi del coro cuando va MAL (`services/live/local/`): móviles que se
 * quedan sin cobertura, sockets viejos que hablan tarde, mensajes a medias o
 * rotos, y el servidor que cambia de manos. Con cables de mentira y reloj
 * falso, para poder cortar en el sitio exacto; el camino feliz, por sockets
 * de verdad, está en `liveLocal.test.ts`.
 *
 * Lo que se protege: que quien sigue vuelva solo a la canción que suena, que
 * nadie sin el código cambie lo del coro y que no se llame al servidor sin
 * descanso.
 */
import {
  LocalClient,
  type LocalClientOptions,
} from '@/services/live/local/client';
import {
  MAX_LINE_CHARS,
  encodeLine,
  parseWire,
} from '@/services/live/local/framing';
import { LocalHub, type LocalHubOptions } from '@/services/live/local/hub';
import type { LiveSocket, WireMessage } from '@/services/live/local/wire';
import {
  initialState,
  nextState,
  pinHash,
  type LiveState,
} from '@/services/live/protocol';
import { sha256Hex } from '@/utils/sha256';

jest.mock('@/utils/logger', () => ({
  logger: {
    debug: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  },
}));

const CORO = 'coro-prueba-4f2a';
const SESION = `${CORO}-abc`;
const PIN = '1234';
const LATIDO = 1000;

/** Un cable entre un móvil y el servidor, que se puede cortar o congelar. */
class Cable {
  /** Lo que ha llegado al servidor desde el móvil. */
  subido: WireMessage[] = [];
  /** Lo que ha llegado al móvil desde el servidor. */
  bajado: WireMessage[] = [];
  /** Sin cobertura: lo que se escribe se pierde y nadie se entera. */
  congelado = false;
  cerradoPorMovil = false;
  cerradoPorServidor = false;
  private aMovil: (chunk: string) => void = () => {};
  private aServidor: (chunk: string) => void = () => {};
  private avisaMovil: () => void = () => {};
  private avisaServidor: () => void = () => {};

  readonly movil: LiveSocket = {
    write: (line) => {
      if (this.congelado) return;
      this.subido.push(JSON.parse(line) as WireMessage);
      this.aServidor(line);
    },
    end: () => {
      this.cerradoPorMovil = true;
    },
    onData: (cb) => (this.aMovil = cb),
    onClose: (cb) => (this.avisaMovil = cb),
  };
  readonly servidor: LiveSocket = {
    write: (line) => {
      if (!this.congelado) this.baja(line);
    },
    end: () => {
      this.cerradoPorServidor = true;
    },
    onData: (cb) => (this.aServidor = cb),
    onClose: (cb) => (this.avisaServidor = cb),
  };

  /** Texto crudo hacia el móvil, tal cual (a medias, roto…). */
  baja(texto: string): void {
    for (const l of texto.split('\n')) {
      try {
        this.bajado.push(JSON.parse(l) as WireMessage);
      } catch {
        // a medias o roto: solo interesa que llegue
      }
    }
    this.aMovil(texto);
  }
  manda(msg: WireMessage): void {
    this.baja(encodeLine(msg));
  }
  sube(texto: string): void {
    this.aServidor(texto);
  }
  /** El sistema avisa a los dos lados de que se ha cerrado. */
  corta(): void {
    this.avisaServidor();
    this.avisaMovil();
  }
}

const cancion = (filename: string) => ({
  category: 'navidad',
  filename,
  title: filename,
  transpose: 0,
  capoOverride: null,
});
const partida = (): LiveState =>
  initialState({
    sessionId: SESION,
    repertorio: { id: 'r', name: 'Villancicos', items: [] },
    by: { deviceId: 'base' },
    catalogUpdatedAt: 0,
    transports: ['local'],
    now: 1000,
  });
const suena = (de: LiveState, filename: string, at = Date.now()) =>
  nextState(
    de,
    { song: cancion(filename) as LiveState['song'], index: 0 },
    { deviceId: 'm' },
    at,
  );

const paradas: (() => void)[] = [];
beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(1_000_000_000_000);
});
afterEach(() => {
  while (paradas.length) paradas.pop()?.();
  jest.useRealTimers();
});

function servidor(o: Partial<LocalHubOptions> = {}): LocalHub {
  const hub = new LocalHub({
    serverId: 'base',
    sessionId: SESION,
    initialState: partida(),
    masterPinHash: pinHash(PIN, SESION),
    heartbeatMs: LATIDO,
    ...o,
  });
  hub.start();
  paradas.push(() => hub.stop());
  return hub;
}

/** Un móvil. `red.hub = null`: no hay nadie a quien llamar. */
function movil(
  id: string,
  red: { hub: LocalHub | null },
  o: Partial<LocalClientOptions> = {},
) {
  const cables: Cable[] = [];
  /** Cuándo se ha llamado al servidor (ms desde el principio). */
  const llamadas: number[] = [];
  const t0 = Date.now();
  const client = new LocalClient({
    deviceId: id,
    sessionId: SESION,
    getCatalogUpdatedAt: () => 0,
    heartbeatMs: LATIDO,
    reconnectBaseMs: 500,
    reconnectMaxMs: 4000,
    random: () => 0.5,
    ...o,
  });
  client.start(() => {
    const cable = new Cable();
    cables.push(cable);
    llamadas.push(Date.now() - t0);
    if (red.hub) red.hub.attach(cable.servidor);
    else setTimeout(() => cable.corta(), 0);
    return cable.movil;
  });
  paradas.push(() => client.stop());
  return {
    client,
    cables,
    llamadas,
    get cable() {
      return cables[cables.length - 1];
    },
    get cancion() {
      return client.getView().state?.song?.filename ?? null;
    },
  };
}
/** Un móvil conectado a un servidor que se escribe a mano. */
function aMano(o: Partial<LocalClientOptions> = {}) {
  const mudo = { attach: () => 0 } as unknown as LocalHub;
  const m = movil('s', { hub: mudo }, o);
  m.cable.manda({ op: 'welcome', serverId: 'base', state: partida() });
  return m;
}
const pasa = (ms: number) => jest.advanceTimersByTime(ms);

describe('el móvil que se cae y vuelve', () => {
  it('vuelve solo, y a la canción que suena AHORA, no a la de cuando se cayó', () => {
    const hub = servidor();
    const m = movil('s', { hub });
    hub.ownerCommand({ type: 'state', state: suena(hub.getState()!, 'a.cho') });
    expect(m.cancion).toBe('a.cho');
    m.cable.corta();
    hub.ownerCommand({ type: 'state', state: suena(hub.getState()!, 'b.cho') });
    // Mientras no está, se queda con lo último que vio: no en blanco.
    expect(m.cancion).toBe('a.cho');
    expect(m.client.getStatus()).toBe('reconnecting');
    pasa(500);
    expect(m.client.getStatus()).toBe('online');
    expect(m.cancion).toBe('b.cho');
  });

  it('sin cobertura y sin que nadie avise, lo nota por los latidos y vuelve', () => {
    const hub = servidor();
    const perdido = jest.fn();
    const m = movil('s', { hub }, { onServerLost: perdido });
    m.cable.congelado = true;
    pasa(2 * LATIDO);
    expect(perdido).not.toHaveBeenCalled();
    pasa(3 * LATIDO);
    expect(perdido).toHaveBeenCalledTimes(1);
    expect(m.client.getStatus()).toBe('online');
    expect(m.cables).toHaveLength(2);
  });

  it('el aviso de cierre de la conexión vieja no tira la nueva', () => {
    const hub = servidor();
    const m = movil('s', { hub });
    m.cable.congelado = true;
    pasa(5 * LATIDO);
    expect(m.cables).toHaveLength(2);
    m.cables[0].corta();
    pasa(4 * LATIDO);
    expect(m.client.getStatus()).toBe('online');
    expect(m.cables).toHaveLength(2);
  });

  it('lo que la conexión vieja entrega tarde no le cambia la canción', () => {
    const hub = servidor();
    const m = movil('s', { hub });
    m.cable.congelado = true;
    pasa(5 * LATIDO);
    const colado = { ...suena(partida(), 'vieja.cho'), seq: 99 };
    m.cables[0].manda({ type: 'state', state: colado });
    expect(m.cancion).toBeNull();
  });

  it('si no hay nadie, espera cada vez más: no llama sin parar', () => {
    const m = movil('s', { hub: null });
    pasa(20_000);
    const esperas = m.llamadas.slice(1).map((t, i) => t - m.llamadas[i]);
    // 0,5 s, 1 s, 2 s… hasta el tope de 4 s (con el azar a la mitad).
    expect(esperas.map((ms) => Math.round(ms / 100) / 10)).toEqual([
      0.5, 1, 2, 4, 4, 4, 4,
    ]);
  });

  it('tras volver, el siguiente corte se arregla rápido otra vez', () => {
    const red: { hub: LocalHub | null } = { hub: null };
    const m = movil('s', red);
    pasa(8000);
    red.hub = servidor();
    pasa(4000);
    expect(m.client.getStatus()).toBe('online');
    const antes = m.llamadas.length;
    m.cable.corta();
    pasa(500);
    expect(m.llamadas).toHaveLength(antes + 1);
    expect(m.client.getStatus()).toBe('online');
  });

  it('al volver a mirar el móvil conecta ya, y una sola vez', () => {
    const red: { hub: LocalHub | null } = { hub: null };
    const m = movil('s', red);
    pasa(8000);
    red.hub = servidor();
    const antes = m.llamadas.length;
    m.client.reconnectNow();
    expect(m.client.getStatus()).toBe('online');
    m.client.reconnectNow();
    pasa(10_000);
    // La llamada que estaba en espera ya no sale: cortaría la buena.
    expect(m.llamadas).toHaveLength(antes + 1);
  });

  it('al salir del directo cuelga y no vuelve a llamar', () => {
    const red: { hub: LocalHub | null } = { hub: servidor() };
    const m = movil('s', red);
    const cable = m.cable;
    m.client.stop();
    expect(cable.cerradoPorMovil).toBe(true);
    pasa(60_000);
    expect(m.cables).toHaveLength(1);

    const relojes = jest.getTimerCount();
    const sinNadie = movil('s2', { hub: null });
    pasa(400);
    const antes = sinNadie.llamadas.length;
    sinNadie.client.stop();
    // Nada en marcha de fondo gastando batería.
    expect(jest.getTimerCount()).toBe(relojes);
    pasa(60_000);
    expect(sinNadie.llamadas).toHaveLength(antes);
    expect(sinNadie.client.getStatus()).toBe('stopped');
  });

  it('lo que manda quien dirige sin conexión dice que no ha salido', () => {
    const hub = servidor();
    const m = movil('m', { hub }, { role: 'master', pin: PIN });
    const uno = suena(hub.getState()!, 'a.cho');
    expect(m.client.sendState(uno)).not.toBeNull();
    expect(hub.getState()?.song?.filename).toBe('a.cho');
    m.cable.corta();
    expect(m.client.sendState(suena(uno, 'b.cho'))).toBeNull();
    expect(hub.getState()?.song?.filename).toBe('a.cho');
  });
});

describe('mensajes a medias, rotos o que no tocan', () => {
  it('un mensaje cortado a la mitad no estropea el saludo de la conexión nueva', () => {
    const hub = servidor();
    const m = movil('s', { hub });
    m.cable.baja('{"type":"state","state":{"sessionId":"');
    m.cable.corta();
    hub.ownerCommand({ type: 'state', state: suena(hub.getState()!, 'b.cho') });
    pasa(500);
    expect(m.client.getStatus()).toBe('online');
    expect(m.cancion).toBe('b.cho');
  });

  it('una línea rota no se come la siguiente', () => {
    const m = aMano();
    const linea = encodeLine({
      type: 'state',
      state: suena(partida(), 'a.cho'),
    });
    m.cable.baja('{"type":"sta\n' + linea.slice(0, 20));
    m.cable.baja(linea.slice(20));
    expect(m.cancion).toBe('a.cho');
  });

  it('un estado atrasado no le devuelve a la canción anterior', () => {
    const m = aMano();
    const uno = suena(partida(), 'a.cho');
    const dos = suena(uno, 'b.cho');
    m.cable.manda({ type: 'state', state: dos });
    m.cable.manda({ type: 'state', state: uno });
    expect(m.cancion).toBe('b.cho');
  });

  it('un chorro sin fin corta y vuelve a llamar, no se queda sordo', () => {
    const m = aMano();
    m.cable.baja('x'.repeat(MAX_LINE_CHARS + 1));
    expect(m.client.getStatus()).toBe('reconnecting');
    pasa(500);
    expect(m.cables).toHaveLength(2);
  });

  it('un saludo del servidor con el estado roto no vale', () => {
    expect(
      parseWire({ op: 'welcome', serverId: 'b', state: { seq: 1 } }),
    ).toBeNull();
    expect(
      parseWire({ op: 'welcome', serverId: 'b', state: null }),
    ).not.toBeNull();
  });

  it('al servidor, un chorro sin fin de un móvil solo le cuesta ese móvil', () => {
    const hub = servidor();
    const malo = new Cable();
    hub.attach(malo.servidor);
    const bueno = movil('s', { hub });
    malo.sube('x'.repeat(MAX_LINE_CHARS + 1));
    expect(malo.cerradoPorServidor).toBe(true);
    expect(hub.connectionCount).toBe(1);
    hub.ownerCommand({ type: 'state', state: suena(hub.getState()!, 'a.cho') });
    expect(bueno.cancion).toBe('a.cho');
  });
});

describe('quién puede qué en el servidor', () => {
  it('quien no ha saludado ni recibe el directo ni mete nada', () => {
    const hub = servidor();
    const raro = new Cable();
    hub.attach(raro.servidor);
    hub.ownerCommand({ type: 'state', state: suena(hub.getState()!, 'a.cho') });
    expect(raro.bajado).toEqual([]);
    raro.movil.write(
      encodeLine({
        op: 'command',
        id: 1,
        msg: {
          type: 'event',
          event: { t: 'reaccion', e: '🔥', from: 'otra', at: Date.now() },
        },
      }),
    );
    expect(raro.bajado).toEqual([{ op: 'error', code: 'not-hello' }]);
    expect(hub.getView().reacciones).toEqual([]);
  });

  it('quien sigue no puede terminar el directo ni mandar avisos o apuntes', () => {
    const hub = servidor();
    const otra = movil('s2', { hub });
    const errores: string[] = [];
    const m = movil('s', { hub }, { onError: (c) => errores.push(c) });
    const at = Date.now();
    m.client.sendEvent({ t: 'fin', at });
    m.client.sendEvent({
      t: 'aviso',
      id: 'x',
      kind: 'texto',
      text: 'todos fuera',
      from: { deviceId: 's' },
      ttlMs: 5000,
      at,
    } as unknown as Parameters<LocalClient['sendEvent']>[0]);
    m.client.sendEvent({ t: 'apunte', id: 'a', deleted: true, from: 's', at });
    expect(errores).toEqual(['pin', 'pin', 'pin']);
    expect(otra.client.getView()).toMatchObject({
      ended: false,
      avisos: [],
      apuntes: [],
    });
  });

  it('el estado de OTRO directo no se cuela, ni de quien dirige', () => {
    const hub = servidor();
    const errores: string[] = [];
    const m = movil(
      'm',
      { hub },
      { role: 'master', pin: PIN, onError: (c) => errores.push(c) },
    );
    const s = movil('s', { hub });
    m.client.sendState({
      ...suena(hub.getState()!, 'ajena.cho'),
      sessionId: 'otro-directo',
      seq: 50,
    });
    expect(errores).toEqual(['bad-session']);
    expect(hub.getState()?.sessionId).toBe(SESION);
    expect(s.cancion).toBeNull();
  });
});

describe('quién está', () => {
  it('el móvil que se queda sin cobertura deja de salir entre quienes siguen', () => {
    const hub = servidor();
    const fijo = movil('fijo', { hub });
    const perdido = new Cable();
    hub.attach(perdido.servidor);
    perdido.movil.write(
      encodeLine({
        op: 'hello',
        deviceId: 'perdido',
        role: 'follower',
        catalogUpdatedAt: 0,
      }),
    );
    expect(Object.keys(hub.presence()).sort()).toEqual(['fijo', 'perdido']);
    pasa(6 * LATIDO);
    expect(Object.keys(hub.presence())).toEqual(['fijo']);
    expect(perdido.cerradoPorServidor).toBe(true);
    expect(fijo.client.getStatus()).toBe('online');
  });

  it('el mismo móvil que vuelve no cuenta dos veces', () => {
    const hub = servidor();
    const m = movil('s', { hub });
    const vieja = m.cable;
    vieja.congelado = true;
    m.client.stop();
    movil('s', { hub });
    expect(hub.connectionCount).toBe(1);
    expect(vieja.cerradoPorServidor).toBe(true);
  });

  it('quien dirige y se reconecta no pierde su turno para el relevo', () => {
    const hub = servidor();
    const uno = movil('uno', { hub }, { role: 'master', pin: PIN });
    pasa(2000);
    movil('dos', { hub }, { role: 'master', pin: PIN });
    uno.cable.corta();
    pasa(500);
    const orden = hub
      .masters()
      .sort((a, b) => a.joinedAt - b.joinedAt)
      .map((x) => x.deviceId);
    expect(orden).toEqual(['uno', 'dos']);
  });
});

describe('el relevo: otro móvil pasa a servir', () => {
  it('nadie pierde la canción, y quien toma el mando sigue mandando', () => {
    const hub = servidor();
    const red: { hub: LocalHub | null } = { hub };
    const m = movil('m', red, { role: 'master', pin: PIN });
    const s = movil('s', red);
    m.client.sendState(suena(hub.getState()!, 'a.cho'));
    const heredado = m.client.getView().state;
    hub.stop();
    red.hub = servidor({ serverId: 'm', initialState: heredado });
    m.cable.corta();
    s.cable.corta();
    expect(s.cancion).toBe('a.cho');
    pasa(500);
    expect(s.client.getStatus()).toBe('online');
    expect(s.cancion).toBe('a.cho');
    m.client.sendState(suena(heredado!, 'b.cho'));
    expect(s.cancion).toBe('b.cho');
  });

  it('un servidor que arranca de cero no deja en blanco a quien ya seguía', () => {
    const hub = servidor();
    const red: { hub: LocalHub | null } = { hub };
    const s = movil('s', red);
    hub.ownerCommand({ type: 'state', state: suena(hub.getState()!, 'a.cho') });
    hub.stop();
    red.hub = servidor({ serverId: 'm', initialState: null });
    s.cable.corta();
    pasa(500);
    expect(s.client.getStatus()).toBe('online');
    expect(s.cancion).toBe('a.cho');
  });
});

describe('el cantoral por la wifi, con tropiezos', () => {
  const texto = JSON.stringify({ v: 1, relleno: 'a'.repeat(40) });
  const trozos = texto.match(/.{1,10}/g)!;
  const oferta = {
    op: 'catalog-offer' as const,
    updatedAt: 9,
    bytes: texto.length,
    sha256: sha256Hex(texto),
    chunks: trozos.length,
  };
  const trozo = (i: number): WireMessage => ({
    op: 'catalog-chunk',
    updatedAt: 9,
    i,
    n: trozos.length,
    data: trozos[i],
  });

  it('un trozo repetido o adelantado no lo estropea', () => {
    const llega = jest.fn();
    const m = aMano({ autoAcceptCatalog: true, onCatalog: llega });
    m.cable.manda(oferta);
    m.cable.manda(trozo(0));
    m.cable.manda(trozo(0));
    m.cable.manda(trozo(3));
    for (let i = 1; i < trozos.length; i++) m.cable.manda(trozo(i));
    expect(llega).toHaveBeenCalledTimes(1);
    expect(llega.mock.calls[0]).toEqual([JSON.parse(texto), 9]);
  });

  it('uno más viejo que el suyo ni se ofrece ni se descarga', () => {
    const ofrece = jest.fn();
    const m = aMano({
      autoAcceptCatalog: true,
      getCatalogUpdatedAt: () => 9,
      onCatalogOffer: ofrece,
    });
    m.cable.manda(oferta);
    expect(ofrece).not.toHaveBeenCalled();
    expect(m.cable.subido.some((x) => 'op' in x && x.op !== 'hello')).toBe(
      false,
    );
  });

  it('uno que se para a mitad no deja a los demás esperando para siempre', () => {
    const hub = servidor({
      maxTransfers: 1,
      chunkSize: 10,
      transferIdleMs: 5000,
    });
    hub.setCatalog(9, texto);
    // Saluda, pide el primer trozo y ya no pide más (pero sigue vivo).
    const parado = new Cable();
    parado.movil.onData(() => {});
    hub.attach(parado.servidor);
    const dice = (msg: WireMessage) => parado.movil.write(encodeLine(msg));
    dice({
      op: 'hello',
      deviceId: 'parado',
      role: 'follower',
      catalogUpdatedAt: 0,
    });
    dice({
      op: 'catalog-request',
      updatedAt: 9,
      sha256: oferta.sha256,
      from: 0,
      count: 1,
    });
    const llega = jest.fn();
    movil('s', { hub }, { autoAcceptCatalog: true, onCatalog: llega });
    for (let i = 0; i < 4; i++) {
      pasa(LATIDO);
      dice({ op: 'pong', at: Date.now() });
    }
    expect(llega).not.toHaveBeenCalled();
    for (let i = 0; i < 4; i++) {
      pasa(LATIDO);
      dice({ op: 'pong', at: Date.now() });
    }
    expect(llega).toHaveBeenCalledTimes(1);
    expect(hub.connectionCount).toBe(2);
  });
});
