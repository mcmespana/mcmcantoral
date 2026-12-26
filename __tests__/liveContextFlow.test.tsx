/**
 * El directo POR LA NUBE de punta a punta, con varios aparatos de verdad
 * (los proveedores de la app) sobre una base de datos de mentira.
 *
 * Si esto se rompe: el coro se queda mirando otra canción, un móvil que solo
 * sigue le cambia la pantalla a los demás, al cerrar se pierden los apuntes
 * del coro o un aparato que ya se ha ido sigue recibiendo el directo.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createChoirSession,
  fetchLiveChoirSession,
  publishChoirCurrent,
} from '@/services/choirSessionService';
import {
  initialState,
  nextState,
  type LiveState,
} from '@/services/live/protocol';
import {
  KEY,
  PIN,
  abre,
  aparato,
  apagaTodos,
  pasa,
  repertorio,
  sigue,
  suena,
} from './helpers/liveDevice';
import { FakeRtdb } from './helpers/rtdbFake';

jest.mock('@/services/catalog/files', () => {
  const { memoryFiles } = jest.requireActual('@/services/catalog/filesTypes');
  return { makeFiles: () => memoryFiles(), catalogFiles: memoryFiles() };
});

// Los avisos de «sin nube» son parte de lo que se prueba.
jest.mock('@/utils/logger', () => ({
  logger: {
    debug: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  },
}));

const NODO = `choirSessions/${KEY}`;
let db: FakeRtdb;

beforeEach(async () => {
  jest.useFakeTimers();
  jest.setSystemTime(1_000_000_000_000);
  await AsyncStorage.clear();
  db = new FakeRtdb();
  db.install();
});
afterEach(async () => {
  await apagaTodos();
  jest.useRealTimers();
});

const estado = () => db.value(`${NODO}/state`) as LiveState;

/** Quien dirige (con «a» sonando) y quien le sigue. */
async function enMarcha(files = ['a.cho', 'b.cho', 'c.cho']) {
  const maestro = await aparato('m', { nombre: 'David' });
  await abre(maestro, files);
  await maestro.haz(({ live }) => live.publishSong(suena('a.cho')));
  const seguidor = await aparato('s', { nombre: 'Ana' });
  await sigue(seguidor);
  await pasa(1000);
  return { maestro, seguidor };
}

