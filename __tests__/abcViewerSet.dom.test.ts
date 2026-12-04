/**
 * @jest-environment jsdom
 *
 * La vista previa del editor de partituras (`AbcComposerSheet`) no se recarga
 * en cada tecla: llama a `window.__abcSet(abc)` y el visor se repinta por
 * dentro con la música nueva (y ▶ toca la nueva).
 */
import { abcViewerHtml } from '@/utils/abcParts';
import { ABCJS_JS } from '@/utils/songSheetAbcjs';

type W = typeof window & {
  __abcSet?: (abc: string) => void;
  __abcSrc?: string;
};

it('__abcSet repinta la partitura con lo nuevo', () => {
  const html = abcViewerHtml({
    abc: 'X:1\nL:1/8\nK:G\nx8 |]',
    tr: 0,
    colors: { bg: '#fff', text: '#000', chord: '#c00' },
    abcjs: ABCJS_JS,
  });
  document.body.innerHTML = /<body>([\s\S]*?)<script>/.exec(html)![1];
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(
    (m) => m[1],
  );
  for (const js of scripts) (0, eval)(js);
  const w = window as W;
  const notes = () => document.querySelectorAll('#s .abcjs-note').length;
  expect(notes()).toBe(0);
  w.__abcSet!('X:1\nL:1/8\nK:G\nGA B2 F2 |]');
  expect(w.__abcSrc).toContain('GA B2');
  expect(notes()).toBe(4);
  // Sin `X:` también vale.
  w.__abcSet!('L:1/8\nK:G\nG8 |]');
  expect(notes()).toBe(1);
});
