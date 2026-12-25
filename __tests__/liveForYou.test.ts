/**
 * «Directos para ti» y el código del evento (`09-directo-sencillo.md`
 * §2-§5): el de tu coro va primero, sin repetirse con el del evento, solo si
 * está vivo de verdad; y el código para dirigir el evento se comprueba con la
 * misma fórmula que usa MCM Panel.
 */
import { runTransaction, set } from 'firebase/database';
import { __setMockNode } from '@/__mocks__/firebase';
import {
  CHOIR_LIVE_MAX_AGE_MS,
  choirLiveLine,
  eventLiveStatus,
  eventWifiNote,
  homeLiveCards,
  isChoirLiveFresh,
  joinSheetForYou,
  parseChoirLive,
  type ChoirLive,
} from '@/services/live/forYou';
import {
  BAD_EVENT_CODE,
  checkEventLeadCode,
  eventLeadHash,
  eventLeadStep,
  hasEventLead,
  ownListsForLead,
} from '@/services/live/eventLead';
import { CHOIR_SESSION_TTL_MS } from '@/services/choirSessionService';
import {
  announceChoirLive,
  clearChoirLive,
} from '@/services/choirDirectoryService';
import { parseCantoralConfig } from '@/utils/cantoralConfig';
import { LEAD_CODE_HELP, WAITING_TEXT } from '@/components/live/LiveJoinSheet';
import { otherOwnLabel } from '@/components/live/EventLeadSheet';

const NOW = 1_800_000_000_000;
const coro: ChoirLive = {
  key: '4321',
  title: 'Ensayo del sábado',
  by: { deviceId: 'd1', name: 'David' },
  at: NOW - 60_000,
};

describe('el anuncio del coro', () => {
  it('se lee sin fiarse de su forma', () => {
    expect(parseChoirLive(coro)).toEqual(coro);
    expect(parseChoirLive({ key: '4321', at: 1, by: 'Ana' })).toEqual({
      key: '4321',
      title: 'Directo',
      by: { name: 'Ana' },
      at: 1,
    });
    expect(parseChoirLive({ key: '', at: 1 })).toBeNull();
    expect(parseChoirLive({ key: '../users', at: 1 })).toBeNull();
    expect(parseChoirLive({ key: '1234' })).toBeNull();
    expect(parseChoirLive(null)).toBeNull();
  });

  it('solo vale si la sesión existe, no ha caducado y su estado es de menos de 12 h', () => {
    expect(CHOIR_LIVE_MAX_AGE_MS).toBe(CHOIR_SESSION_TTL_MS);
    const ok = { expiresAt: NOW + 1000, stateAt: NOW - 1000 };
    expect(isChoirLiveFresh(coro, ok, NOW)).toBe(true);
    expect(isChoirLiveFresh(coro, null, NOW)).toBe(false);
    expect(isChoirLiveFresh(null, ok, NOW)).toBe(false);
    expect(
      isChoirLiveFresh(coro, { expiresAt: NOW - 1, stateAt: NOW }, NOW),
    ).toBe(false);
    expect(
      isChoirLiveFresh(
        coro,
        { expiresAt: NOW + 1000, stateAt: NOW - CHOIR_LIVE_MAX_AGE_MS },
        NOW,
      ),
    ).toBe(false);
    // El nodo ya no existe (nadie borró el anuncio).
    expect(
      isChoirLiveFresh(coro, { expiresAt: null, stateAt: null }, NOW),
    ).toBe(false);
    // Una sesión de MCM App (sin estado del protocolo): cuenta el anuncio.
    expect(
      isChoirLiveFresh(coro, { expiresAt: NOW + 1, stateAt: null }, NOW),
    ).toBe(true);
  });

  it('«Ensayo del sábado» · dirige David', () => {
    expect(choirLiveLine(coro)).toBe('«Ensayo del sábado» · dirige David');
    expect(choirLiveLine({ ...coro, by: undefined })).toBe(
      '«Ensayo del sábado»',
    );
  });

  it('se anuncia y se borra solo si sigue siendo su clave', async () => {
    await announceChoirLive('coro-castellon', coro);
    expect(set).toHaveBeenCalledWith(
      { path: 'choirs/coro-castellon/live' },
      coro,
    );
    __setMockNode('choirs/coro-castellon/live', { ...coro, key: '9999' });
    await clearChoirLive('coro-castellon', '4321');
    const first = await (runTransaction as jest.Mock).mock.results.at(-1)
      ?.value;
    expect(first.committed).toBe(false);
    __setMockNode('choirs/coro-castellon/live', coro);
    await clearChoirLive('coro-castellon', '4321');
    const second = await (runTransaction as jest.Mock).mock.results.at(-1)
      ?.value;
    expect(second.committed).toBe(true);
  });
});

