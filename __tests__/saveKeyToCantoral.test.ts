/**
 * «Dejar este tono en el cantoral»: cambia la canción para TODO el mundo, así
 * que lo que se guarda tiene que ser lo que se estaba viendo, solo lo puede
 * tocar quien administra y, si algo falla, no puede parecer que ha ido bien.
 */
import { act, renderHook } from '@testing-library/react-native';
import {
  useSaveKeyToCantoral,
  type SaveKeySong,
} from '@/hooks/useSaveKeyToCantoral';
import type { Repertorio, RepertorioItem } from '@/services/repertorios';

const mockSave = jest.fn();
const mockToast = jest.fn();
const mockConfirm = jest.fn();
let mockAdmin = true;
let mockLive: { role: string | null; free: boolean } = {
  role: null,
  free: false,
};
let mockLists: Repertorio[] = [];

jest.mock('@/services/songEditorService', () => ({
  saveSongEdition: (...a: unknown[]) => mockSave(...a),
  EditorApiError: class extends Error {},
}));
jest.mock('@/services/repertorios', () => ({
  retunedItems: jest.requireActual('@/services/repertorios/model').retunedItems,
  repertoriosStore: {
    getState: () => ({ list: mockLists }),
    update: (id: string, f: (r: Repertorio) => Repertorio) => {
      mockLists = mockLists.map((r) => (r.id === id ? f(r) : r));
    },
  },
}));
jest.mock('@/hooks/useAdminStatus', () => ({
  useAdminStatus: () => ({ isAdmin: mockAdmin }),
}));
jest.mock('@/contexts/LiveContext', () => ({ useLive: () => mockLive }));
jest.mock('@/contexts/AppToastContext', () => ({
  useToast: () => ({ toast: { show: (...a: unknown[]) => mockToast(...a) } }),
}));
jest.mock('@/utils/confirmDialog', () => ({
  confirmAsync: (o: unknown) => mockConfirm(o),
}));
jest.mock('@/utils/logger', () => ({ logger: { warn: jest.fn() } }));
jest.mock('@/utils/haptics', () => ({
  h: { limit: jest.fn(), formSuccess: jest.fn() },
}));

const SONG: SaveKeySong = {
  title: '12. Noche',
  filename: '12.noche.cho',
  category: 'navidad',
  key: 'G',
  content: '{key: G}\n[G]Noche de [D7/F#]paz',
};
const song = (transpose?: number, filename = '12.noche.cho') =>
  ({
    id: `i-${filename}`,
    type: 'song',
    filename,
    transpose,
  }) as unknown as RepertorioItem;
const list = (id: string, items: RepertorioItem[], readOnly = false) =>
  ({ id, items, readOnly }) as unknown as Repertorio;

async function mount(transpose: number, song: SaveKeySong = SONG) {
  const setTranspose = jest.fn();
  const { result } = await renderHook(() =>
    useSaveKeyToCantoral(song, transpose, setTranspose, 'ES'),
  );
  return { result, setTranspose };
}
const labels = () => mockToast.mock.calls.map((c) => c[0].label as string);

beforeEach(() => {
  mockAdmin = true;
  mockLive = { role: null, free: false };
  mockLists = [];
  mockSave.mockReset().mockResolvedValue({ where: 'sent', pushed: true });
  mockToast.mockReset();
  mockConfirm.mockReset().mockResolvedValue(true);
});

describe('quién puede', () => {
  it('quien no administra no tiene el botón', async () => {
    mockAdmin = false;
    expect((await mount(2)).result.current).toBeUndefined();
  });

  it('quien sigue a otro en directo tampoco: vería el tono del maestro, no el suyo', async () => {
    mockLive = { role: 'follower', free: false };
    expect((await mount(2)).result.current).toBeUndefined();
    // Pero si se ha soltado, o dirige, sí.
    mockLive = { role: 'follower', free: true };
    expect((await mount(2)).result.current).toBeDefined();
    mockLive = { role: 'leader', free: false };
    expect((await mount(2)).result.current).toBeDefined();
  });

  it('sin saber qué canción es, no se ofrece', async () => {
    for (const missing of ['filename', 'category', 'content'] as const) {
      const { result } = await mount(2, { ...SONG, [missing]: undefined });
      expect(result.current).toBeUndefined();
    }
  });
});

