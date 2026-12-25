/**
 * @jest-environment jsdom
 */
import {
  ABC_CHORDS_JS,
  abcChordsScript,
  abcViewerHtml,
} from '@/utils/abcParts';
import { convertChord } from '@/utils/chordNotation';
import { ABCJS_JS } from '@/utils/songSheetAbcjs';

const run = (js: string) => (0, eval)(js);
const chords = (root: ParentNode = document) =>
  Array.from(root.querySelectorAll('.abcjs-chord')).map((e) => e.textContent);

beforeAll(() => {
  new Function(ABCJS_JS)();
});
beforeEach(() => {
  delete (window as any).__abcChords;
  delete (window as any).__abcChordsObs;
});

function paint(abc: string) {
  document.body.innerHTML =
    '<div class="abc" data-abc="x"><div class="abc-box"></div></div>';
  const box = document.querySelector('.abc-box') as HTMLElement;
  (window as any).ABCJS.renderAbc(box, `X:1\nL:1/8\nK:G\n${abc}`, {
    add_classes: true,
  });
  return box;
}

describe('acordes de las partituras en notación ES', () => {
  it('como en la letra: raíz, bajo y menores en minúscula', () => {
    run(ABC_CHORDS_JS);
    const box = paint('"Am"GA "F#7/C#"Bc "Gmaj7"d2 "Bbm"e2|');
    (window as any).__abcChords(document, 'ES');
    expect(chords(box)).toEqual(['lam', 'FA#7/DO#', 'SOLmaj7', 'sibm']);
    // Lo mismo que hace la app con los acordes de la letra.
    expect(chords(box)[0]).toBe(convertChord('Am', 'ES'));
    expect(chords(box)[2]).toBe(convertChord('Gmaj7', 'ES'));
    expect(chords(box)[3]).toBe(convertChord('Bbm', 'ES'));
  });

  it('vuelve a EN y no convierte dos veces', () => {
    run(ABC_CHORDS_JS);
    const box = paint('"D"GA "Em"Bc|');
    (window as any).__abcChords(document, 'ES');
    (window as any).__abcChords(document, 'ES');
    expect(chords(box)).toEqual(['RE', 'mim']);
    (window as any).__abcChords(document, 'EN');
    expect(chords(box)).toEqual(['D', 'Em']);
  });

  it('en la hoja, también lo que se vuelve a pintar', async () => {
    paint('"C"GA|');
    run(abcChordsScript('ES'));
    expect(chords()).toEqual(['DO']);
    // La hoja repinta (transportar): el pentagrama nuevo sale en inglés.
    const box = document.querySelector('.abc-box') as HTMLElement;
    box.innerHTML = '';
    (window as any).ABCJS.renderAbc(box, 'X:1\nK:G\n"G"GA|', {
      add_classes: true,
    });
    // Lo traduce un observador: se espera a que pase, no unos ms a ciegas (en
    // una máquina cargada 5 ms no bastan).
    for (let i = 0; i < 100 && chords()[0] === 'G'; i++)
      await new Promise((r) => setTimeout(r, 5));
    expect(chords()).toEqual(['SOL']);
  });

  it('sin partituras en la hoja, no hace nada', () => {
    document.body.innerHTML = '<p>Letra</p>';
    run(abcChordsScript('ES'));
    expect((window as any).__abcChords).toBeUndefined();
  });

  it('el visor en grande lleva la notación', () => {
    const html = abcViewerHtml({
      abc: 'K:C\n"C"AB|',
      tr: 0,
      notation: 'ES',
      colors: { bg: '#fff', text: '#000', chord: '#c00' },
      abcjs: '',
    });
    expect(html).toContain(`window.__abcChords(el,"ES")`);
  });
});
