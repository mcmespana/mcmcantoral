import {
  abcBlockRanges,
  abcToneCheck,
  chordKey,
  parseKeyName,
  songChords,
  transposeAbcBlock,
} from '@/utils/abcToneCheck';
import { abcBlocks } from '@/utils/abcParts';

// Los mismos casos que `mcmapp-cantoral/scripts/test_tonos_abc.py` y
// `scripts/admin/test_partituras.js`: las tres revisiones dicen lo mismo.
const BODY_C = [
  '[C]Navidad, Navidad, ya es [F]Navidad',
  '[F]Que las luces i[C]luminen [G]toda la ciuda[G7]d',
  '[C]Navidad, Navidad, ya es Navidad',
  '[F]Bailaremos [C]esta noche [G]que ya es Navi[C]dad',
].join('\n');

// Una escala entera: con la armadura del K:, casa solo con su tono.
const score = (k: string, music = 'C D E F | G A B c |]') =>
  `X:1\nM:4/4\nL:1/8\nK:${k}\n${music}`;

describe('parseKeyName', () => {
  it('entiende inglés, español, menores y modos (por su armadura)', () => {
    expect(parseKeyName('Eb')).toEqual({ pc: 3, minor: false, major: 3 });
    expect(parseKeyName('Am')?.major).toBe(0);
    expect(parseKeyName('F#m')?.major).toBe(9);
    expect(parseKeyName('Sol')?.major).toBe(7);
    expect(parseKeyName('Si♭')?.major).toBe(10);
    expect(parseKeyName('Ddor')?.major).toBe(0);
    expect(parseKeyName('none')).toBeNull();
    expect(parseKeyName('')).toBeNull();
  });
});

describe('el tono de los acordes', () => {
  it('saca los acordes de la letra y no los de las partituras', () => {
    const cho = `{start_of_abc: Violín}\nK:G\n"D7"d2 [GB]2 |]\n{end_of_abc}\n[Am]Hola [E7]tú`;
    expect(songChords(cho)).toEqual(['Am', 'E7']);
  });
  it('adivina DO con DO-FA-SOL-SOL7', () => {
    expect(chordKey(songChords(BODY_C))?.major).toBe(0);
  });
  it('sin acordes suficientes no adivina', () => {
    expect(chordKey(['C', 'G'])).toBeNull();
  });
});