describe('seguir al maestro', () => {
  it('quien entra con el directo empezado ve ya la canción, con su letra y su tono', async () => {
    const maestro = await aparato('m');
    await abre(maestro, ['a.cho', 'b.cho']);
    await maestro.haz(({ live }) =>
      live.publishSong(suena('b.cho', { transpose: 2, capoOverride: 3 })),
    );
    const seguidor = await aparato('s');
    await sigue(seguidor);
    expect(seguidor.live.role).toBe('follower');
    expect(seguidor.live.remote).toMatchObject({
      filename: 'b.cho',
      transpose: 2,
      capoOverride: 3,
      content: '[C]Letra de b.cho',
    });
    expect(seguidor.live.view.state?.index).toBe(1);
  });

  it('cada cambio de canción le llega, y la sección marcada no pasa a la siguiente', async () => {
    const { maestro, seguidor } = await enMarcha();
    await maestro.haz(({ live }) => live.cueSection(2, 'Estribillo'));
    expect(seguidor.live.view.state?.section).toBe(2);
    expect(seguidor.live.view.state?.sectionCue?.label).toBe('Estribillo');

    // Cambiar el tono de la MISMA canción no quita la marca.
    await maestro.haz(({ live }) =>
      live.publishSong(suena('a.cho', { transpose: 1 })),
    );
    expect(seguidor.live.remote?.transpose).toBe(1);
    expect(seguidor.live.view.state?.section).toBe(2);

    await maestro.haz(({ live }) => live.publishSong(suena('c.cho')));
    expect(seguidor.live.remote?.filename).toBe('c.cho');
    expect(seguidor.live.view.state?.index).toBe(2);
    expect(seguidor.live.view.state?.section ?? null).toBeNull();
    expect(seguidor.live.view.state?.sectionCue ?? null).toBeNull();
  });

  it('una canción fuera del repertorio también se sigue, sin mover la lista', async () => {
    const { maestro, seguidor } = await enMarcha();
    await maestro.haz(({ live }) => live.publishSong(suena('sorpresa.cho')));
    expect(seguidor.live.remote?.filename).toBe('sorpresa.cho');
    expect(seguidor.live.view.state?.index).toBe(-1);
    expect(seguidor.live.view.state?.repertorio.items).toHaveLength(3);
  });

  it('MCM App (que solo lee `current` y `playlist`) recibe lo mismo', async () => {
    const { maestro } = await enMarcha();
    await maestro.haz(({ live }) =>
      live.publishSong(suena('b.cho', { transpose: -1 })),
    );
    expect(db.value(`${NODO}/current`)).toMatchObject({
      filename: 'b.cho',
      transpose: -1,
      content: '[C]Letra de b.cho',
    });
    await maestro.haz(({ live }) =>
      live.setRepertorio({
        id: 'tarde',
        name: 'Tarde',
        items: [
          { category: 'navidad', filename: 'z.cho', transpose: 4 },
          { category: 'navidad', filename: 'b.cho' },
        ],
      }),
    );
    expect(db.value(`${NODO}/playlist`)).toMatchObject([
      { filename: 'z.cho', transpose: 4, order: 0 },
      { filename: 'b.cho', transpose: 0, order: 1 },
    ]);
    // La que suena sigue sonando, en su sitio de la lista nueva.
    expect(estado().song?.filename).toBe('b.cho');
    expect(estado().index).toBe(1);
  });

  it('reordenar y quitar en marcha llega a todos sin mover la que suena', async () => {
    const { maestro, seguidor } = await enMarcha();
    await maestro.haz(({ live }) => live.publishSong(suena('b.cho')));
    await maestro.haz(({ live }) =>
      live.editRepertorio({ t: 'remove', at: 0 }),
    );
    expect(seguidor.live.remote?.filename).toBe('b.cho');
    expect(seguidor.live.view.state?.index).toBe(0);
    expect(
      seguidor.live.view.state?.repertorio.items.map((i) => i.filename),
    ).toEqual(['b.cho', 'c.cho']);
    expect(db.value(`${NODO}/playlist`)).toMatchObject([
      { filename: 'b.cho' },
      { filename: 'c.cho' },
    ]);
  });

  it('un maestro de MCM App (sin `state`) también se sigue', async () => {
    db.put(NODO, {
      v: 1,
      master: { deviceId: 'viejo', lastSeen: 1 },
      startedAt: Date.now(),
      expiresAt: Date.now() + 3_600_000,
      current: { filename: 'vieja.cho', transpose: 0, updatedAt: 5 },
    });
    const seguidor = await aparato('s');
    await sigue(seguidor);
    expect(seguidor.live.remote?.filename).toBe('vieja.cho');
  });

  it('ir por libre es de este directo: en otro se vuelve a seguir', async () => {
    const { seguidor } = await enMarcha();
    await seguidor.haz(({ live }) => live.setFree(true));
    expect(seguidor.live.free).toBe(true);
    await seguidor.haz(({ live }) => live.end());
    await sigue(seguidor, '1234');
    expect(seguidor.live.free).toBe(false);
  });
});

