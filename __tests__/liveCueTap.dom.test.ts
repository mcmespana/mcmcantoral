/**
 * @jest-environment jsdom
 */
/**
 * «Estamos aquí» con doble toque (`liveCueTapScript`) y el parpadeo de la
 * sección marcada (`liveSectionScript`), en un DOM de verdad.
 */
import {
  DOUBLE_TAP_MS,
  cueForTap,
  liveCueTapScript,
  liveSectionScript,
} from '@/utils/liveSections';

const posted: unknown[] = [];

function run(js: string) {
  (0, eval)(js);
}

function tap(el: Element, x = 100, y = 100) {
  el.dispatchEvent(
    new MouseEvent('click', { bubbles: true, clientX: x, clientY: y }),
  );
}

beforeEach(() => {
  jest.useFakeTimers();
  posted.length = 0;
  document.body.className = '';
  document.body.innerHTML = `
    <section class="sec" data-i="0"><p>Estrofa</p></section>
    <section class="sec" data-i="1" data-n="2"><p>Estribillo</p></section>`;
  (window as any).ReactNativeWebView = {
    postMessage: (m: string) => posted.push(JSON.parse(m)),
  };
  (Element.prototype as any).scrollIntoView = jest.fn();
  delete (window as any).__liveNowIdx;
});
afterEach(() => jest.useRealTimers());

const sec = (i: number) =>
  document.querySelectorAll('section.sec')[i] as HTMLElement;

describe('liveCueTapScript', () => {
  it('doble toque en una sección → avisa con su índice; un toque, nada', () => {
    run(liveCueTapScript(true));
    tap(sec(1).firstElementChild!);
    expect(posted).toEqual([]);
    jest.advanceTimersByTime(DOUBLE_TAP_MS + 50);
    tap(sec(1).firstElementChild!);
    tap(sec(1).firstElementChild!);
    expect(posted).toEqual([{ type: 'live-section-dbltap', index: 1 }]);
  });

  it('doble toque en un arreglo suelto → la sección que anuncia', () => {
    document.body.innerHTML = `
      <section class="sec note cue" data-i="0"><div class="arrangement">| Solo: violín</div></section>
      <section class="sec verse cued" data-i="1"><p>Estrofa</p></section>`;
    run(liveCueTapScript(true));
    tap(sec(0).firstElementChild!);
    tap(sec(0).firstElementChild!);
    expect(posted).toEqual([{ type: 'live-section-dbltap', index: 1 }]);
  });

  it('apagado no hace nada (y se puede volver a encender)', () => {
    run(liveCueTapScript(false));
    tap(sec(0));
    tap(sec(0));
    expect(posted).toEqual([]);
    run(liveCueTapScript(true));
    tap(sec(0));
    tap(sec(0));
    expect(posted).toEqual([{ type: 'live-section-dbltap', index: 0 }]);
  });

  it('en páginas, tocar un apunte lo abre (no se lo come el doble toque)', () => {
    document.body.classList.add('paged');
    sec(0).insertAdjacentHTML('beforeend', '<span data-ap="a1">nota</span>');
    const apunteTap = jest.fn();
    document.addEventListener('click', apunteTap);
    run(liveCueTapScript(true));
    tap(document.querySelector('[data-ap]')!);
    expect(apunteTap).toHaveBeenCalledTimes(1);
    document.removeEventListener('click', apunteTap);
  });

  it('en páginas, en el tercio del medio: un toque pasa página tras esperar; el doble, no', () => {
    document.body.classList.add('paged');
    const page = jest.fn(() => true);
    (window as any).__SONG_LAYOUT__ = { page };
    const sheetClick = jest.fn();
    document.addEventListener('click', sheetClick);
    run(liveCueTapScript(true));
    const mid = window.innerWidth / 2;

    tap(sec(0), mid);
    expect(sheetClick).not.toHaveBeenCalled();
    jest.advanceTimersByTime(DOUBLE_TAP_MS + 10);
    expect(page).toHaveBeenCalledWith(1);

    page.mockClear();
    tap(sec(0), mid);
    tap(sec(0), mid + 5);
    jest.advanceTimersByTime(DOUBLE_TAP_MS + 10);
    expect(page).not.toHaveBeenCalled();
    expect(posted).toEqual([{ type: 'live-section-dbltap', index: 0 }]);
    document.removeEventListener('click', sheetClick);
  });

  it('en páginas, en los lados: cada toque pasa página al momento, aunque sean dos seguidos', () => {
    // Un iPad lento: se toca otra vez «porque no pasaba» y el doble toque
    // se comía las dos (19/12/2026).
    document.body.classList.add('paged');
    const page = jest.fn(() => true);
    (window as any).__SONG_LAYOUT__ = { page };
    const sheetClick = jest.fn();
    document.addEventListener('click', sheetClick);
    run(liveCueTapScript(true));
    const right = window.innerWidth - 20;

    tap(sec(0), right);
    tap(sec(0), right + 2);
    expect(sheetClick).toHaveBeenCalledTimes(2);
    tap(sec(0), 20);
    expect(sheetClick).toHaveBeenCalledTimes(3);
    jest.advanceTimersByTime(DOUBLE_TAP_MS + 10);
    expect(page).not.toHaveBeenCalled();
    expect(posted).toEqual([]);
    document.removeEventListener('click', sheetClick);
  });
});

describe('liveSectionScript', () => {
  it('marca la sección y parpadea solo cuando cambia', () => {
    run(liveSectionScript(2));
    expect(sec(1).classList.contains('live-now')).toBe(true);
    expect(sec(1).classList.contains('live-blink')).toBe(true);
    jest.advanceTimersByTime(1300);
    expect(sec(1).classList.contains('live-blink')).toBe(false);
    // Misma sección otra vez (recarga): no parpadea.
    run(liveSectionScript(2));
    expect(sec(1).classList.contains('live-blink')).toBe(false);
    run(liveSectionScript(-1));
    expect(sec(1).classList.contains('live-now')).toBe(false);
  });

  it('la marca de pasar página solo parpadea: sin anillo, y se va', () => {
    run(liveSectionScript(-1));
    run(liveSectionScript(2, true, false));
    expect(sec(1).classList.contains('live-blink')).toBe(true);
    expect(sec(1).classList.contains('live-now')).toBe(false);
    jest.advanceTimersByTime(1300);
    expect(sec(1).classList.contains('live-blink')).toBe(false);
    expect(sec(1).classList.contains('live-now')).toBe(false);
    // La consola marca luego la misma: ahora sí, parpadeo y anillo.
    run(liveSectionScript(2, true, true));
    expect(sec(1).classList.contains('live-blink')).toBe(true);
    expect(sec(1).classList.contains('live-now')).toBe(true);
    run(liveSectionScript(-1));
  });
});

describe('cueForTap', () => {
  const cues = [
    { index: 0, label: 'Estrofa 1' },
    { index: 1, label: 'Estribillo' },
  ];
  it('marca la sección con su nombre, «Aquí» si no tiene, y quita la que ya estaba', () => {
    expect(cueForTap(1, null, cues)).toEqual(cues[1]);
    expect(cueForTap(4, 0, cues)).toEqual({ index: 4, label: 'Aquí' });
    expect(cueForTap(1, 1, cues)).toBeNull();
  });
});
