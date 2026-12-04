/**
 * @jest-environment jsdom
 */
import { buildPlaylistPdfHtml } from '@/utils/playlistPdfHtml';

const RIFF =
  '{title: Riff}\n[G]Hola\n{start_of_abc: Violín · Intro}\nX:1\nL:1/8\nK:G\n"G"GABc d2e2|\n{end_of_abc}\n[C]Adiós';

const pdf = (content: string, transpose = 0, notation: 'EN' | 'ES' = 'EN') =>
  buildPlaylistPdfHtml({
    playlistName: 'Ensayo',
    songs: [{ title: 'Riff', key: 'G', content, transpose }],
    notation,
    pageBreakPerSong: false,
    showChords: true,
    lyricsFontPt: 13,
  });

describe('PDF de la playlist con partituras ABC', () => {
  it('lleva la partitura, abcjs y su pintor solo si hace falta', () => {
    const html = pdf(RIFF);
    expect(html).toContain('class="abc"');
    expect(html).toContain('window.__SONG_ABC__');
    const plain = pdf('{title: X}\n[C]Hola');
    expect(plain).not.toContain('__SONG_ABC__');
    expect(plain).not.toContain('ABCJS');
  });

  it('la partitura sigue al transporte de la canción', () => {
    expect(pdf(RIFF, 2)).toMatch(/class="abc"[^>]*data-tr="2"/);
    expect(pdf(RIFF, 0)).not.toMatch(/data-tr=/);
  });

  it('al cargar, se pinta el pentagrama (antes de imprimir)', () => {
    const html = pdf(RIFF);
    document.open();
    document.write(html.replace(/<link[^>]*>/g, ''));
    document.close();
    const box = document.querySelector('.abc');
    expect(box?.querySelector('svg')).toBeTruthy();
    expect(box?.textContent).toContain('Violín · Intro');
  });

  it('en notación ES, los acordes de la partitura también', () => {
    document.open();
    document.write(pdf(RIFF, 0, 'ES').replace(/<link[^>]*>/g, ''));
    document.close();
    const chords = Array.from(
      document.querySelectorAll('.abc .abcjs-chord'),
    ).map((e) => e.textContent);
    expect(chords).toEqual(['SOL']);
  });
});