describe('quien sigue nunca manda', () => {
  it('ninguna de las órdenes de dirigir escribe nada ni cambia lo que ven los demás', async () => {
    const { maestro, seguidor } = await enMarcha();
    const antes = db.value(NODO);
    db.writes = [];
    await seguidor.haz(({ live }) => {
      live.publishSong(suena('c.cho'));
      live.editRepertorio({ t: 'remove', at: 0 });
      live.setRepertorio({ id: 'x', name: 'x', items: [] });
      live.sendAviso({ kind: 'cinta', text: 'Hola' });
      live.cueSection(3, 'Puente');
      live.startCountdown('Bloque 2', 60_000);
      live.clearCountdown();
      live.setReactionsOff(true);
    });
    expect(db.writes).toEqual([]);
    expect(db.value(NODO)).toEqual(antes);
    expect(seguidor.live.remote?.filename).toBe('a.cho');
    expect(maestro.live.view.state?.song?.filename).toBe('a.cho');
  });

  it('en toda su estancia solo escribe su presencia y su reacción, bajo su nombre', async () => {
    const { maestro, seguidor } = await enMarcha();
    db.writes = [];
    await seguidor.haz(({ live }) => live.react('🔥'));
    await pasa(61_000);
    await seguidor.haz(({ live }) => live.end());
    expect(maestro.live.role).toBe('master');
    const rutas = new Set(db.writes.map((w) => w.path));
    expect([...rutas].sort()).toEqual([
      `${NODO}/presence/s`,
      `${NODO}/presence/s/at`,
      `${NODO}/reacciones/s`,
    ]);
  });
});

describe('dirigir entre varios', () => {
  it('con el código entra a dirigir, los dos mandan y nadie pisa a nadie', async () => {
    const { maestro, seguidor } = await enMarcha();
    const otro = await aparato('m2', { nombre: 'Lucía' });
    let r = '';
    await otro.haz(async ({ live }) => {
      r = await live.joinWithPin(KEY, ` ${PIN} `);
    });
    expect(r).toBe('ok');
    expect(otro.live.role).toBe('master');
    expect(otro.live.view.state?.song?.filename).toBe('a.cho');

    await otro.haz(({ live }) => live.publishSong(suena('b.cho')));
    expect(seguidor.live.remote?.filename).toBe('b.cho');
    // El primero sigue desde lo último de la otra, no desde lo suyo viejo.
    await maestro.haz(({ live }) => live.cueSection(1, 'Estrofa 2'));
    expect(seguidor.live.remote?.filename).toBe('b.cho');
    expect(seguidor.live.view.state?.section).toBe(1);
    await otro.haz(({ live }) => live.publishSong(suena('c.cho')));
    expect(seguidor.live.remote?.filename).toBe('c.cho');
    expect(maestro.live.view.state?.song?.filename).toBe('c.cho');
    expect(maestro.live.masters.map((m) => m.name)).toEqual(['David', 'Lucía']);
  });

  it('con un código que no es, o en un directo sin código, no se dirige', async () => {
    await enMarcha();
    const otro = await aparato('x');
    db.writes = [];
    const entra = (key: string, pin: string) =>
      otro.haz(({ live }) => live.joinWithPin(key, pin));
    expect(await entra(KEY, '9999')).toBe('bad-pin');
    expect(await entra('4321', PIN)).toBe('no-live');
    await otro.haz(() => db.put(`${NODO}/masterPinHash`, null));
    expect(await entra(KEY, PIN)).toBe('no-pin');
    expect(otro.live.role).toBe('off');
    expect(db.writes).toEqual([]);
  });

  it('quien entró con el código deja de dirigir y el directo sigue para todos', async () => {
    const { maestro, seguidor } = await enMarcha();
    const otro = await aparato('m2', { nombre: 'Lucía' });
    await otro.haz(({ live }) => live.joinWithPin(KEY, PIN));
    expect(maestro.live.masterCount).toBe(2);
    await otro.haz(({ live }) => live.end());
    expect(otro.live.role).toBe('off');
    expect(maestro.live.role).toBe('master');
    expect(maestro.live.masterCount).toBe(1);
    expect(seguidor.live.remote?.filename).toBe('a.cho');
    await maestro.haz(({ live }) => live.publishSong(suena('b.cho')));
    expect(seguidor.live.remote?.filename).toBe('b.cho');
  });

  it('el relevo: si el primero se queda sin móvil, quien entró con el código sigue llevando al coro', async () => {
    const { maestro, seguidor } = await enMarcha();
    const otro = await aparato('m2');
    await otro.haz(({ live }) => live.joinWithPin(KEY, PIN));
    await maestro.apaga();
    await otro.haz(({ live }) => live.publishSong(suena('c.cho')));
    expect(seguidor.live.remote?.filename).toBe('c.cho');
    expect(seguidor.live.view.state?.repertorio.items).toHaveLength(3);
  });
});

