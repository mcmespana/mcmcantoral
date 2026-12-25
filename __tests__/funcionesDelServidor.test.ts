/**
 * Las Cloud Functions de verdad (`functions/index.js`), no solo su lógica:
 * quién se hace administrador con un código, cuántos intentos tiene, a quién
 * se le quita, y quién puede gastar revisiones de la IA y dónde se escriben.
 *
 * Los paquetes de `functions/` no están instalados aquí: van como módulos
 * virtuales, con una base de datos en memoria. La transacción hace como la
 * del SDK: primero llama con `null` (aún no tiene el dato) y luego con el
 * bueno; quien se quede con la primera vuelta regala intentos sin fin.
 */
import type * as LogicModule from '../functions/logic';

type Json = Record<string, unknown>;
interface Req {
  auth?: { uid: string } | null;
  data?: unknown;
}
type Callable = (r: Req) => Promise<Json>;

let mockDb: Json = {};
const mockWrites: Json[] = [];
const mockClaude = jest.fn();

const mockGetIn = (path: string): unknown =>
  path
    .split('/')
    .filter(Boolean)
    .reduce<unknown>(
      (a, k) => (a && typeof a === 'object' ? (a as Json)[k] : undefined),
      mockDb,
    ) ?? null;

function mockSetIn(path: string, value: unknown) {
  const keys = path.split('/').filter(Boolean);
  const last = keys.pop() as string;
  let cur = mockDb;
  for (const k of keys) {
    if (!cur[k] || typeof cur[k] !== 'object') cur[k] = {};
    cur = cur[k] as Json;
  }
  if (value === null) delete cur[last];
  else cur[last] = JSON.parse(JSON.stringify(value));
}

function mockRef(path = '') {
  return {
    get: async () => {
      const v = mockGetIn(path);
      return { val: () => v, exists: () => v !== null };
    },
    child: (k: string) => mockRef(`${path}/${k}`),
    update: async (u: Json) => {
      mockWrites.push(
        Object.fromEntries(
          Object.entries(u).map(([k, v]) => [path ? `${path}/${k}` : k, v]),
        ),
      );
      for (const [k, v] of Object.entries(u)) mockSetIn(`${path}/${k}`, v);
    },
    transaction: async (fn: (prev: unknown) => unknown) => {
      fn(null);
      mockSetIn(path, fn(mockGetIn(path)));
    },
  };
}

jest.mock(
  'firebase-functions/v2/https',
  () => ({
    onCall: (_opts: unknown, fn: unknown) => fn,
    HttpsError: class extends Error {
      constructor(
        public code: string,
        msg: string,
      ) {
        super(msg);
      }
    },
  }),
  { virtual: true },
);
jest.mock(
  'firebase-functions/v2/scheduler',
  () => ({ onSchedule: (_opts: unknown, fn: unknown) => fn }),
  { virtual: true },
);
jest.mock(
  'firebase-functions/params',
  () => ({ defineSecret: () => ({ value: () => 'secreto' }) }),
  { virtual: true },
);
jest.mock('firebase-functions', () => ({ logger: { error: jest.fn() } }), {
  virtual: true,
});
jest.mock('firebase-admin/app', () => ({ initializeApp: jest.fn() }), {
  virtual: true,
});
jest.mock(
  'firebase-admin/database',
  () => ({ getDatabase: () => ({ ref: mockRef }) }),
  { virtual: true },
);
jest.mock(
  '@anthropic-ai/sdk',
  () => {
    class Anthropic {
      static RateLimitError = class extends Error {};
      static AuthenticationError = class extends Error {};
      beta = { messages: { create: mockClaude } };
    }
    return Anthropic;
  },
  { virtual: true },
);

const { claimCantoralAdmin, expireCantoralAdmins, revisarMapeo } =
  jest.requireActual<{
    claimCantoralAdmin: Callable;
    expireCantoralAdmins: () => Promise<void>;
    revisarMapeo: Callable;
  }>('../functions/index');
const { hashCode, contentHash } = jest.requireActual<
  typeof LogicModule & {
    hashCode: (c: string) => string;
    contentHash: (t: string) => string;
  }
>('../functions/logic');

const NOW = Date.parse('2026-12-18T18:00:00Z');
const HOUR = 3_600_000;
let now = NOW;

