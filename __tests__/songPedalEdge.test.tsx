/**
 * Fin de la canción con el pedal (usuario, 19/12/2026): la primera pulsación
 * en el borde avisa «Pulsa otra vez para pasar a la siguiente canción» y la
 * segunda cambia. Sin canción al lado, «No hay canción siguiente».
 */
import { act, renderHook } from '@testing-library/react-native';
import { useSongPedal } from '@/hooks/useSongPedal';
import type { PedalAction } from '@/utils/pedalKeys';

let mockOnAction: ((a: PedalAction) => void) | null = null;
jest.mock('@/hooks/usePedal', () => ({
  usePedal: ({ onAction }: { onAction: (a: PedalAction) => void }) => {
    mockOnAction = onAction;
    return { relisten: jest.fn() };
  },
}));

const setup = async (opts: { canGo?: (d: 1 | -1) => boolean } = {}) => {
  const onNextSong = jest.fn();
  const onPrevSong = jest.fn();
  const hook = await renderHook(
    (p: { song: string }) =>
      useSongPedal({
        enabled: true,
        onNextSong,
        onPrevSong,
        canGo: opts.canGo,
        songKey: p.song,
      }),
    { initialProps: { song: 'feliz-navidad' } },
  );
  return { ...hook, onNextSong, onPrevSong };
};

describe('useSongPedal en el borde', () => {
  it('la primera avisa y la segunda pasa a la siguiente', async () => {
    const { result, onNextSong } = await setup();
    await act(async () => result.current.onPageEdge(1));
    expect(onNextSong).not.toHaveBeenCalled();
    expect(result.current.hint?.text).toMatch(/otra vez.*siguiente/);
    await act(async () => result.current.onPageEdge(1));
    expect(onNextSong).toHaveBeenCalledTimes(1);
  });

  it('hacia atrás, igual', async () => {
    const { result, onPrevSong } = await setup();
    await act(async () => result.current.onPageEdge(-1));
    expect(result.current.hint?.text).toMatch(/otra vez.*anterior/);
    await act(async () => result.current.onPageEdge(-1));
    expect(onPrevSong).toHaveBeenCalledTimes(1);
  });

  it('sin canción al lado, lo dice y no espera', async () => {
    const { result, onNextSong } = await setup({ canGo: () => false });
    await act(async () => result.current.onPageEdge(1));
    await act(async () => result.current.onPageEdge(1));
    expect(onNextSong).not.toHaveBeenCalled();
    expect(result.current.hint?.text).toBe('No hay canción siguiente');
  });

  it('volver atrás una página anula la espera', async () => {
    const { result, onNextSong } = await setup();
    await act(async () => result.current.onPageEdge(1));
    await act(async () => mockOnAction?.('prev'));
    await act(async () => result.current.onPageEdge(1));
    expect(onNextSong).not.toHaveBeenCalled();
  });

  it('en otra canción se empieza de cero', async () => {
    const { result, rerender, onNextSong } = await setup();
    await act(async () => result.current.onPageEdge(1));
    await rerender({ song: 'himno' });
    expect(result.current.hint).toBeNull();
    await act(async () => result.current.onPageEdge(1));
    expect(onNextSong).not.toHaveBeenCalled();
  });

  it('la pulsación larga sigue saltando directamente', async () => {
    const { onNextSong } = await setup();
    await act(async () => mockOnAction?.('nextSong'));
    expect(onNextSong).toHaveBeenCalledTimes(1);
  });
});
