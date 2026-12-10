/**
 * Quien dirige, en directo: pasar página marca «vamos por aquí» en la
 * primera sección de la página nueva a los `TURN_CUE_MS`… salvo que entre
 * medias pase a otra página, marque a mano o cambie de canción. Una marca
 * vieja le devolvía a la página donde empezaba esa sección (revisión,
 * 10/12/2026).
 */
import { act, renderHook } from '@testing-library/react-native';
import { TURN_CUE_MS, useLiveCueTap } from '@/hooks/useLiveCueTap';

const mockCueSection = jest.fn();
jest.mock('@/contexts/LiveContext', () => ({
  useLive: () => ({
    role: 'master',
    free: false,
    prefs: { cueOnTurn: true },
    view: { state: { song: { filename: 'a.cho', content: '' }, section: 0 } },
    cueSection: (...a: unknown[]) => mockCueSection(...a),
  }),
}));
jest.mock('@/hooks/usePedalSettings', () => ({
  usePedalSettings: () => ({ settings: { sections: false } }),
}));
jest.mock('@/utils/haptics', () => ({ h: { select: jest.fn() } }));

beforeEach(() => {
  jest.useFakeTimers();
  mockCueSection.mockClear();
});
afterEach(() => jest.useRealTimers());

const turn = (first: number) => ({ type: 'sheet-turn', page: 1, first });
const wait = () =>
  act(async () => {
    jest.advanceTimersByTime(TURN_CUE_MS + 10);
  });

it('pasar página marca la primera sección de la página nueva', async () => {
  const { result } = await renderHook(() => useLiveCueTap('a.cho'));
  await act(async () => {
    result.current.onMessage(turn(3));
  });
  await wait();
  // Como `turn`: a quien sigue le parpadea, sin cinta ni anillo.
  expect(mockCueSection).toHaveBeenCalledWith(3, undefined, 'turn');
});

it('si en la página nueva no empieza ninguna, no se marca la de antes', async () => {
  const { result } = await renderHook(() => useLiveCueTap('a.cho'));
  await act(async () => {
    result.current.onMessage(turn(3));
    result.current.onMessage(turn(-1));
  });
  await wait();
  expect(mockCueSection).not.toHaveBeenCalled();
});

it('un doble toque entre medias manda sobre la marca de pasar página', async () => {
  const { result } = await renderHook(() => useLiveCueTap('a.cho'));
  await act(async () => {
    result.current.onMessage(turn(3));
    result.current.onMessage({ type: 'live-section-dbltap', index: 5 });
  });
  await wait();
  // El doble toque es `tap`: sin la cinta «Ahora: …» (esa, desde la consola).
  expect(mockCueSection.mock.calls).toEqual([[5, 'Aquí', 'tap']]);
});

it('cambiar de canción anula la marca pendiente', async () => {
  const hook = await renderHook((f: string) => useLiveCueTap(f), {
    initialProps: 'a.cho',
  });
  await act(async () => {
    hook.result.current.onMessage(turn(3));
  });
  await hook.rerender('b.cho');
  await wait();
  expect(mockCueSection).not.toHaveBeenCalled();
});