describe('cortes y mensajes raros', () => {
  it('un estado atrasado de la nube no devuelve al coro a la canción anterior', async () => {
    const { maestro } = await enMarcha();
    const viejo = estado();
    await maestro.haz(({ live }) => live.publishSong(suena('b.cho')));
    await maestro.haz(() => db.put(`${NODO}/state`, viejo));
    expect(maestro.live.view.state?.song?.filename).toBe('b.cho');
    // Y lo siguiente que publique sale por encima de todo lo anterior.
    await maestro.haz(({ live }) => live.publishSong(suena('c.cho')));
    expect(estado().song?.filename).toBe('c.cho');
    expect(estado().seq).toBeGreaterThan(viejo.seq + 1);
  });

  it('un `state` roto en el nodo no deja en blanco a quien sigue', async () => {
    const { maestro, seguidor } = await enMarcha();
    await maestro.haz(() => db.put(`${NODO}/state`, 'basura'));
    expect(seguidor.live.remote?.filename).toBe('a.cho');
    await maestro.haz(() =>
      db.put(`${NODO}/avisos`, { x: 'roto', y: { t: 'otro' } }),
    );
    expect(seguidor.live.view.avisos).toEqual([]);
    expect(seguidor.live.remote?.filename).toBe('a.cho');
  });

  it('quien sigue cierra y abre la app: vuelve solo a la canción que suena', async () => {
    const { maestro, seguidor } = await enMarcha();
    await seguidor.apaga();
    await maestro.haz(({ live }) => live.publishSong(suena('c.cho')));
    const otraVez = await aparato('s', {
      guardada: { mode: 'slave', code: KEY },
    });
    expect(otraVez.live.role).toBe('follower');
    expect(otraVez.live.remote?.filename).toBe('c.cho');
  });

  it('quien dirige cierra y abre la app: mismo directo, misma lista, y el código sigue valiendo', async () => {
    const { maestro, seguidor } = await enMarcha();
    const antes = estado();
    await maestro.apaga();
    await pasa(60_000);
    const otraVez = await aparato('m', {
      nombre: 'David',
      guardada: { mode: 'master', code: KEY, owner: true },
    });
    expect(otraVez.live.role).toBe('master');
    expect(otraVez.live.masterPin).toBe(PIN);
    await otraVez.haz(({ live }) => live.publishSong(suena('b.cho')));
    expect(estado().sessionId).toBe(antes.sessionId);
    expect(estado().seq).toBe(antes.seq + 1);
    expect(estado().repertorio).toEqual(antes.repertorio);
    expect(seguidor.live.remote?.filename).toBe('b.cho');
    const otro = await aparato('m2');
    expect(await otro.haz(({ live }) => live.joinWithPin(KEY, PIN))).toBe('ok');
  });

  it('el código para dirigir de OTRO directo no se enseña como si fuera de este', async () => {
    await AsyncStorage.setItem(
      '@cantoral_live_lead_code_v1',
      JSON.stringify({ key: 'otro-coro-1a2b', pin: '7777' }),
    );
    const m = await aparato('m', {
      guardada: { mode: 'master', code: KEY, owner: true },
    });
    expect(m.live.masterPin).toBeNull();
  });
});

