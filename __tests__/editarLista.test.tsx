/**
 * Editar una playlist y ponerla en el evento desde su pantalla
 * (`useListEditor`, `useEventPlace`), con el almacén de verdad.
 *
 * Si esto se rompe: «Deshacer» se lleva lo que añadió otra persona, vaciar la
 * tuya vacía la del coro o la del evento, o quitarla del evento falla y la
 * app cree que ya no está.
 */
import { act, renderHook } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEventPlace } from '@/hooks/useEventPlace';
import { useListEditor } from '@/hooks/useListEditor';
import { useRepertorios } from '@/hooks/useRepertorios';
import {
  cloudState,
  isSong,
  listSync,
  parsePacks,
  publishedIdOf,
  repertoriosStore,
  type PlaylistLink,
  type Repertorio,
} from '@/services/repertorios';
import { memoryFiles } from '@/services/catalog/filesTypes';
import { FakeRtdb } from './helpers/rtdbFake';

interface Aviso {
  label: string;
  onActionPress?: (o: { hide: () => void }) => void;
}
const mockAvisos: Aviso[] = [];
const mockToast = { toast: { show: (a: Aviso) => mockAvisos.push(a) } };
jest.mock('@/contexts/AppToastContext', () => ({
  useToast: () => mockToast,
}));
const mockConfirma = jest.fn(async (_o: { title: string }) => true);
jest.mock('@/utils/confirmDialog', () => ({
  confirmAsync: (o: { title: string }) => mockConfirma(o),
}));
jest.mock('@/utils/logger', () => ({
  logger: {
    debug: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  },
}));
jest.mock('@/hooks/useAdminStatus', () => ({
  useAdminStatus: () => ({ isAdmin: true }),
}));
const mockConfig = {
  effectiveMode: 'navidad',
  event: { choir: { id: 'coro-evento', name: 'Coro' } },
};
jest.mock('@/hooks/useCantoralConfig', () => ({
  useCantoralConfig: () => mockConfig,
}));
const mockEventos = {
  groups: [{ id: 'villancicos', title: 'Villancicos', editions: [] }],
  current: { eventId: 'villancicos', year: 2026, repertorios: [] },
};
jest.mock('@/hooks/useEventos', () => ({ useEventos: () => mockEventos }));
const mockSongs = {
  x: { songs: ['a', 'b', 'c', 'd'].map((f) => ({ filename: f, key: 'C' })) },
};
let mockPacks: Record<string, unknown> = {};
jest.mock('@/hooks/useCatalog', () => ({
  useCatalogSongs: () => ({ data: mockSongs }),
  useCatalogPacks: () => mockPacks,
}));

const song = (filename: string) => ({
  category: 'x',
  filename,
  title: filename.toUpperCase(),
});
const ENLACE: PlaylistLink = {
  code: '1234',
  choirId: 'coro-mio',
  choirName: 'Mío',
  signature: 's',
  syncedAt: 1,
  owned: true,
  rev: 'r',
};
const PACK = { title: 'Mañana 1', items: ['a', 'b', 'c'].map(song) };
const EN_COROS = 'choirs/coro-evento/repertorios';

const ve = (id: string) =>
  repertoriosStore
    .get(id)!
    .items.map((i) => (isSong(i) ? i.filename : '~'))
    .join(' ');
const deshacer = () =>
  act(async () => mockAvisos.at(-1)!.onActionPress!({ hide: () => {} }));

/** La pantalla de una lista: la tuya o un repertorio de un evento. */
async function pantalla(que: { id?: string; pack?: Repertorio }) {
  const hook = await renderHook(() => {
    const reps = useRepertorios();
    const rep = que.pack ? reps.working(que.pack) : reps.byId(que.id);
    return {
      editor: useListEditor(rep, que.pack, reps),
      evento: useEventPlace(rep, que.pack, reps),
    };
  });
  return {
    haz: async (
      job: (h: typeof hook.result.current) => unknown,
    ): Promise<unknown> => {
      let out: unknown;
      await act(async () => {
        out = await job(hook.result.current);
      });
      return out;
    },
    ahora: () => hook.result.current,
  };
}

