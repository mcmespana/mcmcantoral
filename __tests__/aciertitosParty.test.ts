import {
  FACES,
  FIESTA,
  PARTY_COUNTS,
  TRICKS,
  hashOf,
  makeFloaters,
  makeRadial,
  makeRain,
  pick,
} from '@/services/aciertitos/party';
import { seeded } from '@/utils/seeded';

describe('la fiesta de los aciertitos', () => {
  it('con la misma semilla sale la misma fiesta; con otra, otra', () => {
    expect(makeRain(10, seeded(7))).toEqual(makeRain(10, seeded(7)));
    expect(makeRain(10, seeded(7))).not.toEqual(makeRain(10, seeded(8)));
    const r = seeded(1);
    for (let i = 0; i < 1000; i++) {
      const v = r();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('la lluvia cae dentro de la pantalla y con tiempos razonables', () => {
    const rain = makeRain(
      PARTY_COUNTS.mega.rain,
      seeded(3),
      PARTY_COUNTS.mega.ms,
    );
    expect(rain).toHaveLength(PARTY_COUNTS.mega.rain);
    for (const p of rain) {
      expect(FIESTA).toContain(p.emoji);
      expect(p.x).toBeGreaterThan(0);
      expect(p.x).toBeLessThan(1);
      expect(p.size).toBeGreaterThanOrEqual(24);
      expect(p.size).toBeLessThanOrEqual(52);
      // Nada empieza ni acaba cuando ya se ha cerrado la fiesta.
      expect(p.delay + p.duration).toBeLessThan(PARTY_COUNTS.mega.ms);
    }
    // Con cualquier semilla, también en la fiesta chica.
    for (let seed = 0; seed < 200; seed++) {
      const mini = makeRain(
        PARTY_COUNTS.mini.rain,
        seeded(seed),
        PARTY_COUNTS.mini.ms,
      );
      for (const p of mini) {
        expect(p.delay + p.duration).toBeLessThan(PARTY_COUNTS.mini.ms);
      }
    }
  });

  it('el estallido reparte los emojis por todo el círculo', () => {
    const n = PARTY_COUNTS.mega.radial;
    const radial = makeRadial(n, seeded(5));
    expect(radial).toHaveLength(n);
    const sorted = radial
      .map((p) => ((p.angle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2))
      .sort((a, b) => a - b);
    // Ningún hueco enorme sin emojis (la mitad de la vuelta, como mucho).
    for (let i = 1; i < sorted.length; i++) {
      expect(sorted[i] - sorted[i - 1]).toBeLessThan(Math.PI);
    }
    expect(makeRadial(0, seeded(5))).toEqual([]);
  });

  it('los flotadores del fondo caben en la pantalla', () => {
    for (const f of makeFloaters(30, seeded(9))) {
      expect(f.x).toBeGreaterThanOrEqual(0);
      expect(f.x).toBeLessThanOrEqual(1);
      expect(f.y).toBeGreaterThanOrEqual(0);
      expect(f.y).toBeLessThanOrEqual(1);
      expect(f.period).toBeGreaterThan(0);
    }
  });

  it('el hash es estable y reparte', () => {
    expect(hashOf('abc')).toBe(hashOf('abc'));
    const ids = Array.from({ length: 40 }, (_, i) => hashOf(`a${i}k2f`) % 7);
    expect(new Set(ids).size).toBeGreaterThan(4);
  });

  it('las listas no repiten y pick no se sale', () => {
    expect(new Set(FIESTA).size).toBe(FIESTA.length);
    expect(new Set(FACES).size).toBe(FACES.length);
    expect(new Set(TRICKS).size).toBe(TRICKS.length);
    expect(pick(FACES, () => 0.9999999)).toBe(FACES[FACES.length - 1]);
  });
});
