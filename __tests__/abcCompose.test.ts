import {
  appendBar,
  appendNote,
  durToken,
  finishAbc,
  hasMusic,
  newAbc,
  noteAt,
  placeAbcBlock,
  lyricLines,
  replaceMusic,
  undoLast,
  transposeAbc,
  storeShift,
  keyLabel,
} from '@/utils/abcCompose';
import { abcBlocks } from '@/utils/abcParts';

describe('teclado → ABC', () => {
  it('la cabecera sale en el tono de la canción', () => {
    expect(newAbc('Sol')).toBe('X:1\nM:4/4\nL:1/8\nK:G\n');
    expect(newAbc('Lam')).toBe('X:1\nM:4/4\nL:1/8\nK:Am\n');
    expect(newAbc(undefined)).toBe('X:1\nM:4/4\nL:1/8\nK:C\n');
  });

  it('con la armadura y lo que arrastra el compás', () => {
    const G = newAbc('G');
    expect(noteAt(G, 66)).toBe('F');
    expect(noteAt(G, 65)).toBe('=F');
    expect(noteAt(`${G}=F2 `, 65)).toBe('F');
    expect(noteAt(`${G}=F2 |`, 66)).toBe('F');
    expect(noteAt(newAbc('F'), 70)).toBe('B');
    // Re menor: la sensible con sostenido, no Re♭.
    expect(noteAt(newAbc('Rem'), 61)).toBe('^C');
    expect(noteAt(newAbc('Rem'), 70)).toBe('B');
  });

  it('duraciones según L:', () => {
    const s = newAbc('C');
    expect(
      [1 / 16, 1 / 8, 1 / 4, 3 / 8, 1 / 2, 1].map((d) => durToken(d, s)),
    ).toEqual(['/', '', '2', '3', '4', '8']);
  });

  it('escribe, junta corcheas por pulso, compás y ⌫', () => {
    let x = newAbc('G');
    for (const [m, d] of [
      [67, 1 / 8],
      [69, 1 / 8],
      [71, 1 / 8],
      [72, 1 / 8],
      [74, 1 / 4],
    ] as const) {
      x = appendNote(x, m, d);
    }
    x = appendBar(x);
    x = appendBar(x);
    x = appendNote(x, null, 1 / 2);
    expect(x).toBe('X:1\nM:4/4\nL:1/8\nK:G\nGA Bc d2 | z4');
    x = undoLast(undoLast(x));
    expect(x).toBe('X:1\nM:4/4\nL:1/8\nK:G\nGA Bc d2');
    expect(undoLast(newAbc('C'))).toBe(newAbc('C'));
    expect(appendBar(newAbc('C'))).toBe(newAbc('C'));
    expect(hasMusic(newAbc('C'))).toBe(false);
    expect(hasMusic(x)).toBe(true);
    expect(finishAbc(x)).toBe('X:1\nM:4/4\nL:1/8\nK:G\nGA Bc d2 |]');
    expect(finishAbc(`${x} |`)).toBe('X:1\nM:4/4\nL:1/8\nK:G\nGA Bc d2 |]');
  });

  // «Ya es Navidad» (7/12/2026): sin barras, todo salía en un renglón.
  it('con compás, la barra se pone sola al completarlo', () => {
    let x = newAbc('F');
    for (let i = 0; i < 10; i++) x = appendNote(x, 72, 1 / 8);
    expect(x).toBe('X:1\nM:4/4\nL:1/8\nK:F\ncc cc cc cc | cc');
    // ⌫ quita la nota y, si la barra la puso el teclado, la barra con ella.
    x = undoLast(undoLast(x));
    expect(x).toBe('X:1\nM:4/4\nL:1/8\nK:F\ncc cc cc cc |');
    expect(undoLast(x)).toBe('X:1\nM:4/4\nL:1/8\nK:F\ncc cc cc c');
    // En 3/4, cada tres negras.
    let w = 'X:1\nM:3/4\nL:1/8\nK:C\n';
    for (let i = 0; i < 4; i++) w = appendNote(w, 60, 1 / 4);
    expect(w).toBe('X:1\nM:3/4\nL:1/8\nK:C\nC2 C2 C2 | C2');
    // Sin M: (partituras antiguas), como antes: sin barras solas.
    let v = 'X:1\nL:1/8\nK:C\n';
    for (let i = 0; i < 4; i++) v = appendNote(v, 60, 1 / 4);
    expect(v).toBe('X:1\nL:1/8\nK:C\nC2 C2 C2 C2');
  });

  it('lo grabado sustituye a la música y deja la cabecera', () => {
    expect(replaceMusic('X:1\nL:1/8\nK:G\nGA|', 'd2 B |]')).toBe(
      'X:1\nL:1/8\nK:G\nd2 B |]',
    );
  });
});

