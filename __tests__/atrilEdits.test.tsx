/**
 * La lista del Atril, la guardada y la del directo, las tres a la vez y con
 * el código de verdad (`useAtrilEdits` + `useStoredList` +
 * `useLiveListSync`). Revisión del 23/12/2026: dirigiendo, abrir en el Atril
 * una lista con una canción que ese aparato no tenía en su cantoral la
 * borraba del directo **y de la guardada**.
 */
import { act, renderHook } from '@testing-library/react-native';
import { useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAtrilEdits } from '@/components/song-detail/useAtrilEdits';
import * as repertorioMeta from '@/utils/repertorioMeta';
import { useLiveListSync } from '@/hooks/useLiveListSync';
import {
  isSong,
  listSync,
  repertoriosStore,
  type Repertorio,
} from '@/services/repertorios';
import { memoryFiles } from '@/services/catalog/filesTypes';
import {
  editedRepertorio,
  replacedRepertorio,
  repertorioToLive,
} from '@/services/live/convert';
import type { LiveState } from '@/services/live/protocol';
import type { SongsData } from '@/utils/filterSongsData';
import {
  getSongNavList,
  type SongNavItem,
  type SongRouteParams,
} from '@/utils/songNavList';

type Toast = {
  label: string;
  onActionPress?: (t: { hide: () => void }) => void;
};
const mockToasts: Toast[] = [];
jest.mock('@/contexts/AppToastContext', () => ({
  useToast: () => ({ toast: { show: (t: Toast) => mockToasts.push(t) } }),
}));
jest.mock('@/contexts/SelectedSongsContext', () => ({
  useSelectedSongs: () => ({
    getSelectedSong: () => undefined,
    getParts: () => undefined,
  }),
}));
jest.mock('@/hooks/useListVocab', () => ({
  useListVocab: () => ({ One: 'Playlist', yours: 'Tus playlists' }),
}));
jest.mock('@/hooks/useCatalog', () => ({
  useCatalogSongs: () => ({ data: undefined }),
  useCatalogPacks: () => undefined,
}));

const song = (filename: string) => ({
  category: 'n',
  filename,
  title: filename.toUpperCase(),
});
/** Lo que tiene este aparato: «rara» no está. */
const catalog = {
  n: {
    songs: ['a', 'b', 'c', 'x', 'y'].map((f) => ({ ...song(f), key: 'C' })),
  },
} as unknown as SongsData;

/** El Atril con `a b c` abiertas y, dirigiendo, con r1 en el directo. */
function useAtril({
  master,
  files = ['a', 'b', 'c'],
  at = 0,
  fromSelection = true,
}: {
  master: boolean;
  files?: string[];
  at?: number;
  fromSelection?: boolean;
}) {
  const [route, setRoute] = useState({
    list: files.map(song) as SongNavItem[],
    at,
  });
  const [seen, setSeen] = useState(
    master
      ? ({
          repertorio: repertorioToLive(repertoriosStore.get('r1')!),
          song: { filename: 'a' },
          index: 0,
        } as unknown as LiveState)
      : null,
  );
  const state = useRef(seen);
  const commit = (patch: Partial<LiveState> | null) => {
    if (!patch || !state.current) return;
    state.current = { ...state.current, ...patch };
    setSeen(state.current);
  };
  const current = () => state.current;
  useLiveListSync({ master, started: state, seen, current, commit });
  const items = seen?.repertorio.items;
  const edits = useAtrilEdits({
    live: {
      role: master ? 'master' : 'none',
      view: { state: seen },
      setRepertorio: (r: LiveState['repertorio']) =>
        commit(replacedRepertorio(state.current!, r)),
      editRepertorio: (e: Parameters<typeof editedRepertorio>[1]) =>
        commit(editedRepertorio(state.current!, e)),
    } as unknown as Parameters<typeof useAtrilEdits>[0]['live'],
    list: route.list,
    pos: { current: route.at, anchor: -1 },
    currentSong: route.list[route.at] ?? route.list[0],
    fromSelection,
    listIsLive:
      items?.map((i) => i.filename).join() ===
      route.list.map((i) => i.filename).join(),
    catalog,
    onRouteParams: (p: Partial<SongRouteParams>) =>
      setRoute((r) => ({
        list: p.list ? getSongNavList(p.list)! : r.list,
        at: Number(p.currentIndex ?? -1),
      })),
  });
  return { ...edits, list: route.list, at: route.at, live: seen?.repertorio };
}

const names = (items: object[] = []) =>
  items.map((i) => ('filename' in i ? i.filename : '~')).join(' ');
const stored = (id = 'r1') => names(repertoriosStore.get(id)!.items);
const outside = (fn: (r: Repertorio) => Repertorio) =>
  act(async () => repertoriosStore.update('r1', fn));
const mount = async (master: boolean, files?: string[], at?: number) => {
  const view = await renderHook(() => useAtril({ master, files, at }));
  await act(async () => {});
  return {
    now: () => view.result.current,
    edit: (e: Parameters<ReturnType<typeof useAtril>['applyEdit']>[0]) =>
      act(async () => void view.result.current.applyEdit(e)),
  };
};
const undoLast = () =>
  act(async () => mockToasts.at(-1)!.onActionPress!({ hide: () => {} }));

beforeEach(async () => {
  mockToasts.length = 0;
  await AsyncStorage.clear();
  repertoriosStore.__reset(memoryFiles());
  await repertoriosStore.init();
  repertoriosStore.create({
    id: 'r1',
    name: 'Navidad',
    updatedAt: 1,
    items: ['a', 'b', 'c'].map(song),
  } as Repertorio);
});

