import {
  abcFromPitch,
  abcKey,
  abcPitch,
  gridToAbcMusic,
  quantize,
  segmentPitch,
  type PitchSample,
} from '@/utils/abcFromPitch';

/** Lecturas cada 25 ms: [midi, ms] por nota (midi null = silencio). */
function hum(
  notes: [number | null, number][],
  jitter = 0.2,
  step = 25,
): PitchSample[] {
  const out: PitchSample[] = [];
  let t = 0;
  notes.forEach(([midi, ms], k) => {
    for (let x = 0; x < ms; x += step) {
      const wobble = midi == null ? null : midi + (k % 2 ? jitter : -jitter);
      out.push({ time: t, midi: wobble });
      t += step;
    }
  });
  return out;
}

describe('abcKey', () => {
  it('lee la tonalidad de la canción en inglés o en español', () => {
    expect(abcKey('G')).toBe('G');
    expect(abcKey('Em')).toBe('Em');
    expect(abcKey('Sol')).toBe('G');
    expect(abcKey('Lam')).toBe('Am');
    expect(abcKey('Si♭')).toBe('Bb');
    expect(abcKey('Gmaj7')).toBe('G');
    expect(abcKey('')).toBe('C');
    expect(abcKey('H')).toBe('C');
  });

  it('menor dicho de otras maneras, modos y enarmónicas', () => {
    expect(abcKey('Re menor')).toBe('Dm');
    expect(abcKey('Re mayor')).toBe('D');
    expect(abcKey('Dmin')).toBe('Dm');
    expect(abcKey('Dmix')).toBe('D');
    expect(abcKey('Sol#')).toBe('Ab');
    expect(abcKey('D#')).toBe('Eb');
    expect(abcKey('A#')).toBe('Bb');
    expect(abcKey('Sol#m')).toBe('G#m');
  });
});

describe('segmentPitch', () => {
  it('lecturas seguidas = una nota; quita picos y lo que es muy corto', () => {
    const s = hum([
      [67, 300],
      [69, 300],
    ]);
    s[3] = { ...s[3], midi: 79 }; // un pico suelto
    const n = segmentPitch(s);
    expect(n.map((x) => x.midi)).toEqual([67, 69]);
    expect(n[0].end).toBe(n[1].start);
  });

  it('los silencios cuentan; un rozamiento de 40 ms no', () => {
    const n = segmentPitch(
      hum([
        [60, 200],
        [61, 40],
        [null, 200],
        [62, 200],
      ]),
    );
    expect(n.map((x) => x.midi)).toEqual([60, null, 62]);
  });
});

describe('quantize', () => {
  it('cuadra a semicorcheas desde la primera nota, sin silencios al borde', () => {
    // 120 bpm: negra = 500 ms, semicorchea = 125 ms.
    const g = quantize(
      [
        { midi: null, start: 0, end: 300 },
        { midi: 67, start: 300, end: 790 },
        { midi: 69, start: 790, end: 1060 },
        { midi: null, start: 1060, end: 1300 },
        { midi: 71, start: 1300, end: 2300 },
        { midi: null, start: 2300, end: 3000 },
      ],
      120,
    );
    expect(g).toEqual([
      { midi: 67, start: 0, len: 4 },
      { midi: 69, start: 4, len: 2 },
      { midi: null, start: 6, len: 2 },
      { midi: 71, start: 8, len: 8 },
    ]);
  });
});

describe('abcPitch', () => {
  it('con la armadura y lo que arrastra el compás', () => {
    const bar: Record<string, number> = {};
    expect(abcPitch(66, 1, bar)).toBe('F'); // Fa♯ en Sol
    expect(abcPitch(65, 1, bar)).toBe('=F');
    expect(abcPitch(65, 1, bar)).toBe('F'); // ya natural
    expect(abcPitch(66, 1, bar)).toBe('^F');
    expect(abcPitch(70, -1, {})).toBe('B'); // Si♭ en Fa
    expect(abcPitch(61, -1, {})).toBe('_D');
    expect([48, 60, 72, 84].map((m) => abcPitch(m, 0, {}))).toEqual([
      'C,',
      'C',
      'c',
      "c'",
    ]);
  });
});

describe('gridToAbcMusic', () => {
  it('barras cada compás, ligadura si cruza, corcheas juntas por pulso', () => {
    const m = gridToAbcMusic(
      [
        { midi: 67, start: 0, len: 2 },
        { midi: 69, start: 2, len: 2 },
        { midi: 71, start: 4, len: 4 },
        { midi: 72, start: 8, len: 12 }, // cruza la barra
        { midi: null, start: 20, len: 4 },
      ],
      { key: 'G' },
    );
    expect(m).toBe('GA B2 c4- | c2 z2 |]');
  });

  it('una nota que vuelve a su armadura en el compás siguiente', () => {
    const m = gridToAbcMusic(
      [
        { midi: 65, start: 0, len: 16 },
        { midi: 66, start: 16, len: 16 },
      ],
      { key: 'G' },
    );
    expect(m).toBe('=F8 | F8 |]');
  });
});

describe('gridToAbcMusic: figuras que existen', () => {
  it('lo que no cabe en una figura se parte en trozos ligados', () => {
    const m = gridToAbcMusic(
      [
        { midi: 72, start: 0, len: 10 },
        { midi: null, start: 10, len: 6 },
        { midi: 61, start: 16, len: 9 },
      ],
      { key: 'F' },
    );
    expect(m).toBe('c4- c z3 | _D4- D/ |]');
  });
});

describe('abcFromPitch', () => {
  it('un riff tarareado a 100 bpm sale en ABC listo para revisar', () => {
    // 100 bpm: corchea = 300 ms, negra = 600 ms.
    const abc = abcFromPitch(
      hum([
        [null, 400],
        [74, 600],
        [71, 300],
        [72, 300],
        [69, 600],
        [67, 600],
        [71, 1200],
        [67, 1200],
        [null, 500],
      ]),
      { bpm: 100, key: 'G' },
    );
    expect(abc).toBe(
      [
        'X:1',
        'M:4/4',
        'L:1/8',
        'Q:1/4=100',
        'K:G',
        'd2 Bc A2 G2 | B4 G4 |]',
      ].join('\n'),
    );
  });

  it('una nota repetida con un respiro corto son dos notas', () => {
    // 90 bpm: negra ≈ 667 ms. Do, respiro de 60 ms, Do, Re.
    const abc = abcFromPitch(
      hum([
        [60, 600],
        [null, 60],
        [60, 600],
        [62, 650],
      ]),
      { bpm: 90, key: 'C' },
    );
    expect(abc.split('\n').pop()).toBe('C2 C2 D2 |]');
  });

  it('en menor, la sensible va con sostenido (Do♯ en Re menor)', () => {
    const abc = abcFromPitch(
      hum([
        [61, 600],
        [62, 600],
      ]),
      { bpm: 100, key: 'Dm' },
    );
    expect(abc.split('\n').pop()).toBe('^C2 D2 |]');
  });

  it('sin nada que suene, nada', () => {
    expect(abcFromPitch(hum([[null, 1000]]), { bpm: 90 })).toBe('');
    expect(abcFromPitch([], { bpm: 90 })).toBe('');
  });
});
