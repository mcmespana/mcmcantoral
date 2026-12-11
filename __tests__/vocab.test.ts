import { displayListName, EVENT_VOCAB, listVocab } from '@/utils/vocab';
import { describeMismatch } from '@/utils/qrScan';

describe('listVocab: lo tuyo es «playlist» siempre (D-24)', () => {
  it('en el modo normal, playlist (femenino)', () => {
    const v = listVocab('normal');
    expect(v.Many).toBe('Playlists');
    expect(v.newOne).toBe('Nueva playlist');
    expect(v.empty).toBe('Playlist vacía');
    expect(v.toTheOne).toBe('a la playlist');
  });

  it('en Navidad, también playlist: «repertorio» es solo lo del evento', () => {
    expect(listVocab('navidad')).toEqual(listVocab('normal'));
    expect(EVENT_VOCAB.Many).toBe('Repertorios');
    expect(EVENT_VOCAB.toTheOne).toBe('al repertorio');
  });

  it('las dos tablas tienen las mismas frases', () => {
    expect(Object.keys(listVocab('normal')).sort()).toEqual(
      Object.keys(EVENT_VOCAB).sort(),
    );
  });

  it('ninguna frase de lo tuyo dice «repertorio»', () => {
    for (const phrase of Object.values(listVocab('navidad'))) {
      expect(phrase).not.toMatch(/repertorio/i);
    }
    const off = { kind: 'offline', payload: '1~D5' } as const;
    expect(describeMismatch(off, 'choir')).not.toMatch(/repertorio/i);
  });
});

describe('displayListName', () => {
  it('la lista que creaba la app («Mi repertorio») se lee «Mi playlist»', () => {
    expect(displayListName('Mi repertorio', listVocab('normal'))).toBe(
      'Mi playlist',
    );
    expect(displayListName('Mi repertorio', listVocab('navidad'))).toBe(
      'Mi playlist',
    );
  });
  it('las que ha nombrado alguien, tal cual', () => {
    expect(displayListName('Misa del domingo', listVocab('normal'))).toBe(
      'Misa del domingo',
    );
  });
});
