/**
 * Modo mando y la fila del directo bajo la letra (09/12/2026):
 *  - el mando se reparte en dos columnas desde 640 de ancho, si no una cosa
 *    cada vez (`utils/liveMando.ts`);
 *  - la información del directo se pliega sola al minuto en una píldora y
 *    se abre tocándola (`useLiveRowFold`), aunque se cambie de canción;
 *  - quien dirige ya no tiene 📣 en la letra, y la cinta de avisos solo sale
 *    con «Cinta de avisos en la letra» encendida.
 */
import React from 'react';
import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
} from '@testing-library/react-native';
import { HeroUINativeProvider } from 'heroui-native';
import { followersLine, mandoLayout } from '@/utils/liveMando';
import {
  FOLD_AFTER_MS,
  foldRemaining,
  resetLiveRowFoldForTests,
  useLiveRowFold,
} from '@/hooks/useLiveRowFold';
import LiveLayer from '@/components/live/LiveLayer';
import { DEFAULT_LIVE_PREFS, FREE_LABEL_USES } from '@/contexts/LiveContext';
import { EMPTY_VIEW } from '@/services/live/protocol';

let mockLive: Record<string, unknown> = {};
jest.mock('@/contexts/LiveContext', () => {
  const actual = jest.requireActual('@/contexts/LiveContext');
  return { ...actual, useLive: () => mockLive };
});
jest.mock('@/contexts/ChoirSessionContext', () => ({
  useChoirSession: () => ({
    session: null,
    overrideTranspose: null,
    setOverrideTranspose: jest.fn(),
  }),
}));
jest.mock('@/hooks/useCantoralConfig', () => ({
  useCantoralConfig: () => ({
    livePresets: [{ id: 'p1', kind: 'aviso', text: 'Más alto' }],
    reactions: ['👍'],
  }),
}));
jest.mock('@/components/live/LiveAvisosSheet', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('@/hooks/useLiveBrightness', () => ({
  useLiveBrightness: () => {},
}));

function master(over: Record<string, unknown> = {}) {
  mockLive = {
    role: 'master',
    view: EMPTY_VIEW,
    prefs: { ...DEFAULT_LIVE_PREFS },
    presence: {},
    masterCount: 1,
    via: ['cloud'],
    free: false,
    localError: null,
    sendAviso: jest.fn(),
    reportLocalError: jest.fn(),
    ...over,
  };
}

const showLayer = () =>
  render(
    <HeroUINativeProvider>
      <LiveLayer onPrev={() => {}} onNext={() => {}} hasPrev hasNext />
    </HeroUINativeProvider>,
  );

beforeEach(() => {
  resetLiveRowFoldForTests();
  master();
});

describe('mandoLayout', () => {
  it('móvil en vertical: una cosa cada vez', () => {
    expect(mandoLayout(390)).toEqual({ columns: false });
  });
  it('iPad (vertical u horizontal) y móvil en horizontal: dos columnas', () => {
    expect(mandoLayout(744)).toEqual({ columns: true, listWidth: 312 });
    expect(mandoLayout(844).columns).toBe(true);
    expect(mandoLayout(1366)).toEqual({ columns: true, listWidth: 440 });
  });
  it('la Lista nunca baja de 300', () => {
    expect(mandoLayout(640)).toEqual({ columns: true, listWidth: 300 });
  });
});

describe('followersLine', () => {
  it('cuenta en castellano', () => {
    expect(followersLine(0)).toBe('Nadie te sigue aún');
    expect(followersLine(1)).toBe('1 te sigue');
    expect(followersLine(12)).toBe('12 te siguen');
  });
});

describe('useLiveRowFold', () => {
  afterEach(() => jest.useRealTimers());

  it('foldRemaining nunca es negativo', () => {
    expect(foldRemaining(1000, 1000)).toBe(FOLD_AFTER_MS);
    expect(foldRemaining(1000, 1000 + FOLD_AFTER_MS + 5)).toBe(0);
  });

  it('empieza plegada; un toque la abre un minuto y se vuelve a plegar', async () => {
    jest.useFakeTimers({ now: 1_000_000 });
    const { result } = await renderHook(() => useLiveRowFold(true));
    // De serie, plegada (usuario, 10/12/2026: la información, a un toque).
    expect(result.current.open).toBe(false);
    await act(async () => result.current.toggle());
    expect(result.current.open).toBe(true);
    await act(async () => {
      jest.advanceTimersByTime(FOLD_AFTER_MS + 10);
    });
    expect(result.current.open).toBe(false);
  });

  it('sigue como estaba al cambiar de canción (otra pantalla) y se olvida al salir', async () => {
    jest.useFakeTimers({ now: 1_000_000 });
    const first = await renderHook(() => useLiveRowFold(true));
    await act(async () => first.result.current.toggle());
    expect(first.result.current.open).toBe(true);
    await first.unmount();
    const second = await renderHook(() => useLiveRowFold(true));
    expect(second.result.current.open).toBe(true);
    // Salir del directo: el siguiente vuelve a empezar plegado.
    await second.unmount();
    const off = await renderHook(() => useLiveRowFold(false));
    expect(off.result.current.open).toBe(false);
  });
});

describe('LiveLayer de quien dirige', () => {
  afterEach(() => jest.useRealTimers());

  it('sin 📣 ni cinta de avisos de serie', async () => {
    await showLayer();
    expect(screen.queryByLabelText('Avisos a todos')).toBeNull();
    expect(screen.queryByLabelText('Mandar a todos: Más alto')).toBeNull();
    expect(screen.getByLabelText('Canción siguiente')).toBeTruthy();
  });

  it('con la cinta encendida en la consola, los avisos salen abajo', async () => {
    master({ prefs: { ...DEFAULT_LIVE_PREFS, avisosRibbon: true } });
    await showLayer();
    expect(screen.getByLabelText('Mandar a todos: Más alto')).toBeTruthy();
  });

  it('la información va plegada en «●›» y se abre tocándola (un minuto)', async () => {
    jest.useFakeTimers({ now: 1_000_000 });
    await showLayer();
    expect(screen.queryByText('Nadie te sigue aún')).toBeNull();
    // Las flechas siguen ahí.
    expect(screen.getByLabelText('Canción anterior')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText(/^Nadie te sigue aún\./));
    expect(screen.getByText('Nadie te sigue aún')).toBeTruthy();
    await act(async () => {
      jest.advanceTimersByTime(FOLD_AFTER_MS + 10);
    });
    expect(screen.queryByText('Nadie te sigue aún')).toBeNull();
  });
});

describe('«Ir por libre» de quien sigue', () => {
  const follower = (freeUses: number) =>
    master({
      role: 'follower',
      prefs: { ...DEFAULT_LIVE_PREFS, freeUses },
      setFree: jest.fn(),
      setPrefs: jest.fn(),
      react: jest.fn(),
    });

  it('las primeras veces lleva texto y cuenta cada uso', async () => {
    follower(0);
    await showLayer();
    expect(screen.getByText('Ir por libre')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Ir por libre'));
    expect(mockLive.setPrefs).toHaveBeenCalledWith({ freeUses: 1 });
    expect(mockLive.setFree).toHaveBeenCalledWith(true);
  });

  it(`tras ${FREE_LABEL_USES} usos, solo el icono (el nombre sigue para el lector)`, async () => {
    follower(FREE_LABEL_USES);
    await showLayer();
    expect(screen.queryByText('Ir por libre')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Ir por libre'));
    expect(mockLive.setPrefs).not.toHaveBeenCalled();
    expect(mockLive.setFree).toHaveBeenCalledWith(true);
  });
});

it('un aviso a un instrumento dice su nombre, no la clave', async () => {
  master({
    role: 'follower',
    prefs: { ...DEFAULT_LIVE_PREFS, inst: ['percusion'] },
    view: {
      ...EMPTY_VIEW,
      avisos: [
        {
          id: 'a1',
          kind: 'aviso',
          text: 'Más suave',
          to: 'percusion',
          ttlMs: 60_000,
          from: 'm',
          at: Date.now(),
        },
      ],
    },
    setFree: jest.fn(),
    setPrefs: jest.fn(),
  });
  await showLayer();
  expect(screen.getByText('PERCUSIÓN')).toBeTruthy();
});

it('«Ahora: …» flota aparte: no cuenta en el alto de la capa (no mueve la letra)', async () => {
  master({
    role: 'follower',
    view: {
      ...EMPTY_VIEW,
      state: {
        by: { name: 'Ana' },
        sectionCue: { label: 'Estrofa 2', section: 1, at: Date.now() },
      },
    },
    setFree: jest.fn(),
    setPrefs: jest.fn(),
  });
  await showLayer();
  const band = screen.getByText('Ahora: Estrofa 2');
  // Ningún antepasado es la capa que mide su alto (`onLayout` → `onHeight`).
  let node: typeof band | null = band;
  while (node) {
    expect(node.props.onLayout).toBeUndefined();
    node = node.parent;
  }
});

describe('«Ahora: …» sale solo si la sección se marcó en la consola', () => {
  const follow = (sectionMark?: 'console' | 'tap' | 'turn') =>
    master({
      role: 'follower',
      view: {
        ...EMPTY_VIEW,
        state: {
          by: { name: 'Ana' },
          section: 1,
          sectionCue: { label: 'Estrofa 2', section: 1, at: Date.now() },
          ...(sectionMark ? { sectionMark } : null),
        },
      },
      setFree: jest.fn(),
      setPrefs: jest.fn(),
    });
  it('doble toque o pedal (`tap`): sin cinta, solo el parpadeo en la hoja', async () => {
    follow('tap');
    await showLayer();
    expect(screen.queryByText('Ahora: Estrofa 2')).toBeNull();
  });
  it('desde la consola, sí', async () => {
    follow('console');
    await showLayer();
    expect(screen.getByText('Ahora: Estrofa 2')).toBeTruthy();
  });
  it('un maestro de una versión vieja (sin `sectionMark`): como la consola', async () => {
    follow();
    await showLayer();
    expect(screen.getByText('Ahora: Estrofa 2')).toBeTruthy();
  });
});
