import { figureFor } from '@/components/song-editor/NoteGlyph';
import { ABC_PLAY_JS, abcViewerHtml } from '@/utils/abcParts';

describe('figuras del teclado de la partitura', () => {
  it('cada duración tiene su figura dibujada', () => {
    expect(figureFor(1)).toEqual({ figure: 1, dotted: false });
    expect(figureFor(1 / 2)).toEqual({ figure: 2, dotted: false });
    expect(figureFor(1 / 4)).toEqual({ figure: 4, dotted: false });
    expect(figureFor(3 / 8)).toEqual({ figure: 4, dotted: true });
    expect(figureFor(1 / 8)).toEqual({ figure: 8, dotted: false });
    expect(figureFor(1 / 16)).toEqual({ figure: 16, dotted: false });
  });
});

describe('sonido de la partitura', () => {
  // Usuario, 7/12/2026: solo sonaba con el móvil sin silenciar.
  it('pide la sesión de reproducción, no la de avisos', () => {
    expect(ABC_PLAY_JS).toContain("navigator.audioSession.type='playback'");
    expect(ABC_PLAY_JS).toContain('window.__abcBeep=');
  });

  it('el visor lleva el reproductor', () => {
    const html = abcViewerHtml({
      abc: 'K:G\nG |]',
      tr: 0,
      colors: { bg: '#000', text: '#fff', chord: '#f00' },
      abcjs: '',
    });
    expect(html).toContain('__abcPlayback');
  });
});
