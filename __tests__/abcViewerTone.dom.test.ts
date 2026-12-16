/**
 * @jest-environment jsdom
 *
 * La partitura en grande con `shift`: −½ / tono / +½ junto a ▶ Escuchar.
 * Cada toque la repinta por dentro (sin recargar), dice el cambio y lo manda
 * a la app (`{type:'abc-tr', shift}`) para guardarlo en el aparato; el del
 * medio la devuelve a su tono (usuario, 16/12/2026).
 */
import { abcViewerHtml, prepareAbcHtml } from '@/utils/abcParts';
import { ABCJS_JS } from '@/utils/songSheetAbcjs';

type W = typeof window & {
  __abcTr?: number;
  __abcShift?: number;
  ReactNativeWebView?: { postMessage: (m: string) => void };
};

it('−½ / +½ transportan la partitura y avisan a la app', () => {
  const html = abcViewerHtml({
    abc: 'X:1\nL:1/8\nK:G\nGA B2 F2 |]',
    tr: 5,
    shift: -1,
    colors: { bg: '#fff', text: '#000', chord: '#c00' },
    abcjs: ABCJS_JS,
  });
  document.body.innerHTML = /<body>([\s\S]*?)<script>/.exec(html)![1];
  const sent: unknown[] = [];
  const w = window as W;
  w.ReactNativeWebView = { postMessage: (m) => sent.push(JSON.parse(m)) };
  for (const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g))
    (0, eval)(m[1]);
  const tv = document.getElementById('tv')!;
  // Viene ya con −1 (guardado en el aparato): 5 − 1 = 4.
  expect(w.__abcTr).toBe(4);
  expect(tv.textContent).toBe('−1');
  expect(tv.getAttribute('aria-pressed')).toBe('true');

  document.getElementById('tup')!.click();
  expect(w.__abcShift).toBe(0);
  expect(w.__abcTr).toBe(5);
  expect(tv.textContent).toBe('±0');
  expect(document.querySelectorAll('#s .abcjs-note').length).toBe(4);

  document.getElementById('tup')!.click();
  document.getElementById('tup')!.click();
  expect(tv.textContent).toBe('+2');
  // 5 + 2 = 7 → −5.
  expect(w.__abcTr).toBe(-5);

  // El del medio: a su tono.
  tv.click();
  expect(w.__abcShift).toBe(0);
  document.getElementById('tdn')!.click();
  expect(sent).toEqual([
    { type: 'abc-tr', shift: 0 },
    { type: 'abc-tr', shift: 1 },
    { type: 'abc-tr', shift: 2 },
    { type: 'abc-tr', shift: 0 },
    { type: 'abc-tr', shift: -1 },
  ]);
});

it('en la hoja, la etiqueta de una transportada aquí lo dice', () => {
  const html = prepareAbcHtml(
    '<html><head></head><body><div class="abc" data-abc="x" data-label="Trompeta" data-tr="2"></div></body></html>',
    [],
    [],
    [-3],
  );
  const head = /<script>([\s\S]*?)<\/script>/.exec(html)![1];
  (0, eval)(head);
  document.body.innerHTML = /<body>([\s\S]*?)<\/body>/.exec(html)![1];
  const el = document.querySelector('.abc') as HTMLElement;
  expect(el.getAttribute('data-tr')).toBe('-1');
  const lbl = document.createElement('div');
  lbl.className = 'abc-lbl';
  lbl.textContent = 'Trompeta';
  el.appendChild(lbl);
  (
    window as unknown as { __abcDecorate: (e: Element, l: Element) => void }
  ).__abcDecorate(el, lbl);
  expect(lbl.querySelector('.abc-sh')?.textContent).toBe('Tono −3');
});
