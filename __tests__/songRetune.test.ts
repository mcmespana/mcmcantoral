/**
 * «Dejar este tono en el cantoral» (`utils/songRetune.ts`): solo cambian los
 * acordes y el `{key:}`, como los pinta la hoja; lo demás, al carácter. Y los
 * repertorios de este aparato siguen sonando igual (`retunedItems`).
 */
import { ChordLyricsPair, ChordProParser } from 'chordsheetjs';
import { retuneContent, shiftAfterRetune } from '@/utils/songRetune';
import {
  keepPlayedVoicing,
  materialize,
  rebasedToCatalog,
  withBaseKeys,
  retunedItems,
  type Repertorio,
  type RepertorioItem,
} from '@/services/repertorios';

const SONG = `{title: Salmo 150 - A ti te Alabo}
{artist: Hakuna}
{key: G}

{soc}
A ti te al[G]abo Señor en tu templo
A ti te al[D/F#]abo con [Em7]todo el [ C ]firmamento
{eoc}
{c: Intro: [G] [D]}
# [C] apunte de quien lo pasó
[*Rasgueo]Y a [Bb]ti [N.C.]sola
`;

/** Lo que pinta la hoja con ese transporte (`utils/songDocument.ts`). */
function sheetChords(content: string, n: number): string[] {
  const song = new ChordProParser().parse(content);
  const moved = n ? song.transpose(n) : song;
  const out: string[] = [];
  for (const line of moved.lines) {
    for (const it of line.items) {
      if (it instanceof ChordLyricsPair && it.chords)
        out.push(it.chords.trim());
    }
  }
  return out;
}

describe('dejar un tono en el cantoral', () => {
  it('cambia los acordes como la hoja y el {key:}; nada más', () => {
    const r = retuneContent(SONG, 2);
    if (!r.ok) throw new Error(r.reason);
    expect(r.key).toBe('A');
    // Guardado en el tono nuevo, se ve como se veía transportado.
    expect(sheetChords(r.content, 0)).toEqual(sheetChords(SONG, 2));
    expect(r.content).toContain('{key: A}');
    expect(r.content).toContain(
      'al[E/G#]abo con [F#m7]todo el [ D ]firmamento',
    );
    // Comentarios, anotaciones y lo que no es acorde, igual.
    expect(r.content).toContain('{c: Intro: [G] [D]}');
    expect(r.content).toContain('# [C] apunte de quien lo pasó');
    expect(r.content).toContain('[*Rasgueo]Y a [C]ti [N.C.]sola');
    // La letra, al carácter.
    const strip = (t: string) =>
      t.replace(/\[[^\]]*\]/g, '').replace(/\{key: \w+\}/, '');
    expect(strip(r.content)).toBe(strip(SONG));
    expect(r.chords).toBe(5); // [N.C.] no es un acorde que se mueva
  });

  it('bajando también, y con modulación (cada {key:} el suyo)', () => {
    const r = retuneContent('{key: F}\n[F]a [Bb]b\n{key: G}\n[G]c', -2);
    if (!r.ok) throw new Error(r.reason);
    expect(r.content).toBe('{key: Eb}\n[Eb]a [Ab]b\n{key: F}\n[F]c');
  });

  it('no toca lo que la hoja no transporta igual', () => {
    expect(
      retuneContent('{key: G}\n{start_of_abc}\nK:G\n{end_of_abc}', 2),
    ).toEqual({
      ok: false,
      reason: 'score',
    });
    expect(retuneContent('{sot}\ne|--3--\n{eot}\n[G]a', 2)).toEqual({
      ok: false,
      reason: 'score',
    });
    expect(retuneContent('{start_of_grid}\n| G . |\n{end_of_grid}', 2)).toEqual(
      {
        ok: false,
        reason: 'score',
      },
    );
  });

  it('sin transporte, o una octava, no hay nada que guardar', () => {
    expect(retuneContent(SONG, 0)).toEqual({ ok: false, reason: 'nothing' });
    expect(retuneContent(SONG, 12)).toEqual({ ok: false, reason: 'nothing' });
  });

  it('lo que ChordSheetJS no entiende, a mano (no se toca)', () => {
    expect(retuneContent('{key: Aadd9}\n[Aadd9]la', 2)).toEqual({
      ok: false,
      reason: 'mismatch',
    });
  });
});