describe('guardarlo', () => {
  it('guarda los acordes que se veían, con su letra intacta y el tono nuevo', async () => {
    const { result, setTranspose } = await mount(2);
    await act(async () => result.current!.save());
    expect(mockSave).toHaveBeenCalledTimes(1);
    const after = '{key: A}\n[A]Noche de [E7/G#]paz';
    expect(mockSave.mock.calls[0][0]).toMatchObject({
      filename: '12.noche.cho',
      category: 'navidad',
      changes: {
        keyOld: 'G',
        keyNew: 'A',
        contentOld: SONG.content,
        contentNew: after,
      },
      fields: { key: 'A', content: after },
    });
    // El tono nuevo ya es el original: si no, se vería en SI.
    expect(setTranspose).toHaveBeenCalledWith(0);
    expect(labels()[0]).toMatch(/Guardada en LA/);
  });

  it('pregunta antes diciendo de qué tono a cuál, y con un «no» no toca nada', async () => {
    mockConfirm.mockResolvedValue(false);
    const { result, setTranspose } = await mount(-2);
    await act(async () => result.current!.save());
    const asked = JSON.stringify(mockConfirm.mock.calls[0][0]);
    expect(asked).toContain('de SOL a FA');
    expect(mockSave).not.toHaveBeenCalled();
    expect(setTranspose).not.toHaveBeenCalled();
  });

  it('sin red lo dice: aún no lo tiene nadie más', async () => {
    mockSave.mockResolvedValue({ where: 'queued', pushed: false });
    const { result } = await mount(2);
    await act(async () => result.current!.save());
    expect(labels()[0]).toMatch(/en este móvil.*en cuanto haya conexión/);
  });

  it('si el cantoral no lo acepta, se queda como estaba y dice por qué', async () => {
    mockSave.mockRejectedValue(new Error('No eres admin'));
    mockLists = [list('a', [song(2)])];
    const { result, setTranspose } = await mount(2);
    await act(async () => result.current!.save());
    expect(labels()).toEqual(['No eres admin']);
    expect(setTranspose).not.toHaveBeenCalled();
    expect(mockLists[0].items).toEqual([song(2)]);
    expect(result.current!.busy).toBe(false);
  });

  it('un segundo toque mientras guarda no la sube otros dos semitonos', async () => {
    let finish = (_: unknown) => {};
    mockSave.mockReturnValue(new Promise((r) => (finish = r)));
    const { result } = await mount(2);
    await act(async () => result.current!.save());
    expect(result.current!.busy).toBe(true);
    await act(async () => result.current!.save());
    await act(async () => finish({ where: 'sent' }));
    expect(mockSave).toHaveBeenCalledTimes(1);
  });
});

describe('lo que no se sabe transportar', () => {
  it.each([
    ['con partitura', `${SONG.content}\n{start_of_abc}\nK:G\nG\n{end_of_abc}`],
    ['con un acorde en español', '{key: G}\n[G]Hola [la-]todos'],
  ])('%s: avisa y no se guarda a medias', async (_n, content) => {
    const { result } = await mount(2, { ...SONG, content });
    await act(async () => result.current!.save());
    expect(labels()[0]).toMatch(/editor/);
    expect(mockConfirm).not.toHaveBeenCalled();
    expect(mockSave).not.toHaveBeenCalled();
  });

  it('en su propio tono no hay nada que guardar', async () => {
    const { result } = await mount(0);
    await act(async () => result.current!.save());
    expect(mockSave).not.toHaveBeenCalled();
    expect(labels()[0]).toMatch(/ya tiene/);
  });
});

describe('los repertorios de este aparato siguen sonando igual', () => {
  it('SOL +2 pasa a LA +0, y SOL +5 a LA +3; lo ajeno no se toca', async () => {
    mockLists = [
      list('misa', [song(2), song(5, 'otra.cho')]),
      list('ensayo', [song(5)]),
      list('ajeno', [song(2)], true),
    ];
    const { result } = await mount(2);
    await act(async () => result.current!.save());
    const transposes = Object.fromEntries(
      mockLists.map((l) => [
        l.id,
        l.items.map((i) => (i as { transpose?: number }).transpose ?? 0),
      ]),
    );
    expect(transposes).toEqual({ misa: [0, 5], ensayo: [3], ajeno: [2] });
  });
});
