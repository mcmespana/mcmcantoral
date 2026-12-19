/**
 * `usePedal`: teclas (centralita `utils/pedalHub.ts`, con una fuente falsa
 * en lugar de `expo-key-event`) y botones de volumen
 * (react-native-volume-manager) con el interruptor remoto D-17.
 * `useFocusEffect` va mockeado como un efecto normal.
 */
import { AppState, TextInput } from 'react-native';
import { act, renderHook } from '@testing-library/react-native';
import { usePedal } from '@/hooks/usePedal';
import {
  resetPedalSettingsForTests,
  setPedalSettings,
} from '@/hooks/usePedalSettings';
import {
  emitPedalKey,
  REGRAB_DELAY_MS,
  resetPedalHubForTests,
  WATCHDOG_MS,
  type PedalKeyEvent,
} from '@/utils/pedalHub';

let mockKey: ((e: PedalKeyEvent) => void) | null = null;
const mockStart = jest.fn();
const mockStop = jest.fn();
let mockConfig = { volumeButtons: { ios: true, android: true } };
let mockVolumeCb: ((r: { volume: number }) => void) | null = null;
const mockRemove = jest.fn();
const mockSetVolume = jest.fn(() => Promise.resolve());
const mockShowUI = jest.fn(() => Promise.resolve());

jest.mock('react-native-volume-manager', () => ({
  getVolume: jest.fn(() => Promise.resolve({ volume: 0.9 })),
  setVolume: (...a: unknown[]) =>
    (mockSetVolume as (...x: unknown[]) => unknown)(...a),
  showNativeVolumeUI: (...a: unknown[]) =>
    (mockShowUI as (...x: unknown[]) => unknown)(...a),
  addVolumeListener: (cb: (r: { volume: number }) => void) => {
    mockVolumeCb = cb;
    return { remove: mockRemove };
  },
}));
jest.mock('@/hooks/useCantoralConfig', () => ({
  useCantoralConfig: () => mockConfig,
}));
jest.mock('expo-router/react-navigation', () => {
  const { useEffect } = jest.requireActual('react');
  return {
    useFocusEffect: (cb: () => void | (() => void)) => useEffect(cb, [cb]),
  };
});

const flush = () =>
  act(async () => {
    await new Promise((r) => setTimeout(r, 0));
  });
const key = (code: string, phase: 'press' | 'release', repeat = false) =>
  mockKey?.({ code, phase, repeat });
const press = (code: string) => {
  key(code, 'press');
  key(code, 'release');
};

beforeEach(() => {
  jest.clearAllMocks();
  mockKey = null;
  mockVolumeCb = null;
  mockConfig = { volumeButtons: { ios: true, android: true } };
  resetPedalSettingsForTests();
  resetPedalHubForTests({
    start: mockStart,
    stop: mockStop,
    subscribe: (onKey) => {
      mockKey = onKey;
      return () => {
        mockKey = null;
      };
    },
  });
});

describe('teclas', () => {
  it('escucha al activarse y reparte acciones', async () => {
    const onAction = jest.fn();
    await renderHook(() => usePedal({ enabled: true, onAction }));
    expect(mockStart).toHaveBeenCalled();
    press('ArrowRight');
    press('PageUp');
    expect(onAction.mock.calls.map((c) => c[0])).toEqual(['next', 'prev']);
  });

  it('desactivado no escucha, y al desactivar deja de escuchar', async () => {
    const onAction = jest.fn();
    const { rerender } = await renderHook(
      (p: { on: boolean }) => usePedal({ enabled: p.on, onAction }),
      { initialProps: { on: false } },
    );
    expect(mockStart).not.toHaveBeenCalled();
    await rerender({ on: true });
    expect(mockStart).toHaveBeenCalled();
    await rerender({ on: false });
    expect(mockStop).toHaveBeenCalled();
    press('ArrowRight');
    expect(onAction).not.toHaveBeenCalled();
  });

  it('relisten() vuelve a escuchar (stop + start)', async () => {
    const { result } = await renderHook(() =>
      usePedal({ enabled: true, onAction: jest.fn() }),
    );
    mockStart.mockClear();
    mockStop.mockClear();
    await act(async () => {
      result.current.relisten();
    });
    expect(mockStop).toHaveBeenCalledTimes(1);
    expect(mockStart).toHaveBeenCalledTimes(1);
  });

  it('relisten() no hace nada si está desactivado', async () => {
    const { result } = await renderHook(() =>
      usePedal({ enabled: false, onAction: jest.fn() }),
    );
    await act(async () => {
      result.current.relisten();
    });
    expect(mockStart).not.toHaveBeenCalled();
  });

  it('re-escucha al volver la app a primer plano', async () => {
    let handler: ((s: string) => void) | null = null;
    const spy = jest.spyOn(AppState, 'addEventListener').mockImplementation(((
      _t: string,
      h: (s: string) => void,
    ) => {
      handler = h;
      return { remove: jest.fn() };
    }) as never);
    await renderHook(() => usePedal({ enabled: true, onAction: jest.fn() }));
    mockStart.mockClear();
    await act(async () => {
      handler?.('active');
    });
    expect(mockStart).toHaveBeenCalledTimes(1);
    spy.mockRestore();
  });
});