describe('empezar', () => {
  it('sin internet y solo por la nube, se dice: no se queda esperando', async () => {
    const m = await aparato('m');
    db.offline = true;
    let error: unknown = null;
    await m.haz(({ live }) => {
      live
        .start({
          code: KEY,
          repertorio: repertorio(['a.cho']),
          pin: PIN,
          transports: ['cloud'],
        })
        .catch((e: unknown) => {
          error = e;
        });
    });
    expect(error).toBeNull();
    await pasa(10_000);
    expect(error).toBeInstanceOf(Error);
    expect(m.live.role).toBe('off');
  });

  it('con «los dos» y sin internet sigue por la wifi, y lo dice', async () => {
    const m = await aparato('m');
    db.offline = true;
    await m.haz(({ live }) => {
      void live.start({
        code: KEY,
        repertorio: repertorio(['a.cho']),
        pin: PIN,
        transports: ['local', 'cloud'],
      });
    });
    // La wifi no espera a la nube.
    expect(m.live.role).toBe('master');
    expect(m.live.serving).toBe(true);
    await pasa(10_000);
    expect(m.live.localError).toMatch(/solo por la wifi/);
    await m.haz(({ live }) => live.publishSong(suena('a.cho')));
    expect(m.live.view.state?.song?.filename).toBe('a.cho');
  });

  it('sin ningún camino elegido no se empieza', async () => {
    const m = await aparato('m');
    await expect(
      m.haz(({ live }) =>
        live.start({
          code: KEY,
          repertorio: repertorio(['a.cho']),
          pin: PIN,
          transports: [],
        }),
      ),
    ).rejects.toThrow();
    expect(m.live.role).toBe('off');
    expect(db.value(NODO)).toBeNull();
  });

  it('el código viaja como huella: nunca en claro', async () => {
    const m = await aparato('m');
    await abre(m, ['a.cho'], { pin: '8642' });
    expect(m.live.masterPin).toBe('8642');
    expect(typeof db.value(`${NODO}/masterPinHash`)).toBe('string');
    expect(JSON.stringify(db.value(NODO))).not.toContain('8642');
  });

  it('un directo nuevo no hereda nada del anterior del mismo coro', async () => {
    const { maestro } = await enMarcha();
    await maestro.haz(({ live }) =>
      live.sendAviso({ kind: 'cinta', text: 'Del primero' }),
    );
    await maestro.haz(({ live }) => live.end());
    await pasa(60_000);
    await abre(maestro, ['x.cho']);
    const seguidor = await aparato('s2');
    await sigue(seguidor);
    expect(seguidor.live.remote).toBeNull();
    expect(seguidor.live.view.avisos).toEqual([]);
    expect(
      seguidor.live.view.state?.repertorio.items.map((i) => i.filename),
    ).toEqual(['x.cho']);
  });
});

describe('avisos y reacciones', () => {
  it('un aviso llega a todos, una sola vez, con a quién va', async () => {
    const { maestro, seguidor } = await enMarcha();
    await maestro.haz(({ live }) =>
      live.sendAviso({ kind: 'cinta', text: '  Más piano ', to: 'guitarra' }),
    );
    for (const a of [maestro, seguidor]) {
      expect(a.live.view.avisos).toHaveLength(1);
      expect(a.live.view.avisos[0]).toMatchObject({
        text: 'Más piano',
        to: 'guitarra',
        from: 'David',
      });
    }
    await maestro.haz(({ live }) =>
      live.sendAviso({ kind: 'cinta', text: '   ' }),
    );
    expect(seguidor.live.view.avisos).toHaveLength(1);
  });

  it('en un directo largo el nodo guarda como mucho 20 avisos, los últimos', async () => {
    const { maestro } = await enMarcha();
    for (let i = 1; i <= 23; i++) {
      await maestro.haz(({ live }) =>
        live.sendAviso({ kind: 'cinta', text: `aviso ${i}` }),
      );
      await pasa(1000);
    }
    const textos = Object.values(
      db.value(`${NODO}/avisos`) as Record<
        string,
        { text: string; at: number }
      >,
    )
      .sort((a, b) => a.at - b.at)
      .map((a) => a.text);
    expect(textos).toHaveLength(20);
    expect(textos[0]).toBe('aviso 4');
    expect(textos[19]).toBe('aviso 23');
  });

  it('las reacciones de quien sigue las ve quien dirige', async () => {
    const { maestro, seguidor } = await enMarcha();
    await seguidor.haz(({ live }) => live.react('🔥'));
    expect(maestro.live.view.reacciones).toMatchObject([
      { e: '🔥', from: 's' },
    ]);
  });
});

