/**
 * El desplazamiento automático de «Solo la letra» (lado de la pantalla): la
 * velocidad que se le manda a la hoja y cuándo se para solo.
 */
import { act, renderHook, waitFor } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AUTO_SCROLL_SPEEDS, useAutoScroller } from '@/hooks/useAutoScroller';

beforeEach(() => AsyncStorage.clear());

const setup = (enabled = true) =>
  renderHook(({ on }: { on: boolean }) => useAutoScroller(on), {
    initialProps: { on: enabled },
  });

describe('useAutoScroller', () => {
  it('fuera de «Solo la letra» la hoja no recibe nada; dentro, en pausa', async () => {
    const { result, rerender } = await setup(false);
    expect(result.current.sheetSpeed).toBeNull();
    await rerender({ on: true });
    expect(result.current.sheetSpeed).toBe(0);
  });

  it('en marcha manda su velocidad, que se recuerda y tiene tope', async () => {
    const { result } = await setup();
    await act(async () => result.current.toggle());
    expect(result.current.sheetSpeed).toBe(AUTO_SCROLL_SPEEDS[2]);
    await act(async () => result.current.setSpeedIndex(99));
    expect(result.current.sheetSpeed).toBe(AUTO_SCROLL_SPEEDS[4]);
    const again = await setup();
    await waitFor(() => expect(again.result.current.speedIndex).toBe(4));
  });

  it('se para al tocar la hoja, al llegar al final y si ya no hay scroll', async () => {
    const { result } = await setup();
    for (const msg of [
      { type: 'user-paused' },
      { type: 'scroll-end' },
      { type: 'sheet-scroll', can: false },
    ]) {
      await act(async () => result.current.toggle());
      expect(result.current.isPlaying).toBe(true);
      await act(async () => {
        expect(result.current.onMessage(msg)).toBe(true);
      });
      expect(result.current.isPlaying).toBe(false);
    }
    expect(result.current.onMessage({ type: 'sheet-pages' })).toBe(false);
  });

  it('al volver los menús se para, y no arranca solo al quitarlos', async () => {
    const { result, rerender } = await setup();
    await act(async () => result.current.toggle());
    await rerender({ on: false });
    await rerender({ on: true });
    expect(result.current.isPlaying).toBe(false);
  });
});