beforeEach(() => {
  now = NOW;
  mockDb = {};
  mockWrites.length = 0;
  mockClaude.mockReset();
  jest.spyOn(Date, 'now').mockImplementation(() => now);
});
afterEach(() => jest.restoreAllMocks());

const at = (path: string) => mockGetIn(path);
const code = (r: Promise<unknown>) =>
  r.then(
    () => 'sin error',
    (e: { code?: string }) => e.code,
  );

describe('claimCantoralAdmin: hacerse administrador con un código', () => {
  const CONFIG = {
    adminCodeHashes: {
      coros: hashCode('prueba-coros'),
      viejo: hashCode('prueba-vieja'),
      fijo: hashCode('prueba-fija'),
    },
    adminCodes: {
      coros: { expiresAt: NOW + 48 * HOUR },
      viejo: { expiresAt: NOW - 1 },
    },
  };
  const claim = (c: unknown, uid = 'u1') =>
    claimCantoralAdmin({ auth: { uid }, data: { code: c } });
  beforeEach(() => {
    mockDb = { _config: { cantoral: JSON.parse(JSON.stringify(CONFIG)) } };
  });

  it('sin sesión no se prueba ningún código, aunque sea el bueno', async () => {
    expect(
      await code(claimCantoralAdmin({ data: { code: 'prueba-coros' } })),
    ).toBe('unauthenticated');
    expect(
      await code(
        claimCantoralAdmin({ auth: null, data: { code: 'prueba-coros' } }),
      ),
    ).toBe('unauthenticated');
    expect(mockWrites).toEqual([]);
  });

  it('el bueno hace administrador a ese móvil, y solo a ese', async () => {
    mockDb.users = { u2: { nombre: 'otro' } };
    expect(await claim(' Prueba-Coros ')).toEqual({
      ok: true,
      expiresAt: NOW + 48 * HOUR,
    });
    expect(at('users')).toEqual({
      u1: { isAdmin: true },
      u2: { nombre: 'otro' },
    });
    // Con qué código entró: sin eso, `expireCantoralAdmins` no lo echaría.
    expect(at('_config/cantoral/admins/u1')).toEqual({
      at: NOW,
      code: 'coros',
      expiresAt: NOW + 48 * HOUR,
    });
  });

  it('uno sin fecha entra sin caducidad', async () => {
    expect(await claim('prueba-fija')).toEqual({ ok: true, expiresAt: null });
    expect(at('_config/cantoral/admins/u1')).toEqual({ at: NOW, code: 'fijo' });
  });

  it('uno malo o caducado no concede nada (y gasta un intento)', async () => {
    for (const c of ['nada', 'prueba-vieja', ''])
      expect(await claim(c)).toEqual({ ok: false, reason: 'bad-code' });
    expect(at('users')).toBeNull();
    expect(at('_config/cantoral/admins')).toBeNull();
    expect(at('_config/cantoral/adminAttempts/u1')).toMatchObject({ count: 3 });
  });

  it('a la sexta en una hora ya no se prueba, ni con el bueno', async () => {
    for (let i = 0; i < 5; i++) {
      now += 1000;
      expect(await claim(`malo${i}`)).toMatchObject({ ok: false });
    }
    expect(await code(claim('prueba-coros'))).toBe('resource-exhausted');
    expect(at('users')).toBeNull();
    // Es por móvil: otro no se queda fuera por culpa de este.
    expect(await claim('prueba-coros', 'u2')).toMatchObject({ ok: true });
    // Insistir estando bloqueado no alarga la hora.
    now = NOW + 1000 + HOUR;
    expect(await claim('prueba-coros')).toMatchObject({ ok: true });
  });

  it('acertar borra los intentos: equivocarse otra tarde no bloquea', async () => {
    for (let i = 0; i < 4; i++) await claim('malo');
    await claim('prueba-coros');
    expect(at('_config/cantoral/adminAttempts/u1')).toBeNull();
  });

  it('lo que no es un texto corto se rechaza sin tocar la base de datos', async () => {
    for (const c of [undefined, null, 1234, { $ne: 1 }, 'x'.repeat(129)])
      expect(await code(claim(c))).toBe('invalid-argument');
    expect(await code(claimCantoralAdmin({ auth: { uid: 'u1' } }))).toBe(
      'invalid-argument',
    );
    expect(at('_config/cantoral/adminAttempts')).toBeNull();
  });

  it('sin códigos configurados no entra nadie', async () => {
    mockDb = {};
    expect(await claim('')).toMatchObject({ ok: false });
    expect(await claim('undefined')).toMatchObject({ ok: false });
    expect(at('users')).toBeNull();
  });

  describe('con el código para dirigir el evento', () => {
    beforeEach(() => {
      mockDb.songs = {
        cantoralConfig: {
          data: {
            event: {
              liveKey: 'evento-prueba',
              leadPinHash: contentHash('evento:evento-prueba:0042'),
              date: '2026-12-19',
            },
          },
        },
      };
    });

    it('se edita hasta el día siguiente al evento, y luego se acaba', async () => {
      const fin = Date.parse('2026-12-21T00:00:00Z');
      expect(await claim('0042')).toEqual({ ok: true, expiresAt: fin });
      now = fin - 1;
      await expireCantoralAdmins();
      expect(at('users/u1/isAdmin')).toBe(true);
      now = fin;
      await expireCantoralAdmins();
      expect(at('users/u1/isAdmin')).toBeNull();
      expect(at('_config/cantoral/admins/u1')).toBeNull();
      // Y ya no sirve para volver a entrar.
      expect(await claim('0042')).toMatchObject({ ok: false });
    });

    it('otras cuatro cifras, no', async () => {
      expect(await claim('0043')).toMatchObject({ ok: false });
      expect(await claim('42')).toMatchObject({ ok: false });
    });
  });
});