describe('presencia', () => {
  it('quien dirige ve quién le sigue y con qué, y deja de verlo al irse', async () => {
    const maestro = await aparato('m');
    await abre(maestro, ['a.cho']);
    const seguidor = await aparato('s', { nombre: 'Ana' });
    await seguidor.haz(({ live }) => live.setPrefs({ inst: ['bajo'] }));
    await sigue(seguidor);
    expect(maestro.live.presence.s).toMatchObject({
      name: 'Ana',
      inst: ['bajo'],
    });
    await pasa(30_000);
    expect(maestro.live.presence.s.at).toBe(Date.now());
    await seguidor.haz(({ live }) => live.end());
    expect(maestro.live.presence).toEqual({});
    // Y su latido no le resucita.
    await pasa(120_000);
    expect(maestro.live.presence).toEqual({});
  });

  it('quien dirige no se cuenta entre quienes siguen', async () => {
    const maestro = await aparato('m');
    await abre(maestro, ['a.cho']);
    await pasa(31_000);
    expect(maestro.live.presence).toEqual({});
  });
});

describe('cerrar', () => {
  it('al terminar salen todos, sale el resumen y los apuntes del coro se quedan', async () => {
    const { maestro, seguidor } = await enMarcha();
    const apunte = {
      t: 'apunte',
      id: 'ap1',
      from: 'z',
      at: 5,
      apunte: { x: 1 },
    };
    await maestro.haz(() => db.put(`${NODO}/apuntes/ap1`, apunte));
    await maestro.haz(({ live }) => live.publishSong(suena('b.cho')));
    await pasa(120_000);
    const resumen = await maestro.haz(({ live }) => live.end());
    expect(resumen?.entries.map((e) => [e.filename, e.ms])).toEqual([
      ['a.cho', 1000],
      ['b.cho', 120_000],
    ]);
    expect(maestro.live.lastSummary?.songs).toBe(2);
    expect(maestro.live.role).toBe('off');
    expect(seguidor.live.role).toBe('off');
    expect(seguidor.live.remote).toBeNull();
    expect(db.value(NODO)).toEqual({ apuntes: { ap1: apunte } });
  });

  it('quien sigue sale y a los demás no les pasa nada', async () => {
    const { maestro, seguidor } = await enMarcha();
    const otro = await aparato('s2');
    await sigue(otro);
    expect(await seguidor.haz(({ live }) => live.end())).toBeNull();
    expect(seguidor.live.role).toBe('off');
    expect(maestro.live.role).toBe('master');
    expect(otro.live.remote?.filename).toBe('a.cho');
  });

  it('al salir se deja de escuchar: ni lecturas ni escrituras de fondo', async () => {
    const { maestro, seguidor } = await enMarcha();
    expect(db.listening(NODO)).toBe(2);
    await seguidor.haz(({ live }) => live.end());
    expect(db.listening(NODO)).toBe(1);
    await maestro.haz(({ live }) => live.end());
    expect(db.listening(NODO)).toBe(0);
    db.writes = [];
    await pasa(300_000);
    expect(db.writes).toEqual([]);
  });

  it('cambiar de coro suelta el directo anterior', async () => {
    const { maestro, seguidor } = await enMarcha();
    const s = initialState({
      sessionId: '1234-abc',
      repertorio: { id: 'r', name: 'Otro', items: [] },
      by: { deviceId: 'z' },
      catalogUpdatedAt: 0,
      transports: ['cloud'],
      now: Date.now(),
    });
    await maestro.haz(() =>
      db.put('choirSessions/1234', {
        expiresAt: Date.now() + 3_600_000,
        state: nextState(
          s,
          {
            song: { category: 'n', filename: 'otra.cho', contentHash: 'x' },
          },
          { deviceId: 'z' },
          Date.now(),
        ),
      }),
    );
    await sigue(seguidor, '1234');
    expect(seguidor.live.remote?.filename).toBe('otra.cho');
    expect(db.listening(NODO)).toBe(1);
    expect(maestro.live.presence).toEqual({});
    await maestro.haz(({ live }) => live.publishSong(suena('c.cho')));
    expect(seguidor.live.remote?.filename).toBe('otra.cho');
  });

  it('a las 12 h de olvido el directo ya no se puede retomar', async () => {
    const { maestro } = await enMarcha();
    await pasa(1000);
    await maestro.apaga();
    jest.setSystemTime(Date.now() + 12 * 3_600_000);
    expect(await fetchLiveChoirSession(KEY)).toBeNull();
    const tarde = await aparato('s3', {
      guardada: { mode: 'slave', code: KEY },
    });
    expect(tarde.live.role).toBe('off');
  });
});

