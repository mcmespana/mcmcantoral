/**
 * Las partituras que se escriben con el teclado o se graban, y moverlas de
 * tono dentro del `.cho`. Aquí se leen con un lector de ABC propio (altura de
 * cada nota con su armadura y las alteraciones del compás): lo que importa es
 * qué nota suena, no cómo se escribe. Si falla, el violín toca otra melodía.
 */
import {
  appendNote,
  finishAbc,
  newAbc,
  storeShift,
  transposeAbc,
} from '@/utils/abcCompose';
import { abcToneCheck, transposeAbcBlock } from '@/utils/abcToneCheck';

const PC: Record<string, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};
const ALT: Record<string, number> = {
  '^^': 2,
  '^': 1,
  '=': 0,
  _: -1,
  __: -2,
};
/** Alteraciones de cada armadura, escritas a mano. */
const SIGNATURE: Record<string, string> = {
  C: '',
  G: 'F#',
  D: 'F#C#',
  A: 'F#C#G#',
  E: 'F#C#G#D#',
  B: 'F#C#G#D#A#',
  'F#': 'F#C#G#D#A#E#',
  F: 'Bb',
  Bb: 'BbEb',
  Eb: 'BbEbAb',
  Ab: 'BbEbAbDb',
  Db: 'BbEbAbDbGb',
  Am: '',
  Em: 'F#',
  Bm: 'F#C#',
  'F#m': 'F#C#G#',
  'C#m': 'F#C#G#D#',
  'G#m': 'F#C#G#D#A#',
  Dm: 'Bb',
  Gm: 'BbEb',
  Cm: 'BbEbAb',
  Fm: 'BbEbAbDb',
  Bbm: 'BbEbAbDbGb',
  Ebm: 'BbEbAbDbGbCb',
};

const keyOf = (abc: string) => /^K:\s*(\S+)/m.exec(abc)?.[1] ?? '';

