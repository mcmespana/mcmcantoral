/**
 * Coro - LÍDER (`hooks/useLiveSongPublish.ts`): qué cambios mandan la canción
 * al coro. Lo importante: una partitura nueva en la canción que suena llega a
 * quien sigue sin que nadie toque nada, y sin mandar dos veces lo mismo.
 */
import { renderHook } from '@testing-library/react-native';
import { useLiveSongPublish } from '@/hooks/useLiveSongPublish';

let mockFocused = true;
let mockRole = 'master';
jest.mock('expo-router/react-navigation', () => ({
  useIsFocused: () => mockFocused,
}));
jest.mock('@/contexts/LiveContext', () => ({
  useLive: () => ({ role: mockRole }),
}));

type P = {
  filename: string;
  content: string;
  focused: boolean;
  enabled: boolean;
  turn?: number;
};

async function setup(initial: P, onMount = true) {
  const publish = jest.fn();
  const hook = await renderHook(
    (p: P) => {
      mockFocused = p.focused;
      mockRole = p.enabled ? 'master' : 'slave';
      return useLiveSongPublish(p, publish, { onMount });
    },
    { initialProps: initial },
  );
  return { publish, rerender: hook.rerender };
}

const base: P = {
  filename: 'hoy.cho',
  content: '[G]Hoy',
  focused: true,
  enabled: true,
};

it('al abrir la canción y al pasar a otra, una vez cada una', async () => {
  const { publish, rerender } = await setup(base);
  expect(publish).toHaveBeenCalledTimes(1);
  await rerender({ ...base, filename: 'ven.cho', content: '[D]Ven' });
  expect(publish).toHaveBeenCalledTimes(2);
});

it('la misma canción con una partitura nueva se vuelve a mandar', async () => {
  const { publish, rerender } = await setup(base);
  publish.mockClear();
  await rerender({ ...base, content: '{start_of_abc: Trompeta}\n[G]Hoy' });
  expect(publish).toHaveBeenCalledTimes(1);
  await rerender({ ...base, content: '{start_of_abc: Trompeta}\n[G]Hoy' });
  expect(publish).toHaveBeenCalledTimes(1);
});

it('con el editor encima espera y la manda al volver', async () => {
  const { publish, rerender } = await setup(base);
  publish.mockClear();
  await rerender({ ...base, focused: false, content: '[G]Hoy nueva' });
  expect(publish).not.toHaveBeenCalled();
  await rerender({ ...base, focused: true, content: '[G]Hoy nueva' });
  expect(publish).toHaveBeenCalledTimes(1);
});

it('quien sigue no manda nada', async () => {
  const { publish, rerender } = await setup({ ...base, enabled: false });
  await rerender({ ...base, enabled: false, content: '[G]Hoy nueva' });
  expect(publish).not.toHaveBeenCalled();
});

it('pantalla completa: la del principio no (ya la mandó el detalle)', async () => {
  const { publish, rerender } = await setup(base, false);
  expect(publish).not.toHaveBeenCalled();
  await rerender({ ...base, filename: 'ven.cho', content: '[D]Ven' });
  expect(publish).toHaveBeenCalledTimes(1);
  // Volver a la del principio también avisa.
  await rerender(base);
  expect(publish).toHaveBeenCalledTimes(2);
});

it('de la que abre a la que cierra (la misma, en otro tono) también se manda', async () => {
  const { publish, rerender } = await setup({ ...base, turn: 0 });
  await rerender({ ...base, turn: 1 });
  expect(publish).toHaveBeenCalledTimes(2);
  await rerender({ ...base, turn: 1 });
  expect(publish).toHaveBeenCalledTimes(2);
});
