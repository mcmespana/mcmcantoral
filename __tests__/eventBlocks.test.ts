/**
 * «Bloques de hoy» en Inicio (`utils/eventBlocks.ts`): cuál está en curso,
 * cuáles han pasado y qué pone encima de cada título. Y la hora de los
 * bloques en `songs/packs` (`parsePacks`), opcional.
 */
import {
  blockFocusIndex,
  blockSchedule,
  eventIsPast,
  localDay,
} from '@/utils/eventBlocks';
import { parseClock, parsePacks } from '@/services/repertorios';
import { subcategoryChipLabels } from '@/utils/songCategories';

const DAY = '2026-12-19';
const at = (hhmm: string, day = DAY) => new Date(`${day}T${hhmm}:00`);

const blocks = [
  { id: 'pack:m1', start: '10:00', targetMinutes: 60 },
  { id: 'pack:m2', start: '11:00', targetMinutes: 60 },
  { id: 'pack:t1', start: '17:30', targetMinutes: 45 },
];

describe('blockSchedule', () => {
  it('por la hora, el día del evento', () => {
    const s = blockSchedule(blocks, { now: at('11:20'), eventDate: DAY });
    expect(s.map((x) => x.status)).toEqual(['done', 'now', 'later']);
    expect(s.map((x) => x.label)).toEqual([
      '10:00',
      'En curso · 11:00',
      '17:30',
    ]);
  });

  it('acaba a la hora del siguiente o tras sus minutos (si no, una hora)', () => {
    // 12:10: Mañana 2 ya acabó (11:00 + 60) y la tarde aún no empieza.
    expect(
      blockSchedule(blocks, { now: at('12:10'), eventDate: DAY }).map(
        (x) => x.status,
      ),
    ).toEqual(['done', 'done', 'later']);
    // 18:20: la tarde dura 45 min → ya acabó.
    expect(
      blockSchedule(blocks, { now: at('18:20'), eventDate: DAY })[2].status,
    ).toBe('done');
    // Sin minutos: una hora.
    expect(
      blockSchedule([{ id: 'x', start: '9:30' }], {
        now: at('10:29'),
        eventDate: DAY,
      })[0].status,
    ).toBe('now');
  });

  it('otro día no hay nada en curso ni pasado', () => {
    const s = blockSchedule(blocks, {
      now: at('11:20', '2026-12-18'),
      eventDate: DAY,
    });
    expect(s.every((x) => x.status === 'later')).toBe(true);
  });

  it('el bloque del directo en el que estás manda sobre la hora', () => {
    const s = blockSchedule(blocks, {
      now: at('11:20'),
      eventDate: DAY,
      liveRepId: 'pack:t1',
    });
    expect(s.map((x) => x.status)).toEqual(['done', 'later', 'now']);
    expect(s[2].label).toBe('En curso · 17:30');
  });

  it('sin hora no se adivina: «Repertorio n» (y en curso solo si es el del directo)', () => {
    const plain = [{ id: 'a' }, { id: 'b' }];
    expect(
      blockSchedule(plain, { now: at('11:00'), eventDate: DAY }).map(
        (x) => x.label,
      ),
    ).toEqual(['Repertorio 1', 'Repertorio 2']);
    expect(
      blockSchedule(plain, {
        now: at('11:00'),
        eventDate: DAY,
        liveRepId: 'b',
      })[1].label,
    ).toBe('En curso');
  });

  it('el día de cada bloque manda sobre el del evento', () => {
    const s = blockSchedule([{ id: 'a', start: '10:00', date: DAY }], {
      now: at('10:30'),
      eventDate: '2026-12-08',
    });
    expect(s[0].status).toBe('now');
  });
});

describe('blockFocusIndex', () => {
  it('el que está en curso; si no, el siguiente por hacer', () => {
    expect(
      blockFocusIndex(
        blockSchedule(blocks, { now: at('11:20'), eventDate: DAY }),
      ),
    ).toBe(1);
    expect(
      blockFocusIndex(
        blockSchedule(blocks, { now: at('12:10'), eventDate: DAY }),
      ),
    ).toBe(2);
    expect(
      blockFocusIndex(
        blockSchedule(blocks, { now: at('23:00'), eventDate: DAY }),
      ),
    ).toBe(0);
  });
});

describe('la hora de un bloque en songs/packs', () => {
  it('se lee si es una hora de verdad, con dos cifras', () => {
    const [a, b, c] = parsePacks({
      a: { title: 'Mañana 1', start: '9:05', items: [] },
      b: { title: 'Mañana 2', start: '25:00', items: [] },
      c: { title: 'Tarde', items: [] },
    });
    expect(a.start).toBe('09:05');
    expect(b).not.toHaveProperty('start');
    expect(c).not.toHaveProperty('start');
  });

  it('parseClock', () => {
    expect(parseClock('10:00')).toBe(600);
    expect(parseClock(' 7:30 ')).toBe(450);
    expect(parseClock('10h')).toBeNull();
    expect(parseClock(1000)).toBeNull();
  });

  it('localDay', () => {
    expect(localDay(at('00:05'))).toBe(DAY);
  });
});

describe('chips de subcategoría', () => {
  it('sin la palabra que comparten varias', () => {
    expect(
      subcategoryChipLabels([
        { slug: 'clasicos', title: 'Villancicos clásicos' },
        { slug: 'actuales', title: 'Villancicos actuales' },
        { slug: 'otras', title: 'Otras canciones' },
        { slug: 'versiones', title: 'Versiones navideñas' },
      ]),
    ).toEqual({
      clasicos: 'Clásicos',
      actuales: 'Actuales',
      otras: 'Otras canciones',
      versiones: 'Versiones navideñas',
    });
  });

  it('una palabra sola se queda como está', () => {
    expect(
      subcategoryChipLabels([
        { slug: 'a', title: 'Entrada' },
        { slug: 'b', title: 'Entrada solemne' },
      ]),
    ).toEqual({ a: 'Entrada', b: 'Entrada solemne' });
  });
});

describe('eventIsPast', () => {
  const at = (h: number, day = 19) => new Date(2026, 11, day, h, 30);
  it('el día del evento y su madrugada aún no ha pasado', () => {
    expect(eventIsPast('2026-12-19', at(9))).toBe(false);
    expect(eventIsPast('2026-12-19', at(1, 20))).toBe(false);
  });
  it('a la mañana siguiente, sí', () => {
    expect(eventIsPast('2026-12-19', at(9, 20))).toBe(true);
  });
  it('sin fecha no se da por pasado', () => {
    expect(eventIsPast(undefined, at(9))).toBe(false);
  });
});