/** Lo que suena: la altura MIDI de cada nota, en orden. */
function heard(abc: string): number[] {
  const signature = SIGNATURE[keyOf(abc)];
  if (signature === undefined) throw new Error(`armadura ${keyOf(abc)}`);
  const inKey: Record<string, number> = {};
  for (const [, l, a] of signature.matchAll(/([A-G])([#b])/g)) {
    inKey[l] = a === '#' ? 1 : -1;
  }
  const music = abc
    .split('\n')
    .filter((l) => !/^[A-Za-z]:/.test(l))
    .join('\n')
    .replace(/"[^"]*"|![^!]*!/g, '');
  const out: number[] = [];
  let bar: Record<string, number> = {};
  for (const m of music.matchAll(/\||(\^\^|\^|__|_|=)?([A-Ga-g])([,']*)/g)) {
    if (m[0] === '|') {
      bar = {};
      continue;
    }
    const letter = m[2].toUpperCase();
    const name = m[2] + m[3];
    if (m[1]) bar[name] = ALT[m[1]];
    let octave = m[2] === letter ? 5 : 6;
    for (const c of m[3]) octave += c === "'" ? 1 : -1;
    out.push(octave * 12 + PC[letter] + (bar[name] ?? inKey[letter] ?? 0));
  }
  return out;
}

const chords = (abc: string) =>
  [...abc.matchAll(/"([^"]*)"/g)].map((m) => m[1]);
const chordPcs = (abc: string, n = 0) =>
  chords(abc).map((c) =>
    c.replace(/(^|\/)([A-G])([#b]?)/g, (_m, bar, l, a) => {
      const pc = PC[l] + (a === '#' ? 1 : a === 'b' ? -1 : 0) + n;
      return `${bar}${((pc % 12) + 12) % 12}`;
    }),
  );
/** Todo menos las alturas: duraciones, barras, adornos, ligaduras… */
const rhythm = (abc: string) =>
  abc
    .split('\n')
    .filter((l) => !l.startsWith('K:'))
    .join('\n')
    .replace(/"[^"]*"/g, '"')
    .replace(/![^!]*!|(\^\^|\^|__|_|=)?[A-Ga-g][,']*/g, (m) =>
      m.startsWith('!') ? m : 'N',
    );

const TUNES = {
  'mayor, con alteraciones que duran el compás':
    'X:1\nM:4/4\nL:1/8\nK:G\n"G"G2 ^c2 c2 =f2 | "D7/F#"f2 ^c _B, !trill!d3 e/f/ | "Em"[Gce]2 z2 "C"c\'4- | c\'8 |]',
  'de bemoles': 'X:1\nL:1/8\nK:Eb\n"Eb"E2 A,2 =A2 A2 | "Ab/C"_d2 B2 "Bb7"D4 |]',
  'menor, con su sensible':
    'X:1\nL:1/4\nK:Dm\n"Dm"D ^C "A7"E ^c | "Gm"B G ^F D |]',
};

describe.each(Object.entries(TUNES))('una partitura %s', (_name, abc) => {
  // Por el camino corto, para no irse de octava: 7 arriba es 5 abajo.
  it.each([
    [1, 1],
    [2, 2],
    [3, 3],
    [5, 5],
    [6, -6],
    [7, -5],
    [-1, -1],
    [-4, -4],
    [-6, -6],
    [-9, 3],
  ])('%s semitonos: cada nota y cada cifrado se mueven eso', (asked, moved) => {
    const out = transposeAbc(abc, asked);
    expect(heard(out)).toEqual(heard(abc).map((n) => n + moved));
    expect(chordPcs(out)).toEqual(chordPcs(abc, asked));
    expect(rhythm(out)).toBe(rhythm(abc));
    // Volver atrás suena como al principio (con ±6, media octava, no
    // hay camino corto: va siempre hacia abajo).
    if (moved === -6) return;
    expect(heard(transposeAbc(out, -moved))).toEqual(heard(abc));
  });

  it('una octava es la misma partitura', () => {
    for (const n of [0, 12, -12]) expect(transposeAbc(abc, n)).toBe(abc);
  });
});

it('la armadura y los cifrados salen como se escriben en ese tono', () => {
  const at = (abc: string, n: number) => {
    const out = transposeAbc(abc, n);
    return [keyOf(out), ...chords(out)];
  };
  const G = 'K:G\n"G"G "D/F#"F |]';
  expect(at(G, 1)).toEqual(['Ab', 'Ab', 'Eb/G']);
  expect(at(G, 2)).toEqual(['A', 'A', 'E/G#']);
  // Una en menor sigue siendo menor.
  const Dm = 'K:Dm\n"Dm"D "A7"E |]';
  expect(at(Dm, 2)).toEqual(['Em', 'Em', 'B7']);
  expect(at(Dm, -2)).toEqual(['Cm', 'Cm', 'G7']);
});

describe('lo que toca el teclado es lo que queda escrito', () => {
  it('cualquier tecla, en cualquier tono y varias veces en el compás', () => {
    // Cromática de ida y vuelta: cada nota altera a la siguiente.
    const keys = Array.from({ length: 25 }, (_, i) => 55 + i);
    const played = [...keys, ...[...keys].reverse(), 61, 60, 61, 61, 60];
    for (const key of Object.keys(SIGNATURE)) {
      let abc = newAbc(key);
      for (const midi of played) abc = appendNote(abc, midi, 1 / 8);
      expect([key, heard(finishAbc(abc))]).toEqual([key, played]);
    }
  });
});

describe('la partitura en el tono de los acordes', () => {
  const song = (abc: string, capo: number) =>
    [
      '{title: X}',
      '{key: G}',
      `{capo: ${capo}}`,
      '[G]Hola [C]a [D]to[D7]dos, [Em]hola [G]',
      '{start_of_abc: Violín}',
      abc,
      '{end_of_abc}',
      '[G]Adiós',
    ].join('\n');
  // Con las siete notas de la escala, para que solo quepa en un tono.
  const GOOD = 'X:1\nL:1/8\nK:G\nG2 B2 d2 g2 | f2 e2 c2 A2 |]';
  const block = (cho: string) =>
    cho.split('{start_of_abc: Violín}\n')[1].split('\n{end_of_abc}')[0];

  it('escrita en lo que suena, se detecta y el arreglo propuesto la deja bien', () => {
    for (const capo of [1, 2, 3, 4, 5, 7]) {
      const sounding = transposeAbc(GOOD, capo);
      const cho = song(sounding, capo);
      const check = abcToneCheck(sounding, 'G', capo, cho)!;
      expect(check).toMatchObject({ ok: false, action: 'transpose' });
      expect(check.reasons).toContain('sonando');
      const fixed = transposeAbcBlock(cho, 0, check.fix);
      expect(heard(block(fixed))).toEqual(heard(GOOD));
      expect(abcToneCheck(block(fixed), 'G', capo, fixed)?.ok).toBe(true);
      // La letra, los acordes y la cabecera, al carácter.
      expect(fixed.replace(block(fixed), '')).toBe(cho.replace(sounding, ''));
      // Y al grabarla de nuevo, «en lo que suena» baja lo mismo.
      expect(
        heard(transposeAbc(sounding, storeShift('sonando', capo))),
      ).toEqual(heard(GOOD));
    }
  });

  it('la que ya está bien no se toca, con cejilla o sin ella', () => {
    for (const capo of [0, 2, 5]) {
      expect(abcToneCheck(GOOD, 'G', capo, song(GOOD, capo))).toMatchObject({
        ok: true,
        fix: 0,
      });
    }
    expect(storeShift('acordes', 3)).toBe(0);
  });
});
