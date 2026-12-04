/**
 * «Si diriges, pasa de sección» (Ajustes → Pedal): el pedal mueve la marca
 * de «estamos aquí» a la sección siguiente/anterior y, en el borde, vuelve a
 * pasar página.
 */
import { act, renderHook } from '@testing-library/react-native';
import { stepCue } from '@/utils/liveSections';
import { useSongPedal } from '@/hooks/useSongPedal';
import type { PedalAction } from '@/utils/pedalKeys';

let mockOnAction: ((a: PedalAction) => void) | null = null;
jest.mock('@/hooks/usePedal', () => ({
  usePedal: ({ onAction }: { onAction: (a: PedalAction) => void }) => {
    mockOnAction = onAction;
    return { relisten: jest.fn() };
  },
}));

const cues = [
  { index: 0, label: 'Estrofa 1' },
  { index: 1, label: 'Estribillo' },
  { index: 3, label: 'Estrofa 2' },
];

describe('stepCue', () => {
  it('sin marca, «siguiente» marca la primera y «anterior» no hace nada', () => {
    expect(stepCue(null, cues, 1)).toEqual(cues[0]);
    expect(stepCue(undefined, cues, -1)).toBeNull();
  });

  it('avanza y retrocede por la lista', () => {
    expect(stepCue(0, cues, 1)).toEqual(cues[1]);
    expect(stepCue(3, cues, -1)).toEqual(cues[1]);
  });

  it('desde una sección sin etiqueta («Aquí»), la de al lado', () => {
    expect(stepCue(2, cues, 1)).toEqual(cues[2]);
    expect(stepCue(2, cues, -1)).toEqual(cues[1]);
  });

  it('en el borde o sin secciones, null (el pedal pasa página)', () => {
    expect(stepCue(3, cues, 1)).toBeNull();
    expect(stepCue(0, cues, -1)).toBeNull();
    expect(stepCue(null, [], 1)).toBeNull();
  });
});

describe('useSongPedal con onStep', () => {
  const setup = async (onStep?: (d: 1 | -1) => boolean) =>
    await renderHook(() =>
      useSongPedal({
        enabled: true,
        onNextSong: jest.fn(),
        onPrevSong: jest.fn(),
        onStep,
      }),
    );

  it('si onStep lo coge, no pasa página', async () => {
    const onStep = jest.fn(() => true);
    const { result } = await setup(onStep);
    await act(async () => mockOnAction?.('next'));
    expect(onStep).toHaveBeenCalledWith(1);
    expect(result.current.pageRequest).toBeNull();
  });

  it('si no (borde o no dirige), pasa página como siempre', async () => {
    const onStep = jest.fn(() => false);
    const { result } = await setup(onStep);
    await act(async () => mockOnAction?.('prev'));
    expect(onStep).toHaveBeenCalledWith(-1);
    expect(result.current.pageRequest?.dir).toBe(-1);
  });
});
