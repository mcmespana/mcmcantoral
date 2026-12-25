/**
 * «Quitaba Superestrella y me seguía apareciendo» (22/12/2026): la copia de un
 * repertorio de evento, la playlist publicada y el directo de dos personas se
 * mezclan a tres bandas, sin que un lado deshaga lo del otro.
 */
import {
  editItems,
  eventCopyOf,
  freshCopy,
  isListOf,
  itemKeys,
  mergeItems,
  mergeKeys,
  ownPlaylistOf,
  updatedCopy,
  withSongs,
  withTitles,
  type Repertorio,
  type RepertorioItem,
} from '@/services/repertorios';

const song = (filename: string, extra: object = {}): RepertorioItem => ({
  category: 'navidad',
  filename,
  ...extra,
});
const pausa = (title: string): RepertorioItem => ({ type: 'break', title });
const files = (items: RepertorioItem[]) => itemKeys(items).join(' ');

describe('mergeKeys', () => {
  const m = (mine: string, theirs: string, base: string) =>
    mergeKeys(mine.split(' '), theirs.split(' '), base.split(' ')).join(' ');

  it.each([
    ['nadie cambia nada', 'a b c', 'a b c', 'a b c', 'a b c'],
    ['lo que quito yo no vuelve', 'a c', 'a b c', 'a b c', 'a c'],
    ['lo que quita el otro se va', 'a b c', 'a c', 'a b c', 'a c'],
    ['cada uno quita una', 'a b', 'b c', 'a b c', 'b'],
    ['yo quito y el otro añade', 'a c', 'a b x c', 'a b c', 'a x c'],
    ['cada uno añade una', 'a m b', 'a b s', 'a b', 'a m b s'],
    ['el otro ordena y yo quito', 'a b', 'c b a', 'a b c', 'b a'],
    ['los dos ordenan: el mío', 'c a b', 'b a c', 'a b c', 'c a b'],
    ['el otro añade al principio', 'a b c', 'x a b', 'a b', 'x a b c'],
  ])('%s', (_, mine, theirs, base, out) => {
    expect(m(mine, theirs, base)).toBe(out);
  });
});

it('de lo que está en los dos lados manda el que se diga', () => {
  const mine = [song('a', { transpose: 2 }), song('b')];
  const theirs = [song('a', { notes: 'sin intro' }), song('b')];
  const base = ['a', 'b'];
  expect(mergeItems(mine, theirs, base, 'mine')[0]).toBe(mine[0]);
  expect(mergeItems(mine, theirs, base, 'theirs')[0]).toBe(theirs[0]);
});

describe('la copia de un repertorio de evento', () => {
  const pack = (items: RepertorioItem[]): Repertorio => ({
    id: 'pack:manana',
    name: 'Mañana',
    updatedAt: 1,
    readOnly: true,
    source: { kind: 'pack', ref: 'manana' },
    items,
  });
  const noKey = () => undefined;
  const all = [
    song('noche.cho'),
    song('super.cho'),
    pausa('Descanso'),
    song('venid.cho'),
  ];

  it('lo que se quita no vuelve al abrirla otra vez', () => {
    const p = pack(all);
    const copy = { ...freshCopy(p, noKey), id: 'b1' };
    const edited = {
      ...copy,
      items: editItems(copy.items, { t: 'remove', filename: 'super.cho' }),
    };
    const again = updatedCopy(edited, p, noKey);
    expect(again).toBe(edited);
    expect(files(again.items)).toBe('noche.cho ~Descanso venid.cho');
  });

  it('y si el publicado cambia, entra lo nuevo sin deshacer lo tuyo', () => {
    const copy = { ...freshCopy(pack(all), noKey), id: 'b1' };
    const edited = {
      ...copy,
      items: editItems(copy.items, { t: 'remove', filename: 'super.cho' }),
    };
    const p2 = pack([...all, song('gloria.cho', { notes: 'final' })]);
    const next = updatedCopy(edited, p2, noKey);
    expect(files(next.items)).toBe('noche.cho ~Descanso venid.cho gloria.cho');
    expect(updatedCopy(next, p2, noKey)).toBe(next);
  });

  it('el tono que le pusiste se queda', () => {
    const p = pack(all);
    const copy = { ...freshCopy(p, noKey), id: 'b1' };
    const edited = {
      ...copy,
      items: copy.items.map((it) =>
        'filename' in it && it.filename === 'noche.cho'
          ? { ...it, transpose: 3 }
          : it,
      ),
    };
    const next = updatedCopy(edited, pack([...all, song('x.cho')]), noKey);
    expect(next.items[0]).toMatchObject({ transpose: 3 });
  });

  it('una copia de antes (sin base) entra una vez y queda sellada', () => {
    const p = pack(all);
    const old: Repertorio = {
      ...p,
      id: 'b1',
      readOnly: undefined,
      items: [song('noche.cho')],
    };
    const sealed = updatedCopy(old, p, noKey);
    expect(files(sealed.items)).toBe(files(all));
    expect(sealed.base).toEqual(itemKeys(all));
  });

  it('en el aparato que lo publicó se abre su playlist, no una copia', () => {
    const p = { ...pack(all), source: { kind: 'pack' as const, ref: 'pl-r1' } };
    const own: Repertorio = {
      id: 'r1',
      name: 'Mañana',
      updatedAt: 1,
      items: all,
      published: {
        choirId: 'c',
        eventId: 'e',
        eventTitle: 'E',
        year: 2026,
        rev: '',
        keys: [],
      },
    };
    const copy: Repertorio = { ...p, id: 'b1', readOnly: undefined };
    expect(ownPlaylistOf([copy, own], p)).toBe(own);
    expect(ownPlaylistOf([copy], p)).toBeUndefined();
    expect(eventCopyOf([own, copy], p)).toBe(copy);
  });
});

