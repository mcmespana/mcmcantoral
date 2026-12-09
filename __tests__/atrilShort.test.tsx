/**
 * El móvil girado (pantalla baja, `useResponsiveLayout().isShort`) entra solo
 * en «Solo la letra», sin tocar el ajuste guardado; la píldora saca los
 * menús mientras siga girado, y al volver a girar se esconden otra vez
 * (`useAtrilState`, usuario 09/12/2026).
 */
import { act, renderHook } from '@testing-library/react-native';
import { useAtrilState } from '@/components/song-detail/useAtril';

const mockSettings = { readerMode: false };
const mockSet = jest.fn((p: { readerMode?: boolean }) =>
  Object.assign(mockSettings, p),
);
jest.mock('@/contexts/SettingsContext', () => ({
  useSettings: () => ({ settings: mockSettings, setSettings: mockSet }),
}));

beforeEach(() => {
  mockSettings.readerMode = false;
  mockSet.mockClear();
});

describe('useAtrilState en el móvil girado', () => {
  it('entra sin menús, la píldora los saca y al volver a girar se esconden', async () => {
    const { result, rerender } = await renderHook(
      ({ short }: { short: boolean }) => useAtrilState(short),
      { initialProps: { short: true } },
    );
    expect(result.current.readerMode).toBe(true);
    // No se guarda: en vertical sigue como estaba.
    expect(mockSet).not.toHaveBeenCalled();
    await act(async () => result.current.exitReaderMode());
    expect(result.current.readerMode).toBe(false);
    await rerender({ short: false });
    expect(result.current.readerMode).toBe(false);
    await rerender({ short: true });
    expect(result.current.readerMode).toBe(true);
  });

  it('en vertical, como siempre (lo guardado manda)', async () => {
    const { result } = await renderHook(() => useAtrilState(false));
    expect(result.current.readerMode).toBe(false);
    await act(async () => result.current.enterReaderMode());
    expect(mockSet).toHaveBeenCalledWith({ readerMode: true });
  });
});
