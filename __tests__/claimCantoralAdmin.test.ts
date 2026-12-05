/**
 * La función del admin por código (`functions/logic.js`): el código se
 * compara en el servidor por su huella, sin mayúsculas ni espacios, y con
 * 5 intentos por hora y dispositivo.
 */
import * as logicModule from '../functions/logic';

const logic = logicModule as unknown as {
  MAX_ATTEMPTS: number;
  WINDOW_MS: number;
  hashCode: (c: string) => string;
  readHashes: (raw: unknown, meta?: unknown) => string[];
  codeMatches: (c: unknown, hashes: string[]) => boolean;
  countAttempt: (
    prev: unknown,
    now: number,
  ) => { allowed: boolean; next: { count: number; since: number } };
};

it('la huella es SHA-256 del código normalizado', () => {
  expect(logic.hashCode('prueba')).toBe(
    '655e786674d9d3e77bc05ed1de37b4b6bc89f788829f9f3c679e7687b410c89b',
  );
  expect(logic.hashCode('  PRUEBA ')).toBe(logic.hashCode('prueba'));
});

it('solo vale un código cuya huella esté guardada', () => {
  const hashes = logic.readHashes({
    izan: logic.hashCode('villancicos2026'),
    roto: 'no-es-una-huella',
    num: 3,
  });
  expect(hashes).toHaveLength(1);
  expect(logic.codeMatches('Villancicos2026 ', hashes)).toBe(true);
  expect(logic.codeMatches('villancicos2025', hashes)).toBe(false);
  expect(logic.codeMatches('', hashes)).toBe(false);
  expect(logic.codeMatches(undefined, hashes)).toBe(false);
  expect(logic.codeMatches('x', [])).toBe(false);
  expect(logic.readHashes([logic.hashCode('a'), null])).toHaveLength(1);
  expect(logic.readHashes(null)).toEqual([]);
});

it('5 intentos por hora; luego, a esperar', () => {
  let prev: unknown = null;
  const t0 = 1_000_000;
  for (let i = 0; i < logic.MAX_ATTEMPTS; i++) {
    const r = logic.countAttempt(prev, t0 + i);
    expect(r.allowed).toBe(true);
    prev = r.next;
  }
  expect(logic.countAttempt(prev, t0 + 10).allowed).toBe(false);
  // Pasada la hora, se vuelve a poder.
  const later = logic.countAttempt(prev, t0 + logic.WINDOW_MS);
  expect(later.allowed).toBe(true);
  expect(later.next.count).toBe(1);
  // Lo guardado con mala forma no bloquea a nadie.
  expect(logic.countAttempt({ count: 'x' }, t0).allowed).toBe(true);
});

describe('caducidad y código del evento (usuario, 05/12/2026)', () => {
  const l = logicModule as unknown as {
    EVENT_CODE: string;
    hashCode: (c: string) => string;
    readCodes: (
      hashes: unknown,
      meta: unknown,
      now: number,
    ) => { id: string; hash: string; expiresAt: number | null }[];
    matchCode: (
      c: unknown,
      codes: { id: string; hash: string }[],
    ) => { id: string } | null;
    contentHash: (t: string) => string;
    eventLeadMatch: (
      c: unknown,
      ev: unknown,
      now: number,
    ) => { expiresAt: number } | null;
    expiredGrants: (
      admins: unknown,
      hashes: unknown,
      meta: unknown,
      now: number,
    ) => string[];
  };
  const now = Date.parse('2026-12-05T12:00:00Z');
  const day = 24 * 3600 * 1000;

  it('un código con fecha deja de valer ese día; sin fecha, siempre', () => {
    // Lo que escribe el panel: la huella sola, y la ficha aparte.
    const hashes = {
      coco: l.hashCode('coco'),
      viejo: l.hashCode('viejo'),
      suelto: l.hashCode('suelto'),
      antiguo: { hash: l.hashCode('antiguo'), expiresAt: now - 1 },
      roto: 'nope',
    };
    const meta = {
      coco: { label: 'Contraseña de edición', expiresAt: now + day },
      viejo: { expiresAt: now - 1 },
      suelto: { label: 'Sin fecha' },
      roto: { expiresAt: now + day },
      huerfano: { expiresAt: now + day },
    };
    const codes = l.readCodes(hashes, meta, now);
    expect(codes.map((c) => c.id).sort()).toEqual(['coco', 'suelto']);
    expect(l.matchCode(' COCO ', codes)?.id).toBe('coco');
    expect(l.matchCode('viejo', codes)).toBeNull();
    expect(l.matchCode('suelto', codes)?.id).toBe('suelto');
    // Pasado el día, coco tampoco.
    expect(
      l.matchCode('coco', l.readCodes(hashes, meta, now + 2 * day)),
    ).toBeNull();
    // Sin fichas, ninguna caduca (salvo la fecha de lo de antes).
    expect(
      l
        .readCodes(hashes, null, now)
        .map((c) => c.id)
        .sort(),
    ).toEqual(['coco', 'suelto', 'viejo']);
  });

  it('la huella del evento es la misma que la de la app', () => {
    const { contentHash } = jest.requireActual('@/services/live/protocol');
    const { eventLeadHash } = jest.requireActual('@/services/live/eventLead');
    expect(l.contentHash('evento:ensayos-2026:1234')).toBe(
      contentHash('evento:ensayos-2026:1234'),
    );
    const ev = {
      liveKey: 'ensayos-2026',
      leadPinHash: eventLeadHash('ensayos-2026', '4321'),
      date: '2026-12-08',
    };
    const ok = l.eventLeadMatch(' 4321 ', ev, now);
    // Hasta el final del día siguiente al del evento.
    expect(ok?.expiresAt).toBe(Date.parse('2026-12-10T00:00:00Z'));
    expect(l.eventLeadMatch('1234', ev, now)).toBeNull();
    expect(l.eventLeadMatch('coco', ev, now)).toBeNull();
    // Pasado el evento, ya no da nada.
    expect(
      l.eventLeadMatch('4321', ev, Date.parse('2026-12-11T00:00:00Z')),
    ).toBeNull();
    expect(l.eventLeadMatch('4321', null, now)).toBeNull();
  });

  it('caduca a quien entró con un código caducado o borrado; no a los de antes', () => {
    const hashes = { coco: l.hashCode('coco'), fin: l.hashCode('fin') };
    const meta = {
      // El panel la ha alargado: quien entró con la fecha vieja sigue.
      coco: { expiresAt: now + 30 * day },
      fin: { expiresAt: now - 1 },
    };
    const admins = {
      a: { at: 1, code: 'coco', expiresAt: now - 1 },
      b: { at: 1, code: 'fin' },
      c: { at: 1, code: 'borrado' },
      d: { at: 1 },
      e: { at: 1, code: l.EVENT_CODE, expiresAt: now - 1 },
      f: { at: 1, code: l.EVENT_CODE, expiresAt: now + day },
      g: true,
    };
    expect(l.expiredGrants(admins, hashes, meta, now).sort()).toEqual([
      'b',
      'c',
      'e',
    ]);
    expect(l.expiredGrants(null, hashes, meta, now)).toEqual([]);
    // Si se borra la ficha y la huella, fuera todos los de coco.
    expect(l.expiredGrants(admins, {}, {}, now).sort()).toEqual([
      'a',
      'b',
      'c',
      'e',
    ]);
  });
});