it('lo que se añade en la playlist llega a la lista del Atril', async () => {
  const atril = await mount(false);
  await outside((r) => ({ ...r, items: [...r.items, song('x')] as never }));
  expect(names(atril.now().list)).toBe('a b c x');
  await atril.edit({ t: 'remove', at: 1 });
  expect(names(atril.now().list)).toBe('a c x');
  expect(stored()).toBe('a c x');
});

it('deshacer devuelve la canción a la lista y a la guardada', async () => {
  const atril = await mount(false);
  await atril.edit({ t: 'remove', at: 1 });
  expect(stored()).toBe('a c');
  await undoLast();
  expect(stored()).toBe('a b c');
  expect(names(atril.now().list)).toBe('a b c');
});

describe('dirigiendo', () => {
  it('las tres van a una, también al deshacer y seguir', async () => {
    const atril = await mount(true);
    await atril.edit({ t: 'remove', at: 1 });
    expect(names(atril.now().live?.items)).toBe('a c');
    await undoLast();
    await atril.edit({ t: 'insert', at: 1, item: song('y') as SongNavItem });
    expect(stored()).toBe('a y b c');
    expect(names(atril.now().list)).toBe('a y b c');
    expect(names(atril.now().live?.items)).toBe('a y b c');
  });

  it('una canción que este aparato no tiene no se pierde', async () => {
    await outside((r) => ({
      ...r,
      items: [song('a'), song('b'), song('rara'), song('c')] as never,
    }));
    const atril = await mount(true);
    expect(stored()).toBe('a b rara c');
    expect(names(atril.now().live?.items)).toBe('a b rara c');
    await atril.edit({ t: 'remove', at: 1 });
    expect(stored()).toBe('a rara c');
    expect(names(atril.now().live?.items)).toBe('a rara c');
  });

  it('tras guardar una copia, los cambios van a la copia', async () => {
    const atril = await mount(true);
    await act(async () => atril.now().saveCopy());
    const copy = repertoriosStore.getActive()!;
    expect(copy.name).toBe('Navidad (copia)');
    expect(atril.now().live?.id).toBe(copy.id);
    await atril.edit({ t: 'remove', at: 1 });
    expect(stored('r1')).toBe('a b c');
    expect(stored(copy.id)).toBe('a c');
    expect(names(atril.now().live?.items)).toBe('a c');
  });

  it('vaciar la playlist no deja sin lista a quien sigue', async () => {
    const atril = await mount(true);
    await act(async () =>
      listSync.release('r1', { cloud: true, event: true }, (r) => ({
        ...r,
        items: [],
      })),
    );
    expect(repertoriosStore.get('r1')!.items.filter(isSong)).toHaveLength(0);
    expect(names(atril.now().live?.items)).toBe('a b c');
  });
});

describe('la que abre y cierra un bloque (dos veces en la lista)', () => {
  const twice = ['a', 'b', 'c', 'a'];
  beforeEach(() => {
    repertoriosStore.update('r1', (r) => ({
      ...r,
      items: [
        { ...song('a'), notes: 'abre' },
        song('b'),
        song('c'),
        { ...song('a'), notes: 'cierra' },
      ],
    }));
  });
  const notes = () =>
    repertoriosStore
      .get('r1')!
      .items.map(
        (i) => ('notes' in i && i.notes) || ('filename' in i && i.filename),
      )
      .join(' ');

  it('quitar la que cierra no quita la que abre', async () => {
    const atril = await mount(false, twice);
    await atril.edit({ t: 'remove', at: 3 });
    expect(notes()).toBe('abre b c');
    expect(names(atril.now().list)).toBe('a b c');
  });

  it('mover la que cierra, y meter otra detrás de ella', async () => {
    const atril = await mount(false, twice);
    await atril.edit({ t: 'move', from: 3, to: 2 });
    expect(notes()).toBe('abre b cierra c');
    await atril.edit({ t: 'insert', item: song('x') as SongNavItem, at: 3 });
    expect(notes()).toBe('abre b cierra x c');
    expect(names(atril.now().list)).toBe('a b a x c');
  });

  it('sonando la que cierra, un cambio de fuera no lleva al principio', async () => {
    const atril = await mount(false, twice, 3);
    await outside((r) => ({ ...r, items: [...r.items, song('x')] as never }));
    expect(names(atril.now().list)).toBe('a b c a x');
    expect(atril.now().at).toBe(3);
  });
});

it('una categoría guardada de madrugada lleva la fecha de aquí, no la de UTC', async () => {
  const { result } = await renderHook(() =>
    useAtril({ master: false, fromSelection: false }),
  );
  // 00:30 del 20 en España: en UTC aún es el 19.
  const spies = [
    jest
      .spyOn(Date.prototype, 'toISOString')
      .mockReturnValue('2026-12-19T23:30:00.000Z'),
    jest.spyOn(Date.prototype, 'getFullYear').mockReturnValue(2026),
    jest.spyOn(Date.prototype, 'getMonth').mockReturnValue(11),
    jest.spyOn(Date.prototype, 'getDate').mockReturnValue(20),
  ];
  // `shortDate` lee el día con estos mismos métodos: se mira el que recibe.
  const pedida = jest.spyOn(repertorioMeta, 'shortDate');
  try {
    await act(async () => result.current.saveCopy());
    expect(pedida).toHaveBeenCalledWith('2026-12-20');
  } finally {
    [...spies, pedida].forEach((x) => x.mockRestore());
  }
});