describe('abcToneCheck', () => {
  it('en el tono de los acordes: bien', () => {
    const r = abcToneCheck(score('G'), 'G', 0)!;
    expect(r.ok).toBe(true);
    expect(r.off).toBe(0);
    expect(r.text).toBe('En Sol, el tono de los acordes.');
    expect(r.action).toBe('none');
  });

  it('La menor y Do mayor son la misma armadura', () => {
    expect(abcToneCheck(score('C'), 'Am', 1)!.ok).toBe(true);
  });

  it('SOL con cejilla 3 escrita en SI♭: en lo que suena, bajarla 3', () => {
    const r = abcToneCheck(score('Bb'), 'G', 3)!;
    expect(r.ok).toBe(false);
    expect(r.off).toBe(3);
    expect(r.fix).toBe(-3);
    expect(r.reasons).toEqual(['sonando']);
    expect(r.text).toContain('Está en Si♭ y debería estar en Sol');
    expect(r.text).toContain('Bájala 3 semitonos');
  });

  it('DO escrita en RE sin cejilla: para trompeta en Si♭', () => {
    const r = abcToneCheck(score('D'), 'C', 0)!;
    expect(r.reasons).toEqual(['sib']);
    expect(r.fix).toBe(-2);
  });

  it('SOL con cejilla 3 escrita en DO: lo que suena y en Si♭', () => {
    const r = abcToneCheck(score('C'), 'G', 3)!;
    expect(r.reasons).toEqual(['sonando+sib']);
    expect(r.fix).toBe(-5);
  });

  it('saxo alto en Mi♭', () => {
    expect(abcToneCheck(score('A'), 'C', 0)!.reasons).toEqual(['mib']);
  });

  it('otra cosa: dice cuánto, sin inventarse el porqué', () => {
    const r = abcToneCheck(score('E'), 'C', 0)!;
    expect(r.reasons).toEqual([]);
    expect(r.text).toBe(
      'Está en Mi y debería estar en Do. Bájala 4 semitonos.',
    );
  });

  it('sin K: se lee como Do y lo dice', () => {
    const r = abcToneCheck('X:1\nL:1/8\nc2 e2 |]', 'C', 0)!;
    expect(r.ok).toBe(true);
    expect(r.noKey).toBe(true);
    expect(r.text).toContain('No lleva K:');
  });

  it('el caso de «Ya es Navidad»: {key: F} con acordes en DO, cejilla 3 y K:Eb', () => {
    const cho = `{key: F}\n{capo: 3}\n{start_of_abc: Trompeta · Intro}\n${score('Eb')}\n{end_of_abc}\n${BODY_C}`;
    const r = abcToneCheck(abcBlocks(cho)[0].abc, 'F', 3, cho)!;
    expect(r.keyMismatch).toEqual({ declared: 'Fa', chords: 'Do' });
    expect(r.expected).toBe('Do');
    expect(r.reasons).toEqual(['sonando']);
    expect(r.fix).toBe(-3);
    expect(r.ok).toBe(false);
  });

  it('ya arreglada, pero con el {key:} mal: lo dice', () => {
    const cho = `{key: F}\n{capo: 3}\n${BODY_C}`;
    const r = abcToneCheck(score('C'), 'F', 3, cho)!;
    expect([r.off, r.action, r.ok]).toEqual([0, 'none', false]);
    expect(r.text).toContain('corrige el {key:}');
  });

  it('un {key:} que cuadra con los acordes no se discute', () => {
    const cho = `{key: C}\n${BODY_C}`;
    expect(abcToneCheck(score('C'), 'C', 0, cho)!.keyMismatch).toBeUndefined();
  });

  it('solo la armadura mal: las notas ya casan con los acordes, no se mueve', () => {
    // «El principio de algo»: K:F copiado del {key:}, pero solo Do-Re-Mi.
    const r = abcToneCheck(score('F', 'C2 CC ED C2 | E2 D2 C4 |]'), 'C', 3)!;
    expect(r.action).toBe('armadura');
    expect(r.fix).toBe(0);
    expect(r.ok).toBe(false);
    expect(r.text).toContain('revisa solo el K:');
  });

  it('sin notas que lo aclaren, si está justo lo que sube la cejilla, se mueve', () => {
    // En Sol, subida 5 (lo que suena con la cejilla 5): no lleva ningún Fa,
    // así que casa igual de bien con Do que con Sol. No es el K:.
    const up = transposeAbcBlock(
      `{start_of_abc: X}\n${score('G', 'G2 B2 d2 g2 | f2 e2 d4 |]')}\n{end_of_abc}`,
      0,
      5,
    );
    const r = abcToneCheck(abcBlocks(up)[0].abc, 'G', 5)!;
    expect(r.action).toBe('transpose');
    expect(r.reasons).toEqual(['sonando']);
    expect(r.fix).toBe(-5);
  });

  it('armadura del {key:} y acordes en otro tono: mirar, sin adivinar', () => {
    const cho = `{key: F}\n${BODY_C}`;
    const r = abcToneCheck(score('F'), 'F', 0, cho)!;
    expect(r.action).toBe('mirar-tono');
    expect(r.fix).toBe(0);
    expect(r.text).toContain('Mira cuál de los dos es el bueno');
  });

  it('sin tono ni acordes no dice nada', () => {
    expect(abcToneCheck(score('C'), '', 0, '')).toBeNull();
  });
});

describe('transposeAbcBlock', () => {
  const cho = [
    '{key: G}',
    '{start_of_abc: Violín · Intro}',
    'X:1',
    'L:1/8',
    'K:Bb',
    '"Bb"B2 d2 f4 |]',
    '{end_of_abc}',
    '[G]Hola',
    '{start_of_abc: Trompeta}',
    'K:G',
    'G2 B2 |]',
    '{end_of_abc}',
  ].join('\n');

  it('localiza cada bloque', () => {
    expect(abcBlockRanges(cho).map((r) => [r.start, r.end, r.label])).toEqual([
      [1, 6, 'Violín · Intro'],
      [8, 11, 'Trompeta'],
    ]);
  });

  it('baja solo la partitura elegida, con armadura y cifrado', () => {
    const out = transposeAbcBlock(cho, 0, -3);
    const blocks = abcBlocks(out);
    expect(blocks[0].abc).toContain('K:G');
    expect(blocks[0].abc).toContain('"G"G2 B2 d4 |]');
    expect(blocks[1].abc).toBe('K:G\nG2 B2 |]');
    expect(out.split('\n')[7]).toBe('[G]Hola');
  });

  it('subir y bajar un semitono deja lo mismo', () => {
    const up = transposeAbcBlock(cho, 1, 1);
    expect(abcBlocks(up)[1].abc).toContain('K:Ab');
    expect(transposeAbcBlock(up, 1, -1)).toBe(cho);
  });

  it('fuera de rango o 0: igual', () => {
    expect(transposeAbcBlock(cho, 5, 1)).toBe(cho);
    expect(transposeAbcBlock(cho, 0, 12)).toBe(cho);
  });
});