let db: FakeRtdb;
beforeEach(async () => {
  await AsyncStorage.clear();
  mockAvisos.length = 0;
  mockConfirma.mockClear();
  mockConfirma.mockResolvedValue(true);
  mockPacks = {};
  db = new FakeRtdb();
  db.install();
  repertoriosStore.__reset(memoryFiles());
  await repertoriosStore.init();
  repertoriosStore.create({
    id: 'mia',
    name: 'Misa',
    updatedAt: 1,
    items: [song('a'), { type: 'break', title: 'Lectura' }, song('b')],
  });
});

describe('deshacer', () => {
  it('devuelve la quitada a su sitio sin llevarse lo añadido después', async () => {
    const p = await pantalla({ id: 'mia' });
    await p.haz((h) => h.editor.removeAt(0));
    expect(ve('mia')).toBe('~ b');
    expect(mockAvisos.at(-1)!.label).toBe('Quitada «A»');
    // Entretanto entra otra (desde el Atril, desde el coro…).
    await p.haz(() =>
      repertoriosStore.update('mia', (r) => ({
        ...r,
        items: [...r.items, song('d')],
      })),
    );
    await deshacer();
    expect(ve('mia')).toBe('a ~ b d');
  });

  it('una pausa también se quita y vuelve', async () => {
    const p = await pantalla({ id: 'mia' });
    await p.haz((h) => h.editor.removeAt(1));
    expect(ve('mia')).toBe('a b');
    await deshacer();
    expect(ve('mia')).toBe('a ~ b');
  });
});

it('añadir la que ya está no la repite', async () => {
  const p = await pantalla({ id: 'mia' });
  const c = { filename: 'c', title: 'C', categoryKey: 'x' };
  await p.haz((h) => h.editor.add(c));
  await p.haz((h) => h.editor.add(c));
  expect(ve('mia')).toBe('a ~ b c');
});

describe('vaciar la que está en el coro y en el evento', () => {
  const published = {
    choirId: 'coro-evento',
    eventId: 'villancicos',
    eventTitle: 'Villancicos',
    year: 2026,
    rev: 'r',
    keys: [],
  };
  beforeEach(() =>
    repertoriosStore.update('mia', (r) => ({ ...r, link: ENLACE, published })),
  );

  it('la suelta de los dos: lo que se ponga ahora no pisa lo de nadie', async () => {
    const p = await pantalla({ id: 'mia' });
    await p.haz((h) => h.editor.clear());
    expect(repertoriosStore.get('mia')).toMatchObject({
      items: [],
      link: null,
      published: null,
    });
    await p.haz((h) =>
      h.editor.add({ filename: 'c', title: 'C', categoryKey: 'x' }),
    );
    expect(cloudState(repertoriosStore.get('mia')!)).toBe('local');
  });

  it('deshacer la vuelve a enganchar a los suyos', async () => {
    const p = await pantalla({ id: 'mia' });
    await p.haz((h) => h.editor.clear());
    await deshacer();
    expect(ve('mia')).toBe('a ~ b');
    expect(repertoriosStore.get('mia')).toMatchObject({
      link: ENLACE,
      published,
    });
  });

  it('pero no si ya se ha llevado a otro sitio', async () => {
    const p = await pantalla({ id: 'mia' });
    await p.haz((h) => h.editor.clear());
    const otro = { ...ENLACE, code: '9999' };
    await p.haz(() =>
      repertoriosStore.update('mia', (r) => ({
        ...r,
        items: [song('d')],
        link: otro,
      })),
    );
    await deshacer();
    expect(repertoriosStore.get('mia')!.link!.code).toBe('9999');
    expect(ve('mia')).toContain('d');
  });
});