it('terminar lo borra aunque el nodo no esté en caché (el SDK pregunta antes con null)', async () => {
  (runTransaction as jest.Mock).mockImplementationOnce(async (_, apply) => {
    if (apply(null) === undefined) return { committed: false };
    expect(apply(coro)).toBeNull();
    return { committed: true };
  });
  await clearChoirLive('coro-castellon', '4321');
  const res = await (runTransaction as jest.Mock).mock.results.at(-1)?.value;
  expect(res.committed).toBe(true);
});

describe('orden en Inicio: el mío, el de mi coro, el del evento', () => {
  it('los tres, en ese orden', () => {
    expect(
      homeLiveCards({
        mine: '1111',
        choir: coro,
        eventKey: '1912',
        event: true,
      }).map((c) => c.kind),
    ).toEqual(['mine', 'choir', 'event']);
  });

  it('si el de mi coro es el del evento, una sola tarjeta (la del evento)', () => {
    const cards = homeLiveCards({
      mine: null,
      choir: { ...coro, key: '1912' },
      eventKey: '1912',
      event: true,
    });
    expect(cards).toEqual([
      { kind: 'event', choirLive: { ...coro, key: '1912' }, mine: false },
    ]);
  });

  it('si estoy dentro del directo del evento, una sola tarjeta que lo dice', () => {
    expect(
      homeLiveCards({
        mine: '1912',
        choir: null,
        eventKey: '1912',
        event: true,
      }),
    ).toEqual([{ kind: 'event', choirLive: null, mine: true }]);
    // Fuera del modo Navidad no hay tarjeta del evento: sale la mía.
    expect(
      homeLiveCards({
        mine: '1912',
        choir: null,
        eventKey: '1912',
        event: false,
      }),
    ).toEqual([{ kind: 'mine' }]);
  });

  it('si estoy dentro del de mi coro, no se repite', () => {
    expect(
      homeLiveCards({
        mine: '4321',
        choir: coro,
        eventKey: null,
        event: false,
      }),
    ).toEqual([{ kind: 'mine' }]);
  });

  it('en modo normal (sin evento) sale el del coro igual', () => {
    expect(
      homeLiveCards({
        mine: null,
        choir: coro,
        eventKey: '1912',
        event: false,
      }),
    ).toEqual([{ kind: 'choir', live: coro }]);
  });
});

describe('«Para ti» en la hoja de unirse', () => {
  it('tu coro y el evento; si son el mismo, una fila', () => {
    const both = joinSheetForYou({
      choir: coro,
      eventKey: '1912',
      eventTitle: 'Villancicos Solidarios',
      mine: null,
    });
    expect(both.map((r) => [r.key, r.live])).toEqual([
      ['4321', true],
      ['1912', false],
    ]);
    expect(both[0].subtitle).toBe('Tu coro está en directo · dirige David');
    const same = joinSheetForYou({
      choir: { ...coro, key: '1912' },
      eventKey: '1912',
      eventTitle: 'Villancicos Solidarios',
      mine: null,
    });
    expect(same).toHaveLength(1);
    expect(same[0].title).toBe('Villancicos Solidarios');
  });

  it('sin el directo en el que ya estás', () => {
    expect(
      joinSheetForYou({
        choir: coro,
        eventKey: '1912',
        eventTitle: 'V',
        mine: '1912',
      }).map((r) => r.key),
    ).toEqual(['4321']);
  });

  it('los textos de la hoja (`09` §3 y §5)', () => {
    expect(WAITING_TEXT).toBe(
      'Aún no ha empezado. En cuanto quien dirige lo abra, entras solo.',
    );
    expect(LEAD_CODE_HELP).toMatch(/menú de directo/);
  });
});