describe('expireCantoralAdmins: a quién se le quita', () => {
  it('solo a quien entró con el código caducado; el resto, intacto', async () => {
    mockDb = {
      users: {
        a: { isAdmin: true, nombre: 'A' },
        b: { isAdmin: true, nombre: 'B' },
        amano: { isAdmin: true },
      },
      _config: {
        cantoral: {
          adminCodeHashes: { vale: hashCode('v'), fin: hashCode('f') },
          adminCodes: { fin: { expiresAt: NOW } },
          admins: { a: { code: 'fin', at: 1 }, b: { code: 'vale', at: 1 } },
        },
      },
    };
    await expireCantoralAdmins();
    expect(at('users')).toEqual({
      a: { nombre: 'A' },
      b: { isAdmin: true, nombre: 'B' },
      amano: { isAdmin: true },
    });
    expect(at('_config/cantoral/admins')).toEqual({
      b: { code: 'vale', at: 1 },
    });
  });

  it('si no toca a nadie, no escribe', async () => {
    await expireCantoralAdmins();
    expect(mockWrites).toEqual([]);
  });
});

describe('revisarMapeo: la revisión con IA', () => {
  const pedir = (extra: Json = {}, uid = 'u1') =>
    revisarMapeo({
      auth: { uid },
      data: {
        id: 'm1',
        titulo: 'Prueba',
        texto: 's1c1: Voz',
        canales: ['s1c1'],
        by: 'DP',
        pedido: 100,
        ...extra,
      },
    });
  const contesta = (body: unknown, stop_reason = 'end_turn') =>
    mockClaude.mockResolvedValue({
      stop_reason,
      content: [
        {
          type: 'text',
          text: typeof body === 'string' ? body : JSON.stringify(body),
        },
      ],
    });
  const HALLAZGO = {
    nivel: 'error',
    txt: 'No suena',
    canales: ['s1c1', 'inventado'],
    fix: null,
  };
  const ia = () => at('tecnica/mapeos/datos/m1/ia') as Json;

  beforeEach(() => {
    mockDb = {
      tecnica: {
        mapeos: {
          lista: { m1: { title: 'Prueba' }, ido: { borrado: 5 } },
          datos: {
            m1: {
              can: { s1c1: { s: 's1', origen: 'Voz' } },
              est: { s1c1: { s: 'ok', at: 3 } },
              ia: { estado: 'pidiendo', pedido: 100 },
            },
          },
        },
      },
    };
  });

  it('deja lo hallado para todo el equipo sin tocar el mapeo', async () => {
    contesta({ resumen: 'Casi bien', items: [HALLAZGO] });
    expect(await pedir()).toEqual({ ok: true, n: 1 });
    expect(ia()).toMatchObject({
      estado: 'listo',
      at: NOW,
      by: 'DP',
      resumen: 'Casi bien',
      items: [{ nivel: 'error', txt: 'No suena', canales: ['s1c1'] }],
    });
    // Los canales y lo marcado en el escenario siguen como estaban.
    expect(at('tecnica/mapeos/datos/m1/can')).toEqual({
      s1c1: { s: 's1', origen: 'Voz' },
    });
    expect(at('tecnica/mapeos/datos/m1/est')).toEqual({
      s1c1: { s: 'ok', at: 3 },
    });
    for (const w of mockWrites)
      for (const k of Object.keys(w))
        expect(k).toMatch(/^tecnica\/mapeos\/datos\/m1\/ia\//);
  });

  it('sin sesión, o con una petición rara, no se llama a la IA', async () => {
    expect(await code(revisarMapeo({ data: { id: 'm1' } }))).toBe(
      'unauthenticated',
    );
    // Un id con barras escribiría fuera de su mapeo.
    for (const extra of [
      { id: 'm1/../../otro' },
      { id: '' },
      { texto: '  ' },
      { texto: 'x'.repeat(60_001) },
      { canales: [] },
      { canales: [7] },
    ])
      expect(await code(pedir(extra))).toBe('invalid-argument');
    expect(mockClaude).not.toHaveBeenCalled();
    expect(mockWrites).toEqual([]);
  });

  it('un mapeo que no existe o borrado no se revisa (ni resucita)', async () => {
    expect(await code(pedir({ id: 'nada' }))).toBe('failed-precondition');
    expect(await code(pedir({ id: 'ido' }))).toBe('failed-precondition');
    expect(mockClaude).not.toHaveBeenCalled();
    expect(at('tecnica/mapeos/datos/ido')).toBeNull();
  });

  it('20 por hora y persona: a la siguiente no se paga otra', async () => {
    contesta({ resumen: '', items: [] });
    for (let i = 0; i < 20; i++) await pedir();
    expect(await code(pedir())).toBe('resource-exhausted');
    expect(mockClaude).toHaveBeenCalledTimes(20);
    expect(await pedir({}, 'u2')).toMatchObject({ ok: true });
    now += HOUR;
    expect(await pedir()).toMatchObject({ ok: true });
  });

  it('si mientras tanto alguien pidió otra, la vieja no la pisa', async () => {
    mockClaude.mockImplementation(async () => {
      mockSetIn('tecnica/mapeos/datos/m1/ia/pedido', 200);
      return {
        stop_reason: 'end_turn',
        content: [
          {
            type: 'text',
            text: JSON.stringify({ resumen: 'vieja', items: [] }),
          },
        ],
      };
    });
    await pedir();
    expect(ia()).toEqual({ estado: 'pidiendo', pedido: 200 });
    // Tampoco si la vieja acaba en error.
    mockSetIn('tecnica/mapeos/datos/m1/ia/pedido', 100);
    mockClaude.mockImplementation(async () => {
      mockSetIn('tecnica/mapeos/datos/m1/ia/pedido', 200);
      throw new Error('red');
    });
    expect(await pedir()).toMatchObject({ ok: false });
    expect(ia()).toEqual({ estado: 'pidiendo', pedido: 200 });
  });

  it.each([
    ['la IA no contesta', () => mockClaude.mockRejectedValue(new Error('500'))],
    ['se niega', () => contesta({ items: [] }, 'refusal')],
    ['se corta a medias', () => contesta('{"items":[', 'max_tokens')],
    ['contesta algo que no es JSON', () => contesta('Claro, aquí va:')],
  ])('si %s, sale «error» y no se queda pidiendo', async (_n, prepara) => {
    prepara();
    const r = await pedir();
    expect(r).toMatchObject({ ok: false, error: expect.any(String) });
    expect(ia()).toMatchObject({ estado: 'error', error: r.error });
    expect(ia().items).toBeUndefined();
  });

  it('una revisión buena quita el error de la anterior', async () => {
    mockSetIn('tecnica/mapeos/datos/m1/ia', {
      estado: 'error',
      error: 'x',
      pedido: 100,
    });
    contesta({ resumen: 'Bien', items: [] });
    await pedir();
    expect(ia()).toMatchObject({ estado: 'listo', resumen: 'Bien' });
    expect(ia().error).toBeUndefined();
  });
});