describe('un repertorio de un evento', () => {
  let pack: Repertorio;
  beforeEach(() => {
    mockPacks = { m1: PACK };
    [pack] = parsePacks(mockPacks);
  });
  const copia = () =>
    repertoriosStore.getState().list.find((r) => r.source?.ref === 'm1');

  it('mirarlo no guarda nada; cambiarlo, solo en tu copia', async () => {
    const p = await pantalla({ pack });
    expect(copia()).toBeUndefined();
    await p.haz((h) => h.editor.removeAt(1));
    expect(ve(copia()!.id)).toBe('a c');
    // Ni tu playlist ni lo publicado se enteran.
    expect(ve('mia')).toBe('a ~ b');
    expect(repertoriosStore.getPlaylist()!.id).toBe('mia');
    expect(db.writes).toEqual([]);
    expect(p.ahora().evento.dirty).toBe(true);
  });

  it('«Volver al publicado» pregunta, y si se dice que no, nada', async () => {
    const p = await pantalla({ pack });
    await p.haz((h) => h.editor.removeAt(1));
    mockConfirma.mockResolvedValueOnce(false);
    await p.haz((h) => h.evento.revert());
    expect(ve(copia()!.id)).toBe('a c');
    await p.haz((h) => h.evento.revert());
    expect(ve(copia()!.id)).toBe('a b c');
    expect(p.ahora().evento.dirty).toBe(false);
  });

  it('«Guardar para todos» publica tu copia en el sitio de ese, no en otro', async () => {
    db.put(`${EN_COROS}/otro`, { title: 'Otro' });
    const p = await pantalla({ pack });
    await p.haz((h) => h.editor.removeAt(1));
    await p.haz((h) => h.evento.saveForAll());
    const nube = db.value(EN_COROS) as Record<
      string,
      { title: string; items: { filename: string }[] }
    >;
    expect(Object.keys(nube).sort()).toEqual(['m1', 'otro']);
    expect(nube.m1.title).toBe('Mañana 1');
    expect(nube.m1.items.map((i) => i.filename)).toEqual(['a', 'c']);
    expect(mockAvisos.at(-1)!.label).toBe('Guardado para todos');
  });
});

describe('poner y quitar la tuya del evento', () => {
  const ref = () => publishedIdOf(repertoriosStore.get('mia')!);
  /** Puesta de verdad, como la deja la app. */
  async function puesta() {
    const p = await pantalla({ id: 'mia' });
    await p.haz((h) => h.evento.put());
    return p;
  }

  it('queda en el coro del evento y enlazada a tu playlist', async () => {
    await puesta();
    expect(db.value(`${EN_COROS}/${ref()}`)).toMatchObject({
      title: 'Misa',
      eventId: 'villancicos',
      year: 2026,
    });
    expect(repertoriosStore.get('mia')!.published).toMatchObject({
      choirId: 'coro-evento',
      eventId: 'villancicos',
    });
    expect(mockAvisos.at(-1)!.label).toBe('Ya está en Villancicos 2026');
  });

  it('si la nube lo rechaza se dice que no ha salido', async () => {
    db.failWrite = () => new Error('PERMISSION_DENIED');
    await puesta();
    expect(mockAvisos.at(-1)!.label).toMatch(/No se ha podido publicar/);
    expect(db.value(EN_COROS)).toBeNull();
  });

  it('quitarla la suelta y deja las de los demás y la tuya', async () => {
    const p = await puesta();
    db.put(`${EN_COROS}/otro`, { title: 'Otro' });
    expect(await p.haz((h) => h.evento.takeOut())).toBe(true);
    expect(Object.keys(db.value(EN_COROS) as object)).toEqual(['otro']);
    expect(repertoriosStore.get('mia')!.published).toBeNull();
    expect(ve('mia')).toBe('a ~ b');
  });

  it('sin confirmar no se quita', async () => {
    const p = await puesta();
    mockConfirma.mockResolvedValueOnce(false);
    expect(await p.haz((h) => h.evento.takeOut())).toBe(false);
    expect(db.value(`${EN_COROS}/${ref()}`)).not.toBeNull();
    expect(repertoriosStore.get('mia')!.published).toBeTruthy();
  });

  it('si no se puede quitar, sigue enlazada (sus cambios siguen saliendo)', async () => {
    const p = await puesta();
    db.failWrite = () => new Error('PERMISSION_DENIED');
    expect(await p.haz((h) => h.evento.takeOut())).toBe(false);
    expect(repertoriosStore.get('mia')!.published).toMatchObject({
      eventId: 'villancicos',
    });
    expect(mockAvisos.at(-1)!.label).toBe('No se ha podido quitar');
    expect(listSync.getStatus().get('mia')?.event).toBeUndefined();
  });
});