describe('el código para dirigir del evento', () => {
  it('la fórmula del panel: contentHash("evento:" + liveKey + ":" + código)', () => {
    // Vector fijo calculado aparte (FNV-1a de 32 bits en base 36).
    expect(eventLeadHash('1912', '2412')).toBe('1harvhq');
    expect(eventLeadHash('1912', '0000')).toBe('ah5snz');
    expect(eventLeadHash('1912', ' 2412 ')).toBe('1harvhq');
    // El vector que usa MCM Panel (clave no numérica, como la de producción).
    expect(eventLeadHash('villancicos-2026', '1234')).toBe('1exekay');
  });

  it('acepta la clave del evento tal cual, aunque no sea de 4 cifras', () => {
    // Tal como está en producción: sin `packs` y con clave no numérica.
    const ensayos = parseCantoralConfig({
      event: {
        date: '2026-12-08',
        liveKey: 'ensayos-2026',
        place: 'Cole jeje',
        title: 'Ensayos Villancicos Solidarios',
        leadPinHash: eventLeadHash('ensayos-2026', '1234'),
      },
    }).event;
    expect(ensayos?.liveKey).toBe('ensayos-2026');
    expect(ensayos?.packs).toEqual([]);
    expect(checkEventLeadCode(ensayos, '1234')).toBe(true);
    expect(checkEventLeadCode(ensayos, '4321')).toBe(false);
  });

  const event = {
    title: 'Villancicos',
    packs: ['a', 'b'],
    liveKey: '1912',
    leadPinHash: '1harvhq',
  };

  it('casa solo con el código bueno', () => {
    expect(hasEventLead(event)).toBe(true);
    expect(checkEventLeadCode(event, '2412')).toBe(true);
    expect(checkEventLeadCode(event, '2413')).toBe(false);
    expect(checkEventLeadCode(event, '241')).toBe(false);
    expect(
      checkEventLeadCode({ ...event, leadPinHash: undefined }, '2412'),
    ).toBe(false);
    expect(checkEventLeadCode(null, '2412')).toBe(false);
    expect(BAD_EVENT_CODE).toBe('Ese no es el código del evento.');
  });

  it('llega de la configuración remota (un panel viejo no lo trae)', () => {
    const c = parseCantoralConfig({ event: { title: 'V', leadPinHash: 'x1' } });
    expect(c.event?.leadPinHash).toBe('x1');
    const old = parseCantoralConfig({ event: { title: 'V', liveKey: '1912' } });
    expect(old.event?.leadPinHash).toBeUndefined();
    expect(hasEventLead(old.event)).toBe(false);
  });

  it('qué hace «Dirigir»: entrar si ya hay directo; si no, abrirlo con el bloque', () => {
    const base = { codeOk: true, nearby: false, cloudLive: false, blocks: 1 };
    expect(eventLeadStep({ ...base, codeOk: false })).toBe('bad-code');
    expect(eventLeadStep({ ...base, nearby: true, cloudLive: true })).toBe(
      'join-local',
    );
    expect(eventLeadStep({ ...base, cloudLive: true })).toBe('join-cloud');
    expect(eventLeadStep(base)).toBe('start');
    expect(eventLeadStep({ ...base, blocks: 3 })).toBe('pick-block');
    expect(eventLeadStep({ ...base, blocks: 0 })).toBe('no-blocks');
    // Sin bloques (los ensayos), se elige una lista propia.
    expect(eventLeadStep({ ...base, blocks: 0, own: 2 })).toBe('pick-block');
    expect(eventLeadStep({ ...base, blocks: 0, own: 1 })).toBe('pick-block');
  });

  it('las listas propias, la activa primero; y «Otra de tus playlists»', () => {
    const a = { id: 'a', name: 'A' };
    const b = { id: 'b', name: 'B' };
    const c = { id: 'c', name: 'C' };
    const list = [a, b, c];
    expect(ownListsForLead(list, 'b').map((r) => r.id)).toEqual([
      'b',
      'a',
      'c',
    ]);
    expect(ownListsForLead(list, null).map((r) => r.id)).toEqual([
      'a',
      'b',
      'c',
    ]);
    // Una lista sin canciones no sirve para abrir un directo.
    expect(
      ownListsForLead(list, 'b', (r) => r.id !== 'b').map((r) => r.id),
    ).toEqual(['a', 'c']);
    expect(otherOwnLabel({ aOne: 'una playlist', many: 'playlists' })).toBe(
      'Otra de tus playlists',
    );
    expect(otherOwnLabel({ aOne: 'un repertorio', many: 'repertorios' })).toBe(
      'Otro de tus repertorios',
    );
  });
});

describe('la tarjeta del evento: solo lo que se sabe', () => {
  it('quien dirige ve cuántos le siguen', () => {
    expect(
      eventLiveStatus({
        role: 'master',
        mine: true,
        choirLive: null,
        following: 1,
      }),
    ).toBe('Diriges · 1 te sigue');
    expect(
      eventLiveStatus({
        role: 'master',
        mine: true,
        choirLive: null,
        following: 38,
      }),
    ).toBe('Diriges · 38 te siguen');
  });

  it('quien sigue, a quién; los de fuera, quién dirige (sin cifras inventadas)', () => {
    expect(
      eventLiveStatus({
        role: 'follower',
        mine: true,
        masterName: 'David',
        choirLive: null,
      }),
    ).toBe('Estás dentro · sigues a David');
    expect(
      eventLiveStatus({
        role: 'off',
        mine: false,
        choirLive: { ...coro, key: '1912' },
      }),
    ).toBe(`En directo · dirige ${coro.by!.name}`);
    expect(
      eventLiveStatus({ role: 'off', mine: false, choirLive: null }),
    ).toBeNull();
  });

  it('la wifi del coro, solo si el directo va también por ella', () => {
    expect(eventWifiNote({ local: false })).toBeNull();
    expect(eventWifiNote({ local: true })).toBe(
      'Wifi del coro · sin internet, solo hace falta eso',
    );
    expect(eventWifiNote({ local: true, byVia: { local: 34, cloud: 4 } })).toBe(
      '34 por la wifi del coro · 4 por la nube',
    );
    // Aún nadie: la nota de siempre.
    expect(eventWifiNote({ local: true, byVia: { local: 0, cloud: 0 } })).toBe(
      'Wifi del coro · sin internet, solo hace falta eso',
    );
  });
});
