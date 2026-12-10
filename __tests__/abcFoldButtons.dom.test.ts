/**
 * @jest-environment jsdom
 *
 * Los botones de las partituras (usuario, 10/12/2026): salen ya al pintar la
 * hoja (la hoja no crece después), «Desplegar»/«Plegar» lo cambian y avisan
 * para guardarlo, la lupa pide el vistazo sin tocar nada y, sobre todo,
 * abrir o cerrar una partitura NUNCA pide maquetar la hoja entera (`refit`:
 * en el iPad 6, más de un segundo y la letra cambiando de tamaño), solo lo
 * justo (`reflow`).
 */
import {
  ABC_DECORATE_JS,
  abcFoldScript,
  prepareAbcHtml,
} from '@/utils/abcParts';
import { ABC_DRAW_JS } from '@/utils/songSheetAbc';

const run = (js: string) => (0, eval)(js);
const posted: { type: string; [k: string]: unknown }[] = [];
const layout = { refit: jest.fn(), reflow: jest.fn(), mark: jest.fn() };
const tick = () => new Promise((r) => setTimeout(r, 0));
const marker = (label: string) =>
  `<div class="abc" data-abc="${encodeURIComponent('X:1\nK:G\nd|]')}" data-label="${label}" data-tr="2"></div>`;
const abcs = () => document.querySelectorAll<HTMLElement>('.abc');
const click = (el: Element) =>
  el.dispatchEvent(
    new MouseEvent('click', { bubbles: true, cancelable: true }),
  );

beforeAll(() => {
  (window as any).ReactNativeWebView = {
    postMessage: (m: string) => posted.push(JSON.parse(m)),
  };
  (window as any).__SONG_LAYOUT__ = layout;
  // Lo que hace la hoja preparada: la cabecera (los botones) y el body ya
  // plegado; luego, el pintor de la hoja al cargar.
  const html = prepareAbcHtml(
    `<html><head></head><body>${marker('Violín · Intro')}${marker('Trompeta · Intro')}</body></html>`,
    [1],
  );
  run(ABC_DECORATE_JS);
  document.body.innerHTML = html.slice(
    html.indexOf('<body>') + 6,
    html.indexOf('</body>'),
  );
  run(ABC_DRAW_JS);
});

it('los botones salen al pintar, antes de la capa, y la capa no recoloca nada', () => {
  expect(document.querySelectorAll('.abc .abc-tools')).toHaveLength(2);
  const tg = (i: number) => abcs()[i].querySelector('.abc-tg')!;
  expect(tg(0).getAttribute('aria-expanded')).toBe('true');
  expect(tg(1).getAttribute('aria-expanded')).toBe('false');
  expect(tg(1).getAttribute('aria-label')).toBe(
    'Desplegar la partitura de Trompeta · Intro',
  );
  layout.refit.mockClear();
  layout.reflow.mockClear();
  run(abcFoldScript([1]));
  expect(layout.refit).not.toHaveBeenCalled();
  expect(layout.reflow).not.toHaveBeenCalled();
});

it('«Desplegar» la abre, lo avisa para guardarlo y solo le hace sitio', async () => {
  layout.refit.mockClear();
  layout.reflow.mockClear();
  const trompeta = abcs()[1];
  click(trompeta.querySelector('.abc-tg')!);
  await tick();
  expect(trompeta.classList.contains('abc-folded')).toBe(false);
  expect(trompeta.querySelector('.abc-box pre')).toBeTruthy(); // ya pintada
  expect(posted.pop()).toEqual({ type: 'abc-fold', index: 1, folded: false });
  expect(layout.mark).toHaveBeenCalled();
  // La recién abierta, a la vista.
  expect(layout.reflow).toHaveBeenCalledWith(trompeta);
  expect(layout.refit).not.toHaveBeenCalled();
  expect(trompeta.querySelector('.abc-tg')!.getAttribute('aria-expanded')).toBe(
    'true',
  );
});

it('«Plegar» la cierra y la lupa pide el vistazo sin abrirla', async () => {
  layout.refit.mockClear();
  layout.reflow.mockClear();
  const violin = abcs()[0];
  click(violin.querySelector('.abc-tg')!);
  await tick();
  expect(violin.classList.contains('abc-folded')).toBe(true);
  expect(posted.pop()).toEqual({ type: 'abc-fold', index: 0, folded: true });
  expect(layout.reflow).toHaveBeenCalledWith(null);
  click(violin.querySelector('.abc-peek')!);
  await tick();
  expect(posted.pop()).toEqual({ type: 'abc-peek', index: 0, tr: 2 });
  expect(violin.classList.contains('abc-folded')).toBe(true);
  expect(layout.refit).not.toHaveBeenCalled();
});
