/**
 * Dos gestos de mitad de una actuación:
 *  - «ir a la canción que suena» (`hooks/useOpenLiveNow`), desde la banda del
 *    directo y desde Inicio: que lleve a ESA canción, y dirigiendo a su sitio
 *    en la lista (la que abre y cierra sale dos veces);
 *  - «vamos por aquí» (`hooks/useLiveCueTap`), con doble toque o con el
 *    pedal: solo lo mueve quien dirige, y solo en la canción que suena.
 *    (Pasar página: `liveCueTurn.test.tsx`.)
 */
import { act, renderHook } from '@testing-library/react-native';
import { useLiveCueTap } from '@/hooks/useLiveCueTap';
import { useOpenLiveNow } from '@/hooks/useOpenLiveNow';
import { sectionsForCue } from '@/utils/liveSections';
import { getSongNavList } from '@/utils/songNavList';

let mockLive: Record<string, unknown> = {};
jest.mock('@/contexts/LiveContext', () => ({ useLive: () => mockLive }));
let mockReps: { list: unknown[]; packs: unknown[] } = { list: [], packs: [] };
jest.mock('@/hooks/useRepertorios', () => ({
  useRepertorios: () => mockReps,
}));
const mockOpenRep = jest.fn();
jest.mock('@/hooks/useOpenRepertorio', () => ({
  useOpenRepertorio: () => mockOpenRep,
}));
const mockOpen = jest.fn();
jest.mock('@/utils/cantoralNavigation', () => ({
  openCantoral: (...a: unknown[]) => mockOpen(...a),
}));
let mockPedal = true;
jest.mock('@/hooks/usePedalSettings', () => ({
  usePedalSettings: () => ({ settings: { sections: mockPedal } }),
}));
jest.mock('@/utils/haptics', () => ({ h: { select: jest.fn() } }));

const setFree = jest.fn();
const cueSection = jest.fn();
const LETRA = [
  '{start_of_verse}',
  '[C]Uno',
  '{end_of_verse}',
  '{start_of_chorus}',
  '[G]Dos',
  '{end_of_chorus}',
].join('\n');
const item = (filename: string) => ({
  category: 'navidad',
  filename,
  title: filename,
});
const LISTA = ['a.cho', 'b.cho', 'a.cho'].map(item);
const suena = (
  filename: string,
  index: number,
  section: number | null = null,
) => ({
  song: { ...item(filename), content: LETRA, transpose: 0 },
  index,
  section,
  repertorio: { id: 'r1', name: 'Ensayo', items: LISTA },
});
const directo = (over: Record<string, unknown>) => {
  mockLive = {
    role: 'master',
    free: false,
    remote: null,
    prefs: { cueOnTurn: false },
    view: { state: null },
    setFree,
    cueSection,
    ...over,
  };
};

beforeEach(() => {
  jest.clearAllMocks();
  mockPedal = true;
  mockReps = { list: [], packs: [] };
});

describe('ir a la canción que suena', () => {
  const toca = async () => {
    const { result } = await renderHook(() => useOpenLiveNow());
    await act(async () => result.current.open());
    return result.current;
  };

  it('quien dirige va a su sitio en la lista: la segunda vez, a la segunda', async () => {
    const rep = { id: 'r1', items: LISTA };
    mockReps = { list: [rep], packs: [] };
    directo({ view: { state: suena('a.cho', 2) } });
    expect((await toca()).canOpen).toBe(true);
    expect(mockOpenRep).toHaveBeenCalledWith(rep, 2);
    expect(mockOpen).not.toHaveBeenCalled();
  });

  it('también con el repertorio de un evento, aunque no sea suyo', async () => {
    const pack = { id: 'r1', items: LISTA };
    mockReps = { list: [], packs: [pack] };
    directo({ view: { state: suena('b.cho', 1) } });
    await toca();
    expect(mockOpenRep).toHaveBeenCalledWith(pack, 1);
  });

  it.each([
    ['no tiene ese repertorio', []],
    ['la canción es de fuera de la lista', [{ id: 'r1', items: [item('z')] }]],
  ])('si %s, abre la canción suelta con su letra', async (_n, list) => {
    mockReps = { list, packs: [] };
    directo({ view: { state: suena('b.cho', -1) } });
    await toca();
    expect(mockOpenRep).not.toHaveBeenCalled();
    expect(mockOpen).toHaveBeenCalledTimes(1);
    expect(mockOpen.mock.calls[0][0]).toBe('SongDetail');
    const abierta = mockOpen.mock.calls[0][1] as { list: string };
    expect(abierta).toMatchObject({ filename: 'b.cho' });
    expect(getSongNavList(abierta.list)).toMatchObject([
      { filename: 'b.cho', content: LETRA },
    ]);
  });

  it('quien sigue va a la del maestro', async () => {
    directo({
      role: 'follower',
      remote: { filename: 'b.cho', content: LETRA, updatedAt: 1, transpose: 0 },
    });
    expect((await toca()).canOpen).toBe(true);
    expect(JSON.stringify(mockOpen.mock.calls)).toContain('b.cho');
    expect(setFree).not.toHaveBeenCalled();
  });

  it('quien iba por libre vuelve a seguir, sin abrir otra pantalla encima', async () => {
    directo({ role: 'follower', free: true, remote: { filename: 'b.cho' } });
    expect((await toca()).canOpen).toBe(true);
    expect(setFree).toHaveBeenCalledWith(false);
    expect(mockOpen).not.toHaveBeenCalled();
  });

  it('sin directo o sin canción no se ofrece ni hace nada', async () => {
    for (const over of [
      { role: 'off', remote: { filename: 'b.cho' } },
      { role: 'follower' },
      { role: 'master', view: { state: { ...suena('a.cho', 0), song: null } } },
    ]) {
      directo(over);
      expect((await toca()).canOpen).toBe(false);
    }
    expect(mockOpen).not.toHaveBeenCalled();
    expect(mockOpenRep).not.toHaveBeenCalled();
    expect(setFree).not.toHaveBeenCalled();
  });
});

