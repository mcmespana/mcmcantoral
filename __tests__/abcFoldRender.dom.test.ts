/**
 * @jest-environment jsdom
 *
 * Plegar con la hoja de verdad: abcjs pone `display: inline-block` en línea
 * en el pentagrama (`responsive: 'resize'`), y una regla sin `!important` no
 * lo escondía (4/12: en el móvil no se plegaba ninguna).
 */
import { abcFoldScript } from '@/utils/abcParts';
import { ABC_DRAW_JS } from '@/utils/songSheetAbc';
import { ABCJS_JS } from '@/utils/songSheetAbcjs';

const run = (js: string) => (0, eval)(js);

it('la partitura plegada no se ve aunque abcjs le ponga estilo en línea', () => {
  new Function(ABCJS_JS)();
  const abc = encodeURIComponent('X:1\nL:1/8\nK:G\nGABc d2e2|');
  document.body.innerHTML =
    `<div class="abc" data-abc="${abc}" data-label="Violín"></div>` +
    `<div class="abc" data-abc="${abc}" data-label="Trompeta"></div>`;
  run(ABC_DRAW_JS);
  run(abcFoldScript([1]));
  const boxes = document.querySelectorAll<HTMLElement>('.abc > .abc-box');
  expect(boxes).toHaveLength(2);
  expect(boxes[1].querySelector('svg')).toBeTruthy();
  expect(boxes[1].style.display).not.toBe(''); // abcjs sí lo pone
  expect(boxes[1].parentElement!.classList.contains('abc-folded')).toBe(true);
  // jsdom no aplica `!important` por encima del estilo en línea (Chromium sí:
  // comprobado a mano el 4/12), así que se mira que la regla lo lleve.
  const css = document.getElementById('abc-fold-style')!.textContent!;
  expect(css).toMatch(/\.abc-folded>\.abc-box\{display:none!important\}/);
});
