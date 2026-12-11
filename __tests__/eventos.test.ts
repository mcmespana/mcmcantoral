/**
 * Eventos → ediciones (años) → repertorios (`12-playlists-y-eventos.md`):
 * se deduce de lo que ya publica el cantoral (`event` en texto libre, la
 * fecha) y manda lo explícito (`eventId`, `year`…). La edición de ahora
 * nunca enseña los repertorios de otros años.
 */
import {
  buildEvents,
  configEdition,
  editionLabel,
  findEdition,
  groupEvents,
  parseEventText,
  LOOSE_EVENT_ID,
} from '@/services/repertorios/eventos';
import { parsePacks } from '@/services/repertorios/model';
import type { CantoralEvent } from '@/utils/cantoralConfig';

const song = { category: 'navidad', filename: 'a.cho' };

/** Lo que hay hoy en `songs/packs/data` (2025 + el ensayo de 2026). */
const packsToday = parsePacks({
  'hucha-2025-manana-1': {
    title: 'Mañana 1',
    event: 'Villancicos Solidarios 2025 · Edificio Hucha',
    items: [song],
  },
  'hucha-2025-tarde-1': {
    title: 'Tarde 1',
    event: 'Villancicos Solidarios 2025 · Edificio Hucha',
    items: [song],
  },
  'hucha-2025-manana-2': {
    title: 'Mañana 2',
    event: 'Villancicos Solidarios 2025 · Edificio Hucha',
    items: [song],
  },
  'pack-nuevo': {
    title: 'Ensayo 1 - Parte 1',
    event: 'Ensayo 1 - Villancicos Solidarios 2026 - Parte 1',
    date: '2026-12-08',
    items: [song],
  },
  suelto: { title: 'Sin evento', items: [song] },
});

const event = (over: Partial<CantoralEvent> = {}): CantoralEvent => ({
  title: 'Villancicos Solidarios',
  packs: [],
  ...over,
});

describe('parseEventText', () => {
  it('título, año y sitio', () => {
    expect(
      parseEventText('Villancicos Solidarios 2025 · Edificio Hucha'),
    ).toEqual({
      title: 'Villancicos Solidarios',
      year: 2025,
      place: 'Edificio Hucha',
    });
  });
  it('el año en medio no deja separadores colgando', () => {
    expect(
      parseEventText('Ensayo 1 - Villancicos Solidarios 2026 - Parte 1'),
    ).toEqual({
      title: 'Ensayo 1 - Villancicos Solidarios - Parte 1',
      year: 2026,
    });
  });
});

describe('groupEvents: evento → año → repertorios', () => {
  it('lo de hoy sale como un evento con 2026 y 2025, el más nuevo primero', () => {
    const groups = groupEvents(packsToday);
    const vs = groups[0];
    expect(vs.id).toBe('villancicos-solidarios');
    expect(vs.title).toBe('Villancicos Solidarios');
    expect(vs.editions.map((e) => e.year)).toEqual([2026, 2025]);
    expect(vs.editions[1].place).toBe('Edificio Hucha');
    // En su edición, por nombre (con números bien ordenados).
    expect(vs.editions[1].repertorios.map((r) => r.name)).toEqual([
      'Mañana 1',
      'Mañana 2',
      'Tarde 1',
    ]);
    expect(vs.editions[0].repertorios.map((r) => r.name)).toEqual([
      'Ensayo 1 - Parte 1',
    ]);
  });

  it('lo que no dice de qué evento es va aparte, al final', () => {
    const groups = groupEvents(packsToday);
    expect(groups[groups.length - 1].id).toBe(LOOSE_EVENT_ID);
  });

  it('lo explícito manda: eventId, título, año, sitio, coro y orden', () => {
    const packs = parsePacks({
      b: {
        title: 'Tarde 1',
        event: 'cualquier cosa 1999',
        eventId: 'villancicos-solidarios',
        eventTitle: 'Villancicos Solidarios',
        year: 2026,
        place: 'Cuatro Esquinas',
        choir: { id: 'c1', name: 'Coro Consolación Castellón' },
        order: 2,
        items: [song],
      },
      a: {
        title: 'Mañana 1',
        eventId: 'villancicos-solidarios',
        year: '2026',
        order: 1,
        items: [song],
      },
    });
    const [g] = groupEvents(packs);
    expect(g).toMatchObject({
      id: 'villancicos-solidarios',
      title: 'Villancicos Solidarios',
      choir: { id: 'c1', name: 'Coro Consolación Castellón' },
    });
    expect(g.editions).toHaveLength(1);
    expect(g.editions[0]).toMatchObject({
      year: 2026,
      place: 'Cuatro Esquinas',
    });
    expect(g.editions[0].repertorios.map((r) => r.name)).toEqual([
      'Mañana 1',
      'Tarde 1',
    ]);
  });

  it('dentro de un día, por la hora a la que empiezan', () => {
    const packs = parsePacks({
      t: {
        title: 'Tarde',
        event: 'Fiesta 2026',
        start: '17:00',
        items: [song],
      },
      m: {
        title: 'Mañana',
        event: 'Fiesta 2026',
        start: '9:30',
        items: [song],
      },
    });
    expect(
      groupEvents(packs)[0].editions[0].repertorios.map((r) => r.name),
    ).toEqual(['Mañana', 'Tarde']);
  });
});

