/**
 * «Sin conexión» en directo: la sesión sigue en memoria sin red, así que lo
 * dice el cliente de Firebase. Un corte de un momento no avisa.
 */
import { act, renderHook } from '@testing-library/react-native';
import { CLOUD_DOWN_MS, useCloudUp } from '@/hooks/useCloudUp';

let tell: (on: boolean) => void = () => {};
const mockStop = jest.fn();
jest.mock('@/services/live/cloud', () => ({
  watchCloudConnected: (cb: (on: boolean) => void) => {
    tell = cb;
    return mockStop;
  },
}));

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());
const wait = (ms: number) =>
  act(async () => {
    jest.advanceTimersByTime(ms);
  });

it('un corte corto no avisa; uno largo sí, y vuelve al instante', async () => {
  const { result } = await renderHook(() => useCloudUp(true));
  await act(async () => tell(false));
  await wait(CLOUD_DOWN_MS - 500);
  await act(async () => tell(true));
  await wait(CLOUD_DOWN_MS);
  expect(result.current).toBe(true);
  await act(async () => tell(false));
  await wait(CLOUD_DOWN_MS + 10);
  expect(result.current).toBe(false);
  await act(async () => tell(true));
  expect(result.current).toBe(true);
});

it('sin directo no escucha, y al salir deja de escuchar', async () => {
  const { result, rerender } = await renderHook(
    ({ on }: { on: boolean }) => useCloudUp(on),
    { initialProps: { on: true } },
  );
  await act(async () => tell(false));
  await wait(CLOUD_DOWN_MS + 10);
  await rerender({ on: false });
  expect(mockStop).toHaveBeenCalled();
  expect(result.current).toBe(true);
});
