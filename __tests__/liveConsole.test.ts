/**
 * La consola de quien dirige (`utils/liveConsole.ts`): «Maestros», «Equipo
 * base», por dónde te siguen y la cabecera del bloque en la Lista.
 */
import {
  baseStationStatus,
  blockFillLine,
  blockTimeRange,
  liveMasters,
  mastersLine,
  viaBreakdown,
} from '@/utils/liveConsole';

describe('Maestros', () => {
  const cloud = {
    d2: { name: 'Ana', joinedAt: 200 },
    d1: { name: 'David', joinedAt: 100 },
    d3: { joinedAt: 300 },
  };

  it('por orden de llegada, tú marcado', () => {
    const m = liveMasters(cloud, {
      deviceId: 'd1',
      name: 'David',
      leading: true,
    });
    expect(m.map((x) => x.deviceId)).toEqual(['d1', 'd2', 'd3']);
    expect(mastersLine(m)).toBe('David (tú) · Ana · otro');
  });

  it('solo por la wifi (sin nube): estás tú igual', () => {
    expect(
      mastersLine(liveMasters(null, { deviceId: 'd9', leading: true })),
    ).toBe('Solo tú');
    expect(
      mastersLine(
        liveMasters(
          { d2: { name: 'Ana', joinedAt: 1 } },
          {
            deviceId: 'd9',
            leading: true,
          },
        ),
      ),
    ).toBe('Ana · Tú');
  });

  it('sin nombre se cuentan', () => {
    expect(
      mastersLine(
        liveMasters(
          { a: { joinedAt: 1 }, b: { joinedAt: 2 }, me: { joinedAt: 3 } },
          { deviceId: 'me', name: 'Marta', leading: true },
        ),
      ),
    ).toBe('Marta (tú) · 2 más');
  });

  it('quien no dirige no se añade', () => {
    expect(liveMasters(null, { deviceId: 'x', leading: false })).toEqual([]);
  });
});

describe('Equipo base', () => {
  it('sin wifi en el directo, no hay fila', () => {
    expect(
      baseStationStatus({
        transports: ['cloud'],
        serving: false,
        localAlive: false,
      }),
    ).toBeNull();
  });

  it('este, otro o nadie (y nadie es un aviso)', () => {
    expect(
      baseStationStatus({
        transports: ['local'],
        serving: true,
        localAlive: true,
      })?.value,
    ).toBe('Este dispositivo');
    expect(
      baseStationStatus({
        transports: ['local', 'cloud'],
        serving: false,
        localAlive: true,
      })?.value,
    ).toBe('Otro dispositivo');
    const none = baseStationStatus({
      transports: ['local', 'cloud'],
      serving: false,
      localAlive: false,
    });
    expect(none).toEqual({
      value: 'Nadie',
      meta: 'Sin servidor en la wifi: va por internet',
      warn: true,
    });
  });
});

describe('por dónde te siguen', () => {
  it('largo en la consola, corto en la fila del móvil; sin las vías a cero', () => {
    expect(viaBreakdown({ local: 34, cloud: 4 })).toBe(
      '34 por la wifi del coro · 4 por la nube',
    );
    expect(viaBreakdown({ local: 34, cloud: 4 }, { short: true })).toBe(
      '34 wifi · 4 nube',
    );
    expect(viaBreakdown({ local: 0, cloud: 3 }, { short: true })).toBe(
      '3 nube',
    );
    expect(viaBreakdown({ local: 0, cloud: 0 })).toBe('');
  });
});

describe('cabecera del bloque', () => {
  it('la hora y hasta cuándo', () => {
    expect(blockTimeRange('10:00', 60)).toBe('10:00–11:00');
    expect(blockTimeRange('9:30', 45)).toBe('09:30–10:15');
    expect(blockTimeRange('23:30', 60)).toBe('23:30–00:30');
    expect(blockTimeRange('10:00', undefined)).toBe('10:00');
    expect(blockTimeRange(undefined, 60)).toBeNull();
  });

  it('cuánto suma frente a lo que tiene que durar', () => {
    expect(blockFillLine(3540, 60)).toBe('59 de 60 min');
    expect(blockFillLine(3540, 60, 2)).toBe('~59 de 60 min');
    expect(blockFillLine(0, 60)).toBeNull();
    expect(blockFillLine(3540, undefined)).toBeNull();
  });
});