describe('«vamos por aquí»', () => {
  const [uno, dos] = sectionsForCue(LETRA);
  const hoja = async (filename = 'a.cho') =>
    (await renderHook(() => useLiveCueTap(filename, LETRA))).result.current;
  const dobleToque = (index: number) => ({
    type: 'live-section-dbltap',
    index,
  });

  it('doble toque marca la sección, y otro en la misma la quita', async () => {
    directo({ view: { state: suena('a.cho', 0) } });
    expect((await hoja()).onMessage(dobleToque(dos.index))).toBe(true);
    expect(cueSection).toHaveBeenLastCalledWith(dos.index, dos.label, 'tap');
    directo({ view: { state: suena('a.cho', 0, dos.index) } });
    (await hoja()).onMessage(dobleToque(dos.index));
    expect(cueSection).toHaveBeenLastCalledWith(null);
  });

  it('el pedal pasa a la siguiente y a la anterior', async () => {
    directo({ view: { state: suena('a.cho', 0, uno.index) } });
    expect((await hoja()).pedalStep(1)).toBe(true);
    expect(cueSection).toHaveBeenLastCalledWith(dos.index, dos.label, 'tap');
    directo({ view: { state: suena('a.cho', 0, dos.index) } });
    expect((await hoja()).pedalStep(-1)).toBe(true);
    expect(cueSection).toHaveBeenLastCalledWith(uno.index, uno.label, 'tap');
  });

  it('en la última, el pedal queda libre para pasar de canción', async () => {
    directo({ view: { state: suena('a.cho', 0, dos.index) } });
    expect((await hoja()).pedalStep(1)).toBe(false);
    expect(cueSection).not.toHaveBeenCalled();
  });

  it('sin esa opción del pedal, el pedal no toca la marca', async () => {
    mockPedal = false;
    directo({ view: { state: suena('a.cho', 0) } });
    expect((await hoja()).pedalStep(1)).toBe(false);
    expect(cueSection).not.toHaveBeenCalled();
  });

  it.each([
    ['quien sigue', { role: 'follower' }, 'a.cho'],
    ['quien va por libre', { free: true }, 'a.cho'],
    ['quien dirige mirando otra canción', {}, 'b.cho'],
  ])('%s no mueve la marca del coro', async (_n, over, abierta) => {
    directo({
      view: { state: suena('a.cho', 0) },
      prefs: { cueOnTurn: true },
      ...over,
    });
    jest.useFakeTimers();
    const h = await hoja(abierta);
    expect(h.on).toBe(false);
    // El mensaje es suyo igualmente: que no lo coja otro como un toque suelto.
    expect(h.onMessage(dobleToque(dos.index))).toBe(true);
    expect(h.onMessage({ type: 'sheet-turn', first: 1 })).toBe(true);
    expect(h.pedalStep(1)).toBe(false);
    jest.runOnlyPendingTimers();
    jest.useRealTimers();
    expect(cueSection).not.toHaveBeenCalled();
  });

  it('los demás mensajes de la hoja no son suyos', async () => {
    directo({ view: { state: suena('a.cho', 0) } });
    const h = await hoja();
    expect(h.onMessage({ type: 'tap' })).toBe(false);
    expect(h.onMessage(null)).toBe(false);
  });
});
