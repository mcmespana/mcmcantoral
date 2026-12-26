import { lyricSnippet, matchesLyrics } from '@/utils/lyricSearch';

const CHO = [
  '{title: Título secreto}',
  '{artist: Autora}',
  '{comment: Intro lenta}',
  '{start_of_abc: Flauta}',
  'X:1',
  'w: pentagrama',
  '{end_of_abc}',
  'Al es[G]tar en la presencia de tu di[Bm]vinidad',
  'y al contem[C]plar, la hermo[Am]sura.',
  '{soc}',
  'Se[G]ñor, AAAALELUUUYA',
  '{eoc}',
  '1. Y visita las almas de tus fieles, llena de tu gracia el corazón',
].join('\n');

describe('buscar en la letra', () => {
  it('sin acordes, tildes, comas ni mayúsculas', () => {
    expect(matchesLyrics(CHO, 'tu divinidad')).toBe(true);
    expect(matchesLyrics(CHO, 'contemplar la hermosura')).toBe(true);
    expect(matchesLyrics(CHO, 'Senor')).toBe(true);
    expect(matchesLyrics(CHO, 'CORAZÓN')).toBe(true);
  });

  it('un trozo que salta de línea', () => {
    expect(matchesLyrics(CHO, 'tu divinidad y al contemplar')).toBe(true);
  });

  it('las vocales alargadas no estorban', () => {
    expect(matchesLyrics(CHO, 'aleluya')).toBe(true);
  });

  it('palabras salteadas, si son de la misma línea', () => {
    expect(matchesLyrics(CHO, 'visita gracia')).toBe(true);
    expect(matchesLyrics(CHO, 'divinidad gracia')).toBe(false);
  });

  it('por principio de palabra, y también a medio escribir', () => {
    expect(matchesLyrics(CHO, 'prese')).toBe(true);
    expect(matchesLyrics(CHO, 'sencia')).toBe(false);
  });

  it('título, autor, notas y partituras no son letra', () => {
    for (const q of ['secreto', 'autora', 'intro', 'pentagrama', 'flauta'])
      expect(matchesLyrics(CHO, q)).toBe(false);
  });

  it('con menos de tres letras o sin letra, nada', () => {
    expect(matchesLyrics(CHO, 'tu')).toBe(false);
    expect(matchesLyrics(CHO, ' ,. ')).toBe(false);
    expect(matchesLyrics(undefined, 'presencia')).toBe(false);
  });

  it('enseña la línea, cortada por delante si lo buscado cae lejos', () => {
    expect(lyricSnippet(CHO, 'presencia de')).toBe(
      'Al estar en la presencia de tu divinidad',
    );
    expect(lyricSnippet(CHO, 'al estar')).toBe(
      'Al estar en la presencia de tu divinidad',
    );
    expect(lyricSnippet(CHO, 'gracia')).toBe('…llena de tu gracia el corazón');
    expect(lyricSnippet(CHO, 'nada de esto')).toBeUndefined();
  });
});
