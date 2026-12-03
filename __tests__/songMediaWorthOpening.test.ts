import { songMediaWorthOpening, type SongMedia } from '@/types/songMedia';

const m = (x: Partial<SongMedia>) => x as SongMedia;

describe('songMediaWorthOpening: el botón de «Multimedia y ficha»', () => {
  it('no sale por un álbum, una fuente sin enlace o unas etiquetas', () => {
    expect(songMediaWorthOpening(null)).toBe(false);
    expect(
      songMediaWorthOpening(
        m({
          album: 'Cantoral Villancicos Solidarios',
          source: 'Canciones nuevas',
          tags: ['nuevas'],
        }),
      ),
    ).toBe(false);
  });

  it('sale con vídeo, audio, enlaces o algo que leer', () => {
    expect(songMediaWorthOpening(m({ videoEmbed: 'x' }))).toBe(true);
    expect(
      songMediaWorthOpening(m({ audioLinks: [{ url: 'a', label: 'b' }] })),
    ).toBe(true);
    expect(
      songMediaWorthOpening(m({ spotifyLinks: [{ url: 'a', label: 'b' }] })),
    ).toBe(true);
    expect(songMediaWorthOpening(m({ info: 'Se canta a dos voces' }))).toBe(
      true,
    );
    expect(songMediaWorthOpening(m({ rhythm: 'Vals' }))).toBe(true);
    expect(songMediaWorthOpening(m({ source: 'https://ejemplo.es' }))).toBe(
      true,
    );
    expect(songMediaWorthOpening(m({ source: 'www.ejemplo.es/canto' }))).toBe(
      true,
    );
  });

  it('un comentario en blanco no cuenta', () => {
    expect(songMediaWorthOpening(m({ info: '   ' }))).toBe(false);
  });
});
