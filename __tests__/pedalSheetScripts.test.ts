/**
 * Lo que el pedal le mete a la hoja (WebView), ejecutado contra una ventana
 * falsa: el reenvío de teclas (iPadOS le da el foco a la hoja tras la primera
 * flecha, iRig BlueTurn 19/12/2026), el borde de la canción y el aviso.
 */
import {
  EDGE_SLACK,
  PEDAL_KEY_FORWARD_SCRIPT,
  pedalHintScript,
  pedalPageScript,
} from '@/utils/pedalPage';
import { parseSheetPedalKey } from '@/utils/pedalHub';

type Listener = { type: string; fn: (e: FakeKey) => void; capture: boolean };
type FakeKey = {
  key: string;
  code: string;
  repeat?: boolean;
  metaKey?: boolean;
  ctrlKey?: boolean;
  altKey?: boolean;
  target?: unknown;
  preventDefault: jest.Mock;
  stopImmediatePropagation: jest.Mock;
};

function forwardSheet() {
  const listeners: Listener[] = [];
  const posted: unknown[] = [];
  const win: Record<string, unknown> = {
    addEventListener: (type: string, fn: Listener['fn'], capture: boolean) =>
      listeners.push({ type, fn, capture }),
    ReactNativeWebView: {
      postMessage: (m: string) => posted.push(JSON.parse(m)),
    },
  };
  new Function('window', PEDAL_KEY_FORWARD_SCRIPT)(win);
  const fire = (type: 'keydown' | 'keyup', ev: Partial<FakeKey>) => {
    const e: FakeKey = {
      key: '',
      code: '',
      preventDefault: jest.fn(),
      stopImmediatePropagation: jest.fn(),
      ...ev,
    };
    listeners.filter((l) => l.type === type).forEach((l) => l.fn(e));
    return e;
  };
  return { win, listeners, posted, fire };
}

describe('la hoja reenvía las teclas del pedal', () => {
  it('escucha en captura, antes que la hoja', () => {
    const { listeners } = forwardSheet();
    expect(listeners.map((l) => [l.type, l.capture])).toEqual([
      ['keydown', true],
      ['keyup', true],
    ]);
  });

  it('flechas, AvPág/RePág, espacio e Intro: a la app, y la hoja no las usa', () => {
    const { posted, fire } = forwardSheet();
    const down = fire('keydown', { key: 'ArrowDown', code: 'ArrowDown' });
    fire('keyup', { key: 'ArrowDown', code: 'ArrowDown' });
    fire('keydown', { key: ' ', code: 'Space', repeat: true });
    fire('keydown', { key: 'PageUp', code: 'PageUp' });
    expect(down.preventDefault).toHaveBeenCalled();
    expect(down.stopImmediatePropagation).toHaveBeenCalled();
    expect(posted.map(parseSheetPedalKey)).toEqual([
      { code: 'ArrowDown', phase: 'press', repeat: false },
      { code: 'ArrowDown', phase: 'release', repeat: false },
      { code: 'Space', phase: 'press', repeat: true },
      { code: 'PageUp', phase: 'press', repeat: false },
    ]);
  });

  it('otras teclas, con ⌘/Ctrl/Alt o escribiendo en un campo: siguen su camino', () => {
    const { posted, fire } = forwardSheet();
    const a = fire('keydown', { key: 'a', code: 'KeyA' });
    fire('keydown', { key: 'ArrowDown', code: 'ArrowDown', metaKey: true });
    fire('keydown', {
      key: 'ArrowDown',
      code: 'ArrowDown',
      target: { nodeType: 1, tagName: 'TEXTAREA' },
    });
    fire('keydown', {
      key: 'Enter',
      code: 'Enter',
      target: { nodeType: 1, tagName: 'SUMMARY', closest: () => ({}) },
    });
    expect(posted).toEqual([]);
    expect(a.preventDefault).not.toHaveBeenCalled();
  });

  it('una sola vez aunque se meta dos', () => {
    const { win, listeners } = forwardSheet();
    new Function('window', PEDAL_KEY_FORWARD_SCRIPT)(win);
    expect(listeners).toHaveLength(2);
  });

  it('sin el puente de la app (web) no toca nada', () => {
    const { win, fire, posted } = forwardSheet();
    delete win.ReactNativeWebView;
    const e = fire('keydown', { key: 'ArrowDown', code: 'ArrowDown' });
    expect(e.preventDefault).not.toHaveBeenCalled();
    expect(posted).toEqual([]);
  });

  it('parseSheetPedalKey descarta lo que no es una tecla', () => {
    expect(parseSheetPedalKey({ type: 'pageEdge', dir: 1 })).toBeNull();
    expect(parseSheetPedalKey({ type: 'pedal-key', phase: 'x' })).toBeNull();
    expect(parseSheetPedalKey(null)).toBeNull();
    expect(
      parseSheetPedalKey({ type: 'pedal-key', phase: 'press', code: ' ' }),
    ).toEqual({ code: 'Space', phase: 'press', repeat: false });
  });
});

