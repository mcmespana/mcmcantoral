/**
 * «🎤 Grabar» de la partitura: el micrófono nunca se queda encendido. Ni con
 * dos toques seguidos, ni si se para o se cierra la hoja mientras aún se
 * pide el permiso o se abre el micrófono.
 */
import { act, renderHook } from '@testing-library/react-native';
import { useAbcRecorder } from '@/hooks/useAbcRecorder';

const sessions: { stop: jest.Mock }[] = [];
let resolveMic: (() => void) | null = null;

jest.mock('@/services/tuner/microphone', () => ({
  isMicrophoneSupported: () => true,
  getMicrophonePermission: async () => 'granted',
  requestMicrophonePermission: async () => 'granted',
  startMicrophone: () =>
    new Promise((resolve) => {
      const s = { stop: jest.fn() };
      sessions.push(s);
      resolveMic = () => resolve(s);
    }),
}));

beforeEach(() => {
  sessions.length = 0;
  resolveMic = null;
});

it('dos toques seguidos abren UN micrófono', async () => {
  const { result } = await renderHook(() => useAbcRecorder());
  await act(async () => {
    void result.current.start();
    void result.current.start();
  });
  await act(async () => {
    resolveMic?.();
  });
  expect(sessions).toHaveLength(1);
  expect(result.current.status).toBe('recording');
  await act(async () => {
    result.current.stop();
  });
  expect(sessions[0].stop).toHaveBeenCalled();
});

it('parar mientras se abre: el micrófono se suelta al llegar', async () => {
  const { result } = await renderHook(() => useAbcRecorder());
  await act(async () => {
    void result.current.start();
  });
  expect(result.current.status).toBe('starting');
  await act(async () => {
    result.current.stop();
  });
  await act(async () => {
    resolveMic?.();
  });
  expect(sessions[0].stop).toHaveBeenCalled();
  expect(result.current.status).toBe('idle');
});

it('cerrar la hoja mientras se abre: también se suelta', async () => {
  const { result, unmount } = await renderHook(() => useAbcRecorder());
  await act(async () => {
    void result.current.start();
  });
  await act(async () => {
    unmount();
  });
  await act(async () => {
    resolveMic?.();
  });
  expect(sessions[0].stop).toHaveBeenCalled();
});
