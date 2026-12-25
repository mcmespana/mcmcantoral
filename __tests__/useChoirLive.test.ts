/**
 * «Tu coro está en directo» (`hooks/useChoirLive.ts`): la comprobación de cada
 * anuncio va a la red y puede contestar cuando el anuncio ya no está.
 */
import { act, renderHook } from '@testing-library/react-native';
import { useChoirLive } from '@/hooks/useChoirLive';
import type { ChoirLive } from '@/services/live/forYou';
import { fetchLiveness } from '@/services/live/cloud';

let anuncia: (live: ChoirLive | null) => void = () => {};
jest.mock('@/hooks/useMyChoir', () => ({
  useMyChoir: () => ({ choir: { id: 'coro' } }),
}));
jest.mock('@/services/choirDirectoryService', () => ({
  subscribeChoirLive: (_id: string, cb: typeof anuncia) => {
    anuncia = cb;
    return () => {};
  },
}));
jest.mock('@/services/live/cloud', () => ({ fetchLiveness: jest.fn() }));

const anuncio = (key: string): ChoirLive => ({
  key,
  title: key,
  by: { deviceId: 'd' },
  at: Date.now(),
});
const viva = () => ({
  expiresAt: Date.now() + 3_600_000,
  stateAt: Date.now(),
});
/** Deja las respuestas en el aire, por clave. */
const contesta: Record<string, (v: ReturnType<typeof viva> | null) => void> =
  {};
beforeEach(() => {
  (fetchLiveness as jest.Mock).mockImplementation(
    (key: string) => new Promise((r) => (contesta[key] = r)),
  );
});

it('no se queda puesta si el directo termina mientras se comprueba', async () => {
  const { result } = await renderHook(() => useChoirLive());
  await act(async () => anuncia(anuncio('a')));
  await act(async () => anuncia(null));
  await act(async () => contesta.a(viva()));
  expect(result.current).toBeNull();
});

it('manda el último anuncio, contesten en el orden que contesten', async () => {
  const { result } = await renderHook(() => useChoirLive());
  await act(async () => anuncia(anuncio('a')));
  await act(async () => anuncia(anuncio('b')));
  await act(async () => contesta.b(viva()));
  expect(result.current?.key).toBe('b');
  await act(async () => contesta.a(viva()));
  expect(result.current?.key).toBe('b');
});