/**
 * iPad 7 con un iRig BlueTurn (19/12/2026): el pedal valía una vez por
 * canción. El foco del teclado se iba a la hoja, la pantalla de debajo de
 * Ajustes también pasaba página, y cualquier `usePedal` que se desactivaba
 * apagaba la escucha de todos.
 */
describe('varias pantallas y el foco', () => {
  it('solo la de arriba recibe; al soltarla, vuelve la de abajo', async () => {
    const below = jest.fn();
    const above = jest.fn();
    await renderHook(() => usePedal({ enabled: true, onAction: below }));
    const top = await renderHook(() =>
      usePedal({ enabled: true, onAction: above }),
    );
    press('ArrowDown');
    expect(above).toHaveBeenCalledWith('next');
    expect(below).not.toHaveBeenCalled();
    await top.unmount();
    press('ArrowUp');
    expect(below).toHaveBeenCalledWith('prev');
    expect(above).toHaveBeenCalledTimes(1);
  });

  it('una desactivada no recibe aunque esté encima', async () => {
    const below = jest.fn();
    const above = jest.fn();
    await renderHook(() => usePedal({ enabled: true, onAction: below }));
    await renderHook(() => usePedal({ enabled: false, onAction: above }));
    press('ArrowRight');
    expect(below).toHaveBeenCalledWith('next');
    expect(above).not.toHaveBeenCalled();
  });

  it('desmontar una no apaga la escucha de la otra', async () => {
    await renderHook(() => usePedal({ enabled: true, onAction: jest.fn() }));
    const other = await renderHook(() =>
      usePedal({ enabled: true, onAction: jest.fn() }),
    );
    mockStop.mockClear();
    mockStart.mockClear();
    await other.unmount();
    await flush();
    // Vuelve a pedir el foco (stop + start), pero no se queda sin escuchar.
    expect(mockStart.mock.calls.length).toBe(mockStop.mock.calls.length);
    expect(mockKey).not.toBeNull();
  });

  it('tras soltar, la vista oculta vuelve a pedir el foco', async () => {
    jest.useFakeTimers();
    try {
      await renderHook(() => usePedal({ enabled: true, onAction: jest.fn() }));
      await act(async () => {
        jest.runOnlyPendingTimers();
      });
      mockStart.mockClear();
      mockStop.mockClear();
      press('ArrowDown');
      expect(mockStart).not.toHaveBeenCalled();
      await act(async () => {
        jest.advanceTimersByTime(REGRAB_DELAY_MS);
      });
      expect(mockStop).toHaveBeenCalledTimes(1);
      expect(mockStart).toHaveBeenCalledTimes(1);
    } finally {
      jest.useRealTimers();
    }
  });

  // Dos pulsaciones muy seguidas (19/12/2026): pedir el foco con la tecla
  // aún abajo perdía su suelta y el pedal se quedaba mudo.
  it('no pide el foco con una tecla abajo: espera a que se suelte', async () => {
    jest.useFakeTimers();
    try {
      const onAction = jest.fn();
      await renderHook(() => usePedal({ enabled: true, onAction }));
      await act(async () => {
        jest.runOnlyPendingTimers();
      });
      mockStart.mockClear();
      press('ArrowDown');
      await act(async () => {
        jest.advanceTimersByTime(REGRAB_DELAY_MS / 2);
      });
      key('ArrowDown', 'press'); // la segunda, enseguida
      await act(async () => {
        jest.advanceTimersByTime(REGRAB_DELAY_MS * 3);
      });
      expect(mockStart).not.toHaveBeenCalled();
      key('ArrowDown', 'release');
      await act(async () => {
        jest.advanceTimersByTime(REGRAB_DELAY_MS);
      });
      expect(mockStart).toHaveBeenCalledTimes(1);
      expect(onAction.mock.calls.map((c) => c[0])).toEqual(['next', 'next']);
    } finally {
      jest.useRealTimers();
    }
  });

  it('el vigilante vuelve a pedir el foco si el pedal lleva un rato callado', async () => {
    jest.useFakeTimers();
    try {
      await renderHook(() => usePedal({ enabled: true, onAction: jest.fn() }));
      await act(async () => {
        jest.advanceTimersByTime(REGRAB_DELAY_MS);
      });
      mockStart.mockClear();
      await act(async () => {
        jest.advanceTimersByTime(WATCHDOG_MS);
      });
      expect(mockStart).toHaveBeenCalledTimes(1);
      // Con una tecla abajo, no.
      key('ArrowDown', 'press');
      mockStart.mockClear();
      await act(async () => {
        jest.advanceTimersByTime(WATCHDOG_MS);
      });
      expect(mockStart).not.toHaveBeenCalled();
    } finally {
      jest.useRealTimers();
    }
  });

  it('escribiendo en un campo, el vigilante no le quita el foco', async () => {
    jest.useFakeTimers();
    const spy = jest
      .spyOn(TextInput.State, 'currentlyFocusedInput')
      .mockReturnValue({} as never);
    try {
      await renderHook(() => usePedal({ enabled: true, onAction: jest.fn() }));
      await act(async () => {
        jest.advanceTimersByTime(REGRAB_DELAY_MS);
      });
      mockStart.mockClear();
      await act(async () => {
        jest.advanceTimersByTime(WATCHDOG_MS * 2);
      });
      expect(mockStart).not.toHaveBeenCalled();
    } finally {
      spy.mockRestore();
      jest.useRealTimers();
    }
  });

  it('sin nadie escuchando, el vigilante se calla', async () => {
    jest.useFakeTimers();
    try {
      const { unmount } = await renderHook(() =>
        usePedal({ enabled: true, onAction: jest.fn() }),
      );
      await unmount();
      mockStart.mockClear();
      await act(async () => {
        jest.advanceTimersByTime(WATCHDOG_MS * 3);
      });
      expect(mockStart).not.toHaveBeenCalled();
    } finally {
      jest.useRealTimers();
    }
  });

  it('las teclas que reenvía la hoja también cuentan, una y otra vez', async () => {
    const onAction = jest.fn();
    await renderHook(() => usePedal({ enabled: true, onAction }));
    // La primera, por la vista oculta; las siguientes, por la hoja.
    press('ArrowDown');
    for (let i = 0; i < 3; i++) {
      emitPedalKey({ code: 'ArrowDown', phase: 'press', repeat: false });
      emitPedalKey({ code: 'ArrowDown', phase: 'release', repeat: false });
    }
    expect(onAction).toHaveBeenCalledTimes(4);
  });

  it('una suelta perdida no deja el pedal mudo', async () => {
    const onAction = jest.fn();
    await renderHook(() => usePedal({ enabled: true, onAction }));
    key('ArrowDown', 'press'); // su suelta se fue a otra vista
    key('ArrowDown', 'press');
    key('ArrowDown', 'release');
    expect(onAction.mock.calls.map((c) => c[0])).toEqual(['next', 'next']);
  });
});