describe('placeAbcBlock', () => {
  const CHO = '{title: Hoy}\n{key: G}\n\n[G]Hoy es Navi[D]dad\n[C]canta\n';

  it('intro: antes de la letra, y se lee de vuelta', () => {
    const out = placeAbcBlock(
      CHO,
      'Trompeta · Intro',
      'X:1\nK:G\nd2 B |]',
      'intro',
    );
    expect(out.split('\n').slice(3, 8)).toEqual([
      '{start_of_abc: Trompeta · Intro}',
      'X:1',
      'K:G',
      'd2 B |]',
      '{end_of_abc}',
    ]);
    expect(out.split('\n')[8]).toBe('[G]Hoy es Navi[D]dad');
    expect(abcBlocks(out)).toEqual([
      { label: 'Trompeta · Intro', abc: 'X:1\nK:G\nd2 B |]', inst: 'viento' },
    ]);
  });

  it('una segunda intro va detrás de la primera', () => {
    let out = placeAbcBlock(CHO, 'Violín · Intro', 'X:1\nK:G\nG |]', 'intro');
    out = placeAbcBlock(out, 'Flauta · Intro', 'X:1\nK:G\nA |]', 'intro');
    expect(abcBlocks(out).map((b) => b.label)).toEqual([
      'Violín · Intro',
      'Flauta · Intro',
    ]);
  });

  it('final: al acabar, separado por un blanco', () => {
    const out = placeAbcBlock(
      CHO,
      'Violín · Final',
      'X:1\nK:G\nG8 |]',
      'outro',
    );
    const lines = out.split('\n');
    expect(lines[5]).toBe('');
    expect(lines[6]).toBe('{start_of_abc: Violín · Final}');
    expect(lines[lines.length - 1]).toBe('');
  });
});

describe('un solo en medio', () => {
  const CHO =
    '{title: Hoy}\n{start_of_abc: Violín · Intro}\nX:1\nK:G\nG |]\n{end_of_abc}\n[G]Hoy es Navi[D]dad\n{soc}\n[C]canta\n{eoc}';

  it('lyricLines: solo la letra, sin acordes ni partituras', () => {
    expect(lyricLines(CHO)).toEqual([
      { line: 6, text: 'Hoy es Navidad' },
      { line: 8, text: 'canta' },
    ]);
  });

  it('here: justo antes de la línea elegida', () => {
    const out = placeAbcBlock(
      CHO,
      'Trompeta · Solo',
      'X:1\nK:G\nd2 B |]',
      'here',
      8,
    ).split('\n');
    expect(out[8]).toBe('{start_of_abc: Trompeta · Solo}');
    expect(out[12]).toBe('{end_of_abc}');
    expect(out[13]).toBe('[C]canta');
  });
});

describe('en qué tono está escrita', () => {
  it('baja lo que suena con cejilla al tono de los acordes', () => {
    expect(
      transposeAbc('X:1\nL:1/8\nK:D\n"D"D2 F A d2 | "A7/C#"^c4 z4 |]', -2),
    ).toBe('X:1\nL:1/8\nK:C\n"C"C2 E G c2 | "G7/B"B4 z4 |]');
  });
  it('respeta las alteraciones del compás y la armadura nueva', () => {
    // En Mi (4♯): Re natural y otro Re en el mismo compás (natural también);
    // tras la barra, Re♯ por la armadura. En Do las negras van con ♯.
    expect(transposeAbc('X:1\nK:E\n=D D E | D |]', -4)).toBe(
      'X:1\nK:C\n^A, A, C | B, |]',
    );
    // Menor: La menor + 1 = Si♭ menor.
    expect(transposeAbc('X:1\nK:Am\nA ^G A2 |]', 1)).toBe(
      'X:1\nK:Bbm\nB =A B2 |]',
    );
    expect(transposeAbc('X:1\nK:G\nG2 |]', 0)).toBe('X:1\nK:G\nG2 |]');
  });
  it.each([
    ['Ddor', 2, 'D E F B', 'Edor', 'E F G c'],
    ['D dor', 2, 'F', 'E dor', 'G'],
    ['Gmix', -2, 'G F B', 'Fmix', 'F E A'],
    ['Dbmix', 2, 'D C', 'Ebmix', 'E D'],
    ['D minor', 2, 'D F', 'Em', 'E G'],
  ])('un modo sigue siendo el mismo: K:%s %i', (k, n, was, newK, now) => {
    expect(transposeAbc(`X:1\nK:${k}\n${was} |]`, n)).toBe(
      `X:1\nK:${newK}\n${now} |]`,
    );
  });

  it('solo se mueven las notas: ni el nombre de la voz ni los comentarios', () => {
    expect(
      transposeAbc(
        'X:1\nK:C\n[V:1 name=Flauta] C "100%"D | E % Repetir a coda\n[r: Canta] F |]',
        2,
      ),
    ).toBe(
      'X:1\nK:D\n[V:1 name=Flauta] D "100%"E | F % Repetir a coda\n[r: Canta] G |]',
    );
    // Un acorde de notas sí es música.
    expect(transposeAbc('X:1\nK:C\n[CEG]2 |]', 2)).toBe('X:1\nK:D\n[DFA]2 |]');
  });

  it('subir 6 y bajar 6 la deja como estaba', () => {
    const abc = 'X:1\nK:C\nC E G c |]';
    const up = transposeAbc(abc, 6);
    expect(up).toBe('X:1\nK:F#\nF A c f |]');
    expect(transposeAbc(up, -6)).toBe(abc);
  });

  it('sin K: las alteraciones van escritas (se lee como Do)', () => {
    expect(transposeAbc('X:1\nC E |]', 2)).toBe('X:1\nD ^F |]');
  });

  it('cuánto se baja y cómo se llama el tono', () => {
    expect(storeShift('sonando', 2)).toBe(-2);
    expect(storeShift('sonando', 7)).toBe(5);
    expect(storeShift('acordes', 3)).toBe(0);
    expect(storeShift('sonando', 0)).toBe(0);
    expect(keyLabel('C', 3)).toBe('Mi♭');
    expect(keyLabel('Lam', 1)).toBe('Si♭m');
    expect(keyLabel(undefined, 2)).toBe('');
  });
});