describe('editar por archivo', () => {
  const items = [song('a'), pausa('P'), song('raro'), song('b'), song('c')];

  it('quitar, mover y meter dejan en su sitio pausas y desconocidas', () => {
    expect(files(editItems(items, { t: 'remove', filename: 'b' }))).toBe(
      'a ~P raro c',
    );
    expect(
      files(editItems(items, { t: 'move', filename: 'c', after: 'a' })),
    ).toBe('a c ~P raro b');
    expect(
      files(editItems(items, { t: 'move', filename: 'c', after: null })),
    ).toBe('c a ~P raro b');
    const x = { category: 'n', filename: 'x' };
    expect(files(editItems(items, { t: 'insert', song: x, after: 'b' }))).toBe(
      'a ~P raro b x c',
    );
  });

  it('lo que no cambia nada devuelve la misma lista', () => {
    expect(editItems(items, { t: 'remove', filename: 'zz' })).toBe(items);
    expect(editItems(items, { t: 'move', filename: 'c', after: 'b' })).toBe(
      items,
    );
    const again = { category: 'n', filename: 'a' };
    expect(editItems(items, { t: 'insert', song: again, after: null })).toBe(
      items,
    );
  });

  it('withSongs: la que abre y cierra conserva la pausa de cada vez', () => {
    const a = { category: 'n', filename: 'a' };
    const b = { category: 'n', filename: 'b' };
    const pausa = (title: string) => ({ type: 'break' as const, title });
    const items = [pausa('Hola'), a, b, pausa('Adiós'), a];
    expect(withSongs(items, [a, b, a])).toEqual(items);
  });

  it('withSongs: las pausas siguen a la canción que tenían detrás', () => {
    const songs = ['b', 'raro', 'a'].map((f) => song(f)) as Parameters<
      typeof withSongs
    >[1];
    expect(files(withSongs(items, songs))).toBe('b ~P raro a');
    // Si esa ya no está, la pausa va con la siguiente que sigue.
    expect(files(withSongs(items, [songs[2], songs[0]]))).toBe('a ~P b');
  });

  it('isListOf: la del Atril es la guardada aunque falte alguna', () => {
    expect(isListOf(items, ['a', 'b', 'c'])).toBe(true);
    expect(isListOf(items, ['b', 'a', 'c'])).toBe(false);
    expect(isListOf(items, ['a', 'otra'])).toBe(false);
    expect(isListOf(items, [])).toBe(false);
  });
});

it('withTitles: pone el del cantoral donde falta o hay un archivo', () => {
  const items = [
    song('a.cho'),
    song('b.cho', { title: 'b.cho' }),
    song('c.cho', { title: 'La mía' }),
    song('d.cho'),
  ];
  const titleOf = (f: string) => ({ 'a.cho': 'A', 'b.cho': 'B' })[f];
  expect(
    withTitles(items, titleOf).map((i) => ('title' in i ? i.title : null)),
  ).toEqual(['A', 'B', 'La mía', null]);
  expect(withTitles([items[2]], titleOf)[0]).toBe(items[2]);
});