describe('los repertorios siguen sonando igual', () => {
  const items: RepertorioItem[] = [
    { category: 'c', filename: 'x.cho', transpose: 2 },
    { category: 'c', filename: 'x.cho' },
    {
      category: 'c',
      filename: 'x.cho',
      transpose: 5,
      parts: { teclado: { transpose: 0, capo: 0 } },
    },
    { category: 'c', filename: 'otra.cho', transpose: 2 },
    { type: 'break', title: 'Ofertorio' },
  ];

  it('lo que iba en un tono concreto se corrige; lo del original sigue al nuevo', () => {
    const next = retunedItems(items, 'x.cho', 2);
    expect(next[0]).toEqual({ category: 'c', filename: 'x.cho' });
    expect(next[1]).toBe(items[1]);
    expect(next[2]).toMatchObject({
      transpose: 3,
      parts: { teclado: { transpose: -2, capo: 0 } },
    });
    expect(next[3]).toBe(items[3]);
    expect(next[4]).toBe(items[4]);
  });

  it('sin esa canción, la misma lista (no se reescribe el repertorio)', () => {
    expect(retunedItems(items, 'nada.cho', 2)).toBe(items);
  });

  it('el transporte se queda entre −5 y +6', () => {
    expect(shiftAfterRetune(2, 2)).toBe(0);
    expect(shiftAfterRetune(-5, 3)).toBe(4);
    expect(shiftAfterRetune(6, -1)).toBe(-5);
  });
});

// Lo de un bloque guarda sobre qué tono original se calculó (`baseKey`): si
// el cantoral lo cambia («Dejar este tono en el cantoral», en este aparato o
// en otro), se recoloca sobre el nuevo y suena igual (revisión, 10/12/2026:
// el iPad de quien dirige sonaba en otro tono y el directo lo llevaba a
// todos).
describe('volver a abrir un bloque tras cambiar el tono original', () => {
  const bloque = (key: string): Repertorio =>
    ({
      id: 'p',
      name: 'Navidad',
      items: [{ category: 'c', filename: 'x.cho', key }],
      updatedAt: 1,
    }) as unknown as Repertorio;
  const open = (key: string, original: string) =>
    materialize(bloque(key), () => original).items;

  it('el bloque guarda sobre qué tono original calculó el transporte', () => {
    expect(open('A', 'G')).toEqual([
      {
        category: 'c',
        filename: 'x.cho',
        key: 'A',
        transpose: 2,
        baseKey: 'G',
      },
    ]);
  });

  it('en LA con el original en SOL (+2): el original pasa a LA → 0', () => {
    const copy = open('A', 'G');
    expect(keepPlayedVoicing(copy, open('A', 'A'))[0]).toMatchObject({
      key: 'A',
      baseKey: 'A',
    });
    expect(keepPlayedVoicing(copy, open('A', 'A'))[0]).not.toHaveProperty(
      'transpose',
    );
  });

  it('lo subido a mano en el ensayo (a SI) sigue en SI', () => {
    const copy = open('A', 'G').map((it) => ({ ...it, transpose: 4 }));
    expect(keepPlayedVoicing(copy, open('A', 'A'))[0]).toMatchObject({
      transpose: 2,
      baseKey: 'A',
    });
  });

  it('en el tono del día que era el original (SOL), sigue en SOL', () => {
    const copy = open('G', 'G');
    expect(keepPlayedVoicing(copy, open('G', 'A'))[0]).toMatchObject({
      transpose: -2,
      baseKey: 'A',
    });
  });

  it('una copia de antes (sin tono original) se queda como estaba', () => {
    const copy = [{ category: 'c', filename: 'x.cho', key: 'A', transpose: 2 }];
    expect(keepPlayedVoicing(copy, open('A', 'A'))[0]).toMatchObject({
      transpose: 2,
      baseKey: 'A',
    });
  });

  it('retunedItems no toca lo de un bloque: lo recoloca el catálogo, una vez', () => {
    const copy = open('A', 'G').map((it) => ({ ...it, transpose: 4 }));
    // En el aparato que lo cambia, da igual qué llegue antes.
    expect(retunedItems(copy, 'x.cho', 2)).toBe(copy);
    const after = rebasedToCatalog(copy, () => 'A');
    expect(after[0]).toMatchObject({ transpose: 2, baseKey: 'A' });
    expect(retunedItems(after, 'x.cho', 2)).toBe(after);
    // Y volver a abrir el bloque después no lo mueve otra vez.
    expect(keepPlayedVoicing(after, open('A', 'A'))[0]).toMatchObject({
      transpose: 2,
      baseKey: 'A',
    });
  });
});

