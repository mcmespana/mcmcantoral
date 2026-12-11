/**
 * @jest-environment jsdom
 */
import { abcFoldScript } from '@/utils/abcParts';
import { liveCueTapScript } from '@/utils/liveSections';

const posted: unknown[] = [];
const run = (js: string) => (0, eval)(js);

function abcEl(label: string) {
  return `<div class="abc" data-abc="x" data-tr="3" data-label="${label}"><div class="abc-lbl">${label}</div><div class="abc-box"><svg></svg></div></div>`;
}

beforeEach(() => {
  posted.length = 0;
  document.body.className = '';
  document.body.innerHTML = abcEl('Violín') + abcEl('Trompeta');
  (window as any).ReactNativeWebView = {
    postMessage: (m: string) => posted.push(JSON.parse(m)),
  };
  delete (window as any).__abcUser;
});

const abcs = () => document.querySelectorAll('.abc');
const click = (el: Element) =>
  el.dispatchEvent(new MouseEvent('click', { bubbles: true }));

describe('abcFoldScript', () => {
  it('pliega las que tocan, se abren con un toque y lo recuerda al repintar', () => {
    run(abcFoldScript([1]));
    expect(abcs()[0].classList.contains('abc-folded')).toBe(false);
    expect(abcs()[1].classList.contains('abc-folded')).toBe(true);
    click(abcs()[1].querySelector('.abc-lbl')!);
    expect(abcs()[1].classList.contains('abc-folded')).toBe(false);
    // Repintar (transportar): lo abierto a mano sigue abierto.
    run(abcFoldScript([1]));
    expect(abcs()[1].classList.contains('abc-folded')).toBe(false);
  });

  it('lo elegido a mano va con su partitura aunque se meta otra delante', () => {
    run(abcFoldScript([1]));
    click(abcs()[1].querySelector('.abc-lbl')!); // abre la de trompeta
    // Alguien añade una partitura de flauta delante (plegada por defecto).
    document.body.innerHTML =
      abcEl('Flauta') + abcEl('Violín') + abcEl('Trompeta');
    run(abcFoldScript([0, 2]));
    expect(abcs()[0].classList.contains('abc-folded')).toBe(true);
    expect(abcs()[2].classList.contains('abc-folded')).toBe(false);
  });

  it('tocar el pentagrama pide verlo en grande, sin pasar página', () => {
    document.body.classList.add('paged');
    const page = jest.fn();
    document.addEventListener('click', page);
    run(liveCueTapScript(true));
    run(abcFoldScript([]));
    click(abcs()[0].querySelector('.abc-box svg')!);
    expect(posted).toEqual([{ type: 'abc-open', index: 0, tr: 3 }]);
    expect(page).not.toHaveBeenCalled();
    document.removeEventListener('click', page);
  });
});
