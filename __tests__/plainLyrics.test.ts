import { plainLyrics } from '@/utils/plainLyrics';

describe('plainLyrics', () => {
  it('quita acordes, directivas y partituras; el estribillo en mayúsculas', () => {
    const cho = [
      '{title: Feliz Navidad}',
      '{start_of_abc: Trompeta · Intro}',
      'X:1',
      'K:G',
      'FE DB |]',
      '{end_of_abc}',
      '{soc}',
      '[G]Feliz Navi[C]dad',
      '{eoc}',
      '',
      'I wanna [D]wish you',
    ].join('\n');
    expect(plainLyrics(cho)).toBe('FELIZ NAVIDAD\n\nI wanna wish you');
  });
});