describe('las copias de los bloques se recolocan al cambiar el catálogo', () => {
  const copy: RepertorioItem[] = [
    { category: 'c', filename: 'x.cho', key: 'A', transpose: 2, baseKey: 'G' },
    { category: 'c', filename: 'x.cho', key: 'G', baseKey: 'G', capo: 2 },
    {
      category: 'c',
      filename: 'x.cho',
      key: 'B',
      transpose: 4,
      baseKey: 'G',
      parts: { teclado: { transpose: 1, capo: 0 } },
    },
    { category: 'c', filename: 'x.cho', transpose: 2 },
    { type: 'break', title: 'Ofertorio' },
  ];

  it('suena igual sobre el original nuevo (SOL → LA)', () => {
    const next = rebasedToCatalog(copy, () => 'A');
    expect(next[0]).toEqual({
      category: 'c',
      filename: 'x.cho',
      key: 'A',
      baseKey: 'A',
    });
    expect(next[1]).toEqual({
      category: 'c',
      filename: 'x.cho',
      key: 'G',
      baseKey: 'A',
      transpose: -2,
      capo: 2,
    });
    expect(next[2]).toMatchObject({
      transpose: 2,
      baseKey: 'A',
      parts: { teclado: { transpose: -1, capo: 0 } },
    });
    // Lo que no viene de un bloque sigue al original (`retunedItems`).
    expect(next[3]).toBe(copy[3]);
    expect(next[4]).toBe(copy[4]);
  });

  it('ida y vuelta deja lo mismo', () => {
    const back = rebasedToCatalog(
      rebasedToCatalog(copy, () => 'A'),
      () => 'G',
    );
    expect(back).toEqual(copy);
  });

  it('sin cambios o sin tono en el catálogo, la misma lista', () => {
    expect(rebasedToCatalog(copy, () => 'G')).toBe(copy);
    expect(rebasedToCatalog(copy, () => undefined)).toBe(copy);
    expect(rebasedToCatalog(copy, () => 'no es un tono')).toBe(copy);
  });
});

describe('las copias de bloques de antes se sellan con el original de ahora', () => {
  const always = () => true;
  const old: RepertorioItem[] = [
    // En LA con el original en SOL (+2), como salió del bloque.
    { category: 'c', filename: 'x.cho', key: 'A', transpose: 2 },
    // Tocada en el ensayo (a SOL, sin transporte): también.
    { category: 'c', filename: 'x.cho', key: 'B' },
    // Sin tono del día (una lista hecha a mano): no es de un bloque.
    { category: 'c', filename: 'x.cho', transpose: 2 },
    { type: 'break', title: 'Ofertorio' },
  ];

  it('se sella lo de un bloque, tocado o no', () => {
    const next = withBaseKeys(old, () => 'G', always);
    expect(next[0]).toEqual({ ...old[0], baseKey: 'G' });
    expect(next[1]).toEqual({ ...old[1], baseKey: 'G' });
    expect(next[2]).toBe(old[2]);
    expect(next[3]).toBe(old[3]);
  });

  it('y desde ahí suena igual cuando el cantoral cambia el original', () => {
    const moved = rebasedToCatalog(
      withBaseKeys(old, () => 'G', always),
      () => 'A',
    );
    // La del bloque, en LA: ya sin transporte.
    expect(moved[0]).toEqual({
      category: 'c',
      filename: 'x.cho',
      key: 'A',
      baseKey: 'A',
    });
    // La tocada, en SOL: dos semitonos por debajo del original nuevo.
    expect(moved[1]).toEqual({
      category: 'c',
      filename: 'x.cho',
      key: 'B',
      transpose: -2,
      baseKey: 'A',
    });
    expect(moved[2]).toBe(old[2]);
  });

  it('con el original recién cambiado, se espera (aún puede corregirlo `retunedItems`)', () => {
    expect(
      withBaseKeys(
        old,
        () => 'G',
        () => false,
      ),
    ).toBe(old);
  });

  it('sin tono reconocible, o ya sellada, la misma lista', () => {
    expect(withBaseKeys(old, () => undefined, always)).toBe(old);
    expect(withBaseKeys(old, () => 'H', always)).toBe(old);
    const sealed = withBaseKeys(old, () => 'G', always);
    expect(withBaseKeys(sealed, () => 'G', always)).toBe(sealed);
  });
});

describe('retuneContent con acordes de paso', () => {
  it('los transporta como a los demás, con sus paréntesis', () => {
    const out = retuneContent('{key: C}\n[C]Hola [(Em)]que [(D/F#)]tal', 2);
    expect(out).toMatchObject({
      ok: true,
      content: '{key: D}\n[D]Hola [(F#m)]que [(E/G#)]tal',
    });
  });
});