describe('botones de volumen', () => {
  it('apagados de serie: no se engancha', async () => {
    await renderHook(() => usePedal({ enabled: true, onAction: jest.fn() }));
    await flush();
    expect(mockVolumeCb).toBeNull();
    expect(mockShowUI).not.toHaveBeenCalled();
  });

  it('con el ajuste local: esconde el indicador, re-centra y traduce subir/bajar', async () => {
    setPedalSettings({ volumeButtons: true });
    const onAction = jest.fn();
    const { result } = await renderHook(() =>
      usePedal({ enabled: true, onAction }),
    );
    await flush();
    expect(result.current.volumeActive).toBe(true);
    expect(mockShowUI).toHaveBeenCalledWith({ enabled: false });
    expect(mockSetVolume).toHaveBeenCalledWith(0.5, expect.anything());

    await act(async () => {
      mockVolumeCb?.({ volume: 0.5 }); // eco
    });
    await act(async () => {
      mockVolumeCb?.({ volume: 0.5625 });
    });
    await act(async () => {
      mockVolumeCb?.({ volume: 0.5 }); // eco
    });
    await act(async () => {
      mockVolumeCb?.({ volume: 0.4375 });
    });
    expect(onAction.mock.calls.map((c) => c[0])).toEqual(['next', 'prev']);
  });

  it('el interruptor remoto lo apaga aunque el ajuste local esté encendido', async () => {
    mockConfig = { volumeButtons: { ios: false, android: false } };
    const { result } = await renderHook(() =>
      usePedal({ enabled: true, onAction: jest.fn(), volumeButtons: true }),
    );
    await flush();
    expect(result.current.volumeActive).toBe(false);
    expect(mockVolumeCb).toBeNull();
  });

  it('al desactivar restaura el indicador y el volumen que había', async () => {
    const { unmount } = await renderHook(() =>
      usePedal({ enabled: true, onAction: jest.fn(), volumeButtons: true }),
    );
    await flush();
    mockShowUI.mockClear();
    mockSetVolume.mockClear();
    await unmount();
    expect(mockRemove).toHaveBeenCalled();
    expect(mockShowUI).toHaveBeenCalledWith({ enabled: true });
    expect(mockSetVolume).toHaveBeenCalledWith(0.9, expect.anything());
  });
});