describe('otra persona toma el mando desde MCM App', () => {
  /** MCM App abre en la misma clave: borra lo del directo y se pone al frente. */
  const tomaElMando = (a: Awaited<ReturnType<typeof aparato>>) =>
    a.haz(() =>
      createChoirSession(KEY, { deviceId: 'app', name: 'Marta' }, [], {
        choirId: KEY,
      }),
    );
  const canta = (a: Awaited<ReturnType<typeof aparato>>, filename: string) =>
    a.haz(() => publishChoirCurrent(KEY, { filename, transpose: 0 }));

  it('quien dirigía pasa a seguir lo que toca la otra persona y no le escribe encima', async () => {
    const { maestro, seguidor } = await enMarcha();
    await tomaElMando(maestro);
    expect(maestro.live.role).toBe('follower');
    expect(maestro.choir.isOwner).toBe(false);
    expect(maestro.live.masterPin).toBeNull();
    // Lo que llevaba cantado no se pierde.
    expect(maestro.live.lastSummary?.songs).toBe(1);

    await canta(maestro, 'otra.cho');
    expect(maestro.live.remote?.filename).toBe('otra.cho');
    expect(seguidor.live.remote?.filename).toBe('otra.cho');

    await maestro.haz(({ live }) => live.publishSong(suena('b.cho')));
    expect(db.value(`${NODO}/current`)).toMatchObject({ filename: 'otra.cho' });
    expect(estado() ?? null).toBeNull();
  });

  it('al salir después no cierra el directo de la otra persona', async () => {
    const { maestro } = await enMarcha();
    await tomaElMando(maestro);
    await maestro.haz(({ live }) => live.end());
    expect(db.value(`${NODO}/master`)).toMatchObject({ deviceId: 'app' });
  });

  it('quien había entrado con el código también se entera; si nadie lo toma, sigue dirigiendo', async () => {
    const { maestro } = await enMarcha();
    const otro = await aparato('m2', { nombre: 'Lucía' });
    await otro.haz(({ live }) => live.joinWithPin(KEY, PIN));
    await maestro.haz(({ live }) => live.publishSong(suena('b.cho')));
    expect(otro.live.role).toBe('master');
    expect(maestro.live.role).toBe('master');
    await tomaElMando(maestro);
    expect(otro.live.role).toBe('follower');
    expect(maestro.live.role).toBe('follower');
  });

  it('con la app cerrada mientras tanto, al volver ya no dirige', async () => {
    const { seguidor } = await enMarcha();
    await tomaElMando(seguidor);
    const vuelve = await aparato('m', {
      guardada: { mode: 'master', code: KEY, owner: true },
    });
    await pasa(1000);
    expect(vuelve.live.role).toBe('follower');
  });
});
