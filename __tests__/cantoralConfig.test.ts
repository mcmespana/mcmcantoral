/**
 * La configuración remota del cantoral (`utils/cantoralConfig.ts`) la escribe
 * una persona a mano o el panel: un campo mal puesto no puede cerrar la app a
 * todo el mundo (mantenimiento, versión mínima), dejar el evento sin directo
 * ni quedarse en modo Navidad en enero.
 */
import {
  DEFAULT_CANTORAL_CONFIG,
  DEFAULT_LIVE_PRESETS,
  DEFAULT_REACTIONS,
  effectiveMode,
  localIsoDate,
  parseCantoralConfig,
} from '@/utils/cantoralConfig';

describe('lo que llega mal puesto', () => {
  it.each([[null], [undefined], ['navidad'], [7], [true], [[]], [{}]])(
    'con %p la app se abre como siempre',
    (raw) => {
      expect(parseCantoralConfig(raw)).toEqual(
        expect.objectContaining(DEFAULT_CANTORAL_CONFIG),
      );
    },
  );

  it('todos los campos con el tipo cambiado: ninguno rompe ni bloquea', () => {
    const c = parseCantoralConfig({
      mode: 'NAVIDAD',
      from: '19/12/2026',
      to: 20261224,
      featuredCategory: 5,
      event: 'Villancicos',
      livePresets: { a: 1 },
      reactions: '🔥',
      maintenance: 'true',
      maintenanceMessage: {},
      minAppVersion: 2,
      minAppVersionSkips: '3',
      volumeButtons: 'no',
      publicFx: true,
      techKeyHash: 0,
    });
    expect(c).toEqual(expect.objectContaining(DEFAULT_CANTORAL_CONFIG));
    expect([c.from, c.to, c.event, c.featuredCategory]).toEqual(
      Array(4).fill(undefined),
    );
  });
});

describe('lo que puede cerrar la app', () => {
  it('el mantenimiento solo se enciende con un sí de verdad', () => {
    expect(parseCantoralConfig({ maintenance: true }).maintenance).toBe(true);
    for (const v of ['true', 1, 'false', {}])
      expect(parseCantoralConfig({ maintenance: v }).maintenance).toBe(false);
  });

  it('cuántas veces se puede saltar «actualiza»: 0 es estricto, lo raro no', () => {
    const skips = (minAppVersionSkips: unknown) =>
      parseCantoralConfig({ minAppVersionSkips }).minAppVersionSkips;
    expect(skips(0)).toBe(0);
    expect(skips(2.9)).toBe(2);
    for (const v of [-1, NaN, Infinity, '0', null, undefined])
      expect(skips(v)).toBeNull();
  });

  it('los botones de volumen siguen de pedal salvo que se apaguen, uno a uno', () => {
    expect(
      parseCantoralConfig({ volumeButtons: { ios: false } }).volumeButtons,
    ).toEqual({ ios: false, android: true });
  });
});

describe('el evento', () => {
  const event = {
    title: ' Villancicos Solidarios ',
    date: '2026-12-19',
    packs: ['manana1', '', 7, ' tarde1 '],
    liveKey: ' villancicos-2026 ',
    liveTransport: 'local',
    leadPinHash: 'abc',
    eventId: 'villancicos',
    year: '2026',
    choir: { id: 'castellon-4f2a', name: 'Castellón' },
  };

  it('se lee entero, con el año escrito como texto y los packs limpios', () => {
    expect(parseCantoralConfig({ event }).event).toEqual({
      title: 'Villancicos Solidarios',
      place: undefined,
      date: '2026-12-19',
      packs: ['manana1', 'tarde1'],
      liveKey: 'villancicos-2026',
      liveTransport: 'local',
      leadPinHash: 'abc',
      eventId: 'villancicos',
      year: 2026,
      choir: { id: 'castellon-4f2a', name: 'Castellón' },
    });
  });

  it('sin título no hay evento; con lo demás roto, sí', () => {
    expect(parseCantoralConfig({ event: { packs: ['a'] } }).event).toBe(
      undefined,
    );
    const e = parseCantoralConfig({
      event: {
        title: 'V',
        packs: 'manana1',
        date: 'mañana',
        year: 26,
        choir: { id: 'solo-id' },
        liveTransport: 'wifi',
      },
    }).event!;
    expect(e.packs).toEqual([]);
    expect([e.date, e.year, e.choir, e.liveTransport]).toEqual(
      Array(4).fill(undefined),
    );
  });

  it('el coro puede venir solo con su nombre', () => {
    const choir = (v: unknown) =>
      parseCantoralConfig({ event: { title: 'V', choir: v } }).event?.choir;
    expect(choir('Castellón')).toEqual({ name: 'Castellón' });
    expect(choir({ name: 'Castellón' })).toEqual({ name: 'Castellón' });
    expect(choir('  ')).toBeUndefined();
  });
});

describe('avisos del directo', () => {
  it('se pueden escribir como texto; repetidos y vacíos, fuera', () => {
    const { livePresets } = parseCantoralConfig({
      livePresets: [
        'Más lento',
        { id: 'fin', text: 'Final', kind: 'destello' },
        { id: 'fin', text: 'Repetido' },
        { id: 'x', text: '  ' },
        null,
        { text: 'Raro', kind: 'explosión' },
      ],
    });
    expect(livePresets).toEqual([
      { id: 'p0', text: 'Más lento', kind: 'cinta' },
      { id: 'fin', text: 'Final', kind: 'destello' },
      { id: 'p5', text: 'Raro', kind: 'cinta' },
    ]);
  });

  it('una lista vacía no deja a quien dirige sin avisos ni al coro sin reacciones', () => {
    const c = parseCantoralConfig({
      livePresets: [{}, ''],
      reactions: ['', 3],
    });
    expect(c.livePresets).toEqual(DEFAULT_LIVE_PRESETS);
    expect(c.reactions).toEqual(DEFAULT_REACTIONS);
  });
});

describe('qué modo manda hoy', () => {
  const xmas = parseCantoralConfig({
    mode: 'navidad',
    from: '2026-12-01',
    to: '2027-01-06',
  });

  it('Navidad del primer al último día, incluidos, y luego vuelve sola', () => {
    expect(effectiveMode(xmas, '2026-11-30')).toBe('normal');
    expect(effectiveMode(xmas, '2026-12-01')).toBe('navidad');
    expect(effectiveMode(xmas, '2027-01-06')).toBe('navidad');
    expect(effectiveMode(xmas, '2027-01-07')).toBe('normal');
  });

  it('sin fechas vale siempre, y en modo normal nunca es Navidad', () => {
    expect(
      effectiveMode(parseCantoralConfig({ mode: 'navidad' }), '2026-07-01'),
    ).toBe('navidad');
    expect(effectiveMode({ ...xmas, mode: 'normal' }, '2026-12-19')).toBe(
      'normal',
    );
  });

  it('el día es el de aquí, no el de Londres', () => {
    // 00:30 del 1 de enero en Madrid: en Londres aún es Nochevieja (fijado a
    // mano, que quien pasa las pruebas puede estar en cualquier huso).
    const madrid = new Date(2027, 0, 1, 0, 30);
    Object.assign(madrid, {
      getUTCFullYear: () => 2026,
      getUTCMonth: () => 11,
      getUTCDate: () => 31,
      toISOString: () => '2026-12-31T23:30:00.000Z',
    });
    expect(localIsoDate(madrid)).toBe('2027-01-01');
    expect(localIsoDate(new Date(2026, 11, 9, 23, 59))).toBe('2026-12-09');
  });
});
