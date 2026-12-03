import { displayListName, listVocab } from '@/utils/vocab';
import { describeMismatch } from '@/utils/qrScan';

describe('listVocab: playlist o repertorio según el modo', () => {
  it('en el modo normal, playlist (femenino)', () => {
    const v = listVocab('normal');
    expect(v.Many).toBe('Playlists');
    expect(v.newOne).toBe('Nueva playlist');
    expect(v.empty).toBe('Playlist vacía');
    expect(v.toTheOne).toBe('a la playlist');
  });

  it('en Navidad, repertorio (masculino)', () => {
    const v = listVocab('navidad');
    expect(v.Many).toBe('Repertorios');
    expect(v.newOne).toBe('Nuevo repertorio');
    expect(v.empty).toBe('Repertorio vacío');
    expect(v.toTheOne).toBe('al repertorio');
  });

  it('las dos tienen las mismas frases', () => {
    expect(Object.keys(listVocab('normal')).sort()).toEqual(
      Object.keys(listVocab('navidad')).sort(),
    );
  });

  it('ninguna frase del modo normal dice «repertorio»', () => {
    for (const phrase of Object.values(listVocab('normal'))) {
      expect(phrase).not.toMatch(/repertorio/i);
    }
    const off = { kind: 'offline', payload: '1~D5' } as const;
    expect(describeMismatch(off, 'choir')).not.toMatch(/repertorio/i);
  });
});

describe('displayListName', () => {
  it('la lista que crea la app se lee en la palabra del modo', () => {
    expect(displayListName('Mi repertorio', listVocab('normal'))).toBe(
      'Mi playlist',
    );
    expect(displayListName('Mi playlist', listVocab('navidad'))).toBe(
      'Mi repertorio',
    );
  });
  it('las que ha nombrado alguien, tal cual', () => {
    expect(displayListName('Misa del domingo', listVocab('normal'))).toBe(
      'Misa del domingo',
    );
  });
});