describe('pasar página con scroll', () => {
  function sheet(scrollHeight: number, scrollY: number, innerHeight = 1000) {
    const posted: unknown[] = [];
    const win = {
      innerHeight,
      scrollY,
      scrollTo: jest.fn(),
      scrollBy: jest.fn(),
      ReactNativeWebView: {
        postMessage: (m: string) => posted.push(JSON.parse(m)),
      },
    };
    const doc = { scrollingElement: { scrollHeight } };
    const run = (dir: number) =>
      new Function('window', 'document', pedalPageScript(dir, 'pageEdge'))(
        win,
        doc,
      );
    return { win, posted, run };
  }

  it('con mucho por ver, desplaza y no avisa', () => {
    const { win, posted, run } = sheet(3000, 0);
    run(1);
    expect(win.scrollBy).toHaveBeenCalled();
    expect(posted).toEqual([]);
  });

  it('la canción cabe y sobra un poco: lleva al final Y avisa del borde', () => {
    // Feliz Navidad en el iPad: entera en pantalla, pero el documento es
    // un poco más alto (la cabecera).
    const { win, posted, run } = sheet(1000 + 1000 * EDGE_SLACK - 10, 0);
    run(1);
    expect(win.scrollTo).toHaveBeenCalledWith(
      expect.objectContaining({ top: 1000 * EDGE_SLACK - 10 }),
    );
    expect(win.scrollBy).not.toHaveBeenCalled();
    expect(posted).toEqual([{ type: 'pageEdge', dir: 1 }]);
  });

  it('ya en el final: solo avisa', () => {
    const { win, posted, run } = sheet(1000, 0);
    run(1);
    expect(win.scrollTo).not.toHaveBeenCalled();
    expect(posted).toEqual([{ type: 'pageEdge', dir: 1 }]);
  });

  it('arriba del todo, «anterior» avisa', () => {
    const { posted, run } = sheet(3000, 0);
    run(-1);
    expect(posted).toEqual([{ type: 'pageEdge', dir: -1 }]);
  });

  it('en páginas manda la maqueta; sin más páginas, el borde', () => {
    const { win, posted, run } = sheet(1000, 0);
    const page = jest.fn(() => true);
    Object.assign(win, { __SONG_LAYOUT__: { page } });
    run(1);
    expect(page).toHaveBeenCalledWith(1);
    expect(posted).toEqual([]);
    page.mockReturnValue(false);
    run(1);
    expect(posted).toEqual([{ type: 'pageEdge', dir: 1 }]);
  });
});

describe('aviso en la hoja', () => {
  it('pinta el texto, sin recibir toques, y lo esconde solo', () => {
    jest.useFakeTimers();
    try {
      const el = {
        id: '',
        style: { cssText: '', opacity: '' },
        textContent: '',
        setAttribute: jest.fn(),
      };
      const doc = {
        getElementById: () => null,
        createElement: () => el,
        documentElement: { appendChild: jest.fn() },
      };
      const win: Record<string, unknown> = {};
      new Function(
        'window',
        'document',
        'setTimeout',
        'clearTimeout',
        pedalHintScript('Pulsa otra vez', 1000),
      )(win, doc, setTimeout, clearTimeout);
      expect(doc.documentElement.appendChild).toHaveBeenCalledWith(el);
      expect(el.textContent).toBe('Pulsa otra vez');
      expect(el.style.cssText).toContain('pointer-events:none');
      expect(el.style.opacity).toBe('1');
      jest.advanceTimersByTime(1000);
      expect(el.style.opacity).toBe('0');
    } finally {
      jest.useRealTimers();
    }
  });
});