describe('la edición de ahora (songs/cantoralConfig)', () => {
  const today = new Date(2026, 11, 11);

  it('sin packs nombrados: los de su evento y SU año, nunca los de 2025', () => {
    const { current } = buildEvents(
      packsToday,
      event({ title: 'Ensayos Villancicos Solidarios', date: '2026-12-08' }),
      today,
    );
    expect(current?.eventId).toBe('villancicos-solidarios');
    expect(current?.year).toBe(2026);
    expect(current?.repertorios.map((r) => r.id)).toEqual(['pack:pack-nuevo']);
  });

  it('la config de hoy (nombra «pack-nuevo»): el ensayo es de Villancicos Solidarios 2026', () => {
    // Tal cual está en `songs/cantoralConfig` el 11/12/2026. El título del
    // pack no puede encontrarse a sí mismo y salir como evento aparte.
    const { current, groups } = buildEvents(
      packsToday,
      event({
        title: 'Ensayos Villancicos Solidarios',
        place: 'Cole',
        date: '2026-12-08',
        packs: ['pack-nuevo'],
      }),
      today,
    );
    expect(current).toEqual({
      eventId: 'villancicos-solidarios',
      year: 2026,
      repertorios: [expect.objectContaining({ id: 'pack:pack-nuevo' })],
    });
    expect(groups.map((g) => g.id)).toEqual([
      'villancicos-solidarios',
      LOOSE_EVENT_ID,
    ]);
    expect(groups[0].title).toBe('Villancicos Solidarios');
    expect(groups[0].editions.map((e) => e.year)).toEqual([2026, 2025]);
  });

  it('si aún no hay ninguno de este año, vacío (no los del año pasado)', () => {
    const packs2025 = packsToday.filter((p) => p.id !== 'pack:pack-nuevo');
    const { current, groups } = buildEvents(packs2025, event(), today);
    expect(current?.year).toBe(2026);
    expect(current?.repertorios).toEqual([]);
    // La edición de 2026 sale igual (vacía), encima de la de 2025.
    expect(groups[0].editions.map((e) => e.year)).toEqual([2026, 2025]);
  });

  it('los packs nombrados mandan, en su orden', () => {
    const { current } = buildEvents(
      packsToday,
      event({
        packs: ['hucha-2025-tarde-1', 'hucha-2025-manana-1', 'no-existe'],
      }),
      today,
    );
    expect(current?.year).toBe(2025);
    expect(current?.repertorios.map((r) => r.name)).toEqual([
      'Tarde 1',
      'Mañana 1',
    ]);
  });

  it('eventId, año y coro explícitos de la config', () => {
    const ed = configEdition(
      event({
        title: 'Lo que sea',
        eventId: 'villancicos-solidarios',
        year: 2026,
        choir: { name: 'Coro Consolación Castellón' },
      }),
      packsToday,
      today,
    );
    expect(ed).toMatchObject({
      eventId: 'villancicos-solidarios',
      year: 2026,
      choir: { name: 'Coro Consolación Castellón' },
    });
  });

  it('un evento nuevo sin nada publicado sale con su año', () => {
    const { groups, current } = buildEvents(
      [],
      event({ title: 'Pascua joven', date: '2027-04-01' }),
      today,
    );
    expect(groups.map((g) => g.id)).toEqual(['pascua-joven']);
    expect(current).toEqual({
      eventId: 'pascua-joven',
      year: 2027,
      repertorios: [],
    });
  });
});

describe('editionLabel / findEdition', () => {
  it('«Villancicos Solidarios 2025 · Edificio Hucha»', () => {
    const groups = groupEvents(packsToday);
    const found = findEdition(groups, 'pack:hucha-2025-tarde-1');
    expect(found && editionLabel(found.group, found.edition)).toBe(
      'Villancicos Solidarios 2025 · Edificio Hucha',
    );
    // El del ensayo, con el título del evento (no el suyo largo).
    const ensayo = findEdition(groups, 'pack:pack-nuevo');
    expect(ensayo && editionLabel(ensayo.group, ensayo.edition)).toBe(
      'Villancicos Solidarios 2026',
    );
  });
});
