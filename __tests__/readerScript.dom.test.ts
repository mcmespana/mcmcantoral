/**
 * @jest-environment jsdom
 */
/**
 * El lector de «Solo la letra» dentro de la hoja (`READER_JS`), corriendo en
 * un DOM: si dice bien que hay algo que desplazar, si se mueve a su
 * velocidad, y si calla cuando los menús están puestos.
 */
import { readerScript } from '@/utils/readerScript';

const posted: any[] = [];
let frames: ((t: number) => void)[] = [];
let y = 0;
let height = 2000;

const run = (js: string) => new Function(js)();
const types = () => posted.map((m) => m.type);
/** Avanza `n` fotogramas de 16 ms. */
let clock = 0;
const tick = (n: number) => {
  for (let i = 0; i < n; i++) {
    clock += 16;
    const now = frames;
    frames = [];
    now.forEach((f) => f(clock));
  }
};

beforeAll(() => {
  Object.assign(window, {
    ReactNativeWebView: {
      postMessage: (s: string) => posted.push(JSON.parse(s)),
    },
    requestAnimationFrame: (f: (t: number) => void) => frames.push(f),
    scrollBy: (_x: number, d: number) => {
      y += d;
    },
    innerHeight: 800,
  });
  Object.defineProperty(window, 'scrollY', { get: () => y });
  Object.defineProperty(document.documentElement, 'scrollHeight', {
    get: () => height,
  });
});
beforeEach(() => {
  run(readerScript(null));
  posted.length = 0;
  frames = [];
  y = 0;
  height = 2000;
  document.body.className = '';
});

it('con los menús puestos no avisa de nada', () => {
  window.dispatchEvent(new Event('touchstart'));
  window.dispatchEvent(new Event('resize'));
  expect(posted).toEqual([]);
});

it('dice si hay letra por debajo, y que en páginas no', () => {
  run(readerScript(0));
  expect(posted).toEqual([{ type: 'sheet-scroll', can: true }]);
  document.body.className = 'paged';
  window.dispatchEvent(new Event('resize'));
  expect(posted[1]).toEqual({ type: 'sheet-scroll', can: false });
  height = 810;
  document.body.className = '';
  window.dispatchEvent(new Event('resize'));
  // Lo que sobra es solo margen: sigue sin haber nada que desplazar.
  expect(posted).toHaveLength(2);
});

it('se desplaza a su velocidad y se para al tocar', () => {
  run(readerScript(45));
  tick(125); // 2 s
  expect(y).toBeGreaterThan(80);
  expect(y).toBeLessThan(95);
  window.dispatchEvent(new Event('touchstart'));
  expect(types()).toContain('user-paused');
  const at = y;
  tick(20);
  expect(y).toBe(at);
});

it('al llegar al final avisa y se para', () => {
  height = 830;
  run(readerScript(150));
  tick(60);
  expect(types()).toContain('scroll-end');
  expect(frames).toHaveLength(0);
});
