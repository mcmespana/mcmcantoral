/**
 * @jest-environment jsdom
 */
import { ABC_PLAY_JS, abcViewerHtml } from '@/utils/abcParts';

const run = (js: string) => (0, eval)(js);

interface Osc {
  freq: number;
  on: number;
  off: number;
  stopped: boolean;
}
let oscs: Osc[] = [];

class FakeCtx {
  currentTime = 0;
  destination = {};
  resume() {}
  createOscillator() {
    const o: Osc & Record<string, unknown> = {
      freq: 0,
      on: -1,
      off: -1,
      stopped: false,
      type: '',
      frequency: {
        set value(v: number) {
          o.freq = v;
        },
      },
      connect() {},
      start(t: number) {
        o.on = t;
      },
      stop(t?: number) {
        if (t === undefined) o.stopped = true;
        else o.off = t;
      },
    };
    oscs.push(o);
    return o;
  }
  createGain() {
    const p = { setValueAtTime() {}, linearRampToValueAtTime() {} };
    return { gain: p, connect() {} };
  }
}

const tune = (qpm = 120) => ({
  setUpAudio: jest.fn(() => ({
    tempo: qpm,
    tracks: [
      [
        { cmd: 'program' },
        { cmd: 'note', pitch: 69, volume: 100, start: 0, duration: 0.25 },
        { cmd: 'note', pitch: 71, volume: 100, start: 0.25, duration: 0.25 },
      ],
    ],
  })),
});

beforeEach(() => {
  jest.useFakeTimers();
  oscs = [];
  document.body.innerHTML =
    '<div id="bar"><button id="play">▶ Escuchar</button><button id="slow">Despacio</button></div>';
  (window as any).AudioContext = FakeCtx;
  (window as any).__abcTr = 0;
  (window as any).__abcSrc = 'X:1\nQ:1/4=120\nK:C\nAB|';
  (window as any).__abcTune = tune();
});
afterEach(() => jest.useRealTimers());

const play = () => document.getElementById('play')!;
const click = (el: Element) =>
  el.dispatchEvent(new MouseEvent('click', { bubbles: true }));

describe('▶ Escuchar (ABC_PLAY_JS)', () => {
  it('toca cada nota a su altura y su tiempo, y se para sola', () => {
    run(ABC_PLAY_JS);
    click(play());
    expect(oscs).toHaveLength(2);
    expect(oscs[0].freq).toBeCloseTo(440);
    expect(oscs[1].freq).toBeCloseTo(493.88, 1);
    // Negra a 120 = 0,5 s; la segunda empieza medio segundo después.
    expect(oscs[1].on - oscs[0].on).toBeCloseTo(0.5);
    expect(play().textContent).toContain('Parar');
    jest.advanceTimersByTime(2000);
    expect(play().textContent).toContain('Escuchar');
  });

  it('suena en el tono transportado', () => {
    (window as any).__abcTr = 3;
    run(ABC_PLAY_JS);
    click(play());
    expect(oscs[0].freq).toBeCloseTo(440 * Math.pow(2, 3 / 12));
  });

  it('un segundo toque para; «Despacio» alarga los tiempos', () => {
    run(ABC_PLAY_JS);
    click(play());
    click(play());
    expect(oscs.every((o) => o.stopped)).toBe(true);
    oscs = [];
    click(document.getElementById('slow')!);
    click(play());
    expect(oscs[1].on - oscs[0].on).toBeCloseTo(0.8);
  });

  it('sin Q: en el ABC, va a 120 (más viva por defecto)', () => {
    (window as any).__abcSrc = 'X:1\nK:C\nAB|';
    const t = tune(120);
    (window as any).__abcTune = t;
    run(ABC_PLAY_JS);
    click(play());
    expect(t.setUpAudio).toHaveBeenCalledWith({ qpm: 120 });
  });
});

describe('abcViewerHtml', () => {
  it('lleva el botón de escuchar y el reproductor, sin red', () => {
    const html = abcViewerHtml({
      abc: 'K:C\nAB|',
      tr: 2,
      colors: { bg: '#fff', text: '#000', chord: '#c00' },
      abcjs: '/*abcjs*/',
    });
    expect(html).toContain('id="play"');
    expect(html).toContain('window.__abcTr=2');
    expect(html).toContain(ABC_PLAY_JS);
    expect(html).not.toMatch(/https?:\/\//);
  });
});
