/**
 * La lista de quien dirige y la del directo son la misma: el tono (revisión,
 * 10/12/2026), y desde el 23/12/2026 también las canciones y el orden. Quitar
 * «Superestrella» en la playlist la quita del directo, y lo que cambia otra
 * persona que dirige se queda guardado.
 */
import { act, renderHook } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useLiveListSync } from '@/hooks/useLiveListSync';
import { repertoriosStore, type Repertorio } from '@/services/repertorios';
import { memoryFiles } from '@/services/catalog/filesTypes';
import type { LiveState } from '@/services/live/protocol';

const song = (filename: string, extra: object = {}) => ({
  category: 'navidad',
  filename,
  title: filename.toUpperCase(),
  ...extra,
});
const liveWith = (files: string[], playing = 'a') =>
  ({
    repertorio: { id: 'r1', name: 'Navidad', items: files.map((f) => song(f)) },
    song: { filename: playing },
    index: files.indexOf(playing),
  }) as unknown as LiveState;

let state: LiveState;
const onChange = jest.fn();
const commit = jest.fn((patch: Partial<LiveState>) => {
  state = { ...state, ...patch };
});
const mount = (master = true) =>
  renderHook(
    ({ seen }: { seen: LiveState }) =>
      useLiveListSync({
        master,
        started: { current: seen },
        seen,
        current: () => state,
        commit,
        onChange,
      }),
    { initialProps: { seen: state } },
  );
const live = () => state.repertorio.items.map((i) => i.filename).join(' ');
const stored = () =>
  repertoriosStore
    .get('r1')!
    .items.map((i) => ('filename' in i ? i.filename : `~${i.title}`))
    .join(' ');
const edit = (fn: (r: Repertorio) => Repertorio) =>
  act(async () => repertoriosStore.update('r1', fn));

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  repertoriosStore.__reset(memoryFiles());
  await repertoriosStore.init();
  repertoriosStore.create({
    id: 'r1',
    name: 'Navidad',
    updatedAt: 1,
    items: [
      song('a'),
      song('super'),
      { type: 'break', title: 'Hucha' },
      song('c'),
    ],
  } as Repertorio);
  state = liveWith(['a', 'super', 'c']);
});

it('el tono nuevo va al directo y a la playlist del coro', async () => {
  await mount();
  expect(commit).not.toHaveBeenCalled();
  await edit((r) => ({
    ...r,
    items: r.items.map((it, i) => (i === 0 ? { ...it, transpose: 2 } : it)),
  }));
  expect(commit).toHaveBeenCalledTimes(1);
  expect(state.repertorio.items[0].transpose).toBe(2);
  expect(onChange).toHaveBeenCalledWith(state.repertorio);
});

it('quitar una canción de la lista la quita del directo', async () => {
  state = liveWith(['a', 'super', 'c'], 'c');
  await mount();
  await edit((r) => ({
    ...r,
    items: r.items.filter((i) => !('filename' in i && i.filename === 'super')),
  }));
  expect(live()).toBe('a c');
  expect(state.index).toBe(1);
  expect(stored()).toBe('a ~Hucha c');
});

it('lo que cambia otra persona que dirige se guarda, con sus pausas', async () => {
  const hook = await mount();
  state = liveWith(['c', 'a', 'nueva']);
  await hook.rerender({ seen: state });
  expect(stored()).toBe('~Hucha c a nueva');
  expect(commit).not.toHaveBeenCalled();
  // Y lo que se quite luego aquí no deshace lo suyo.
  await edit((r) => ({ ...r, items: r.items.slice(0, 2) }));
  expect(live()).toBe('c');
});

it('al empezar no se toca nada, aunque ya fueran distintas', async () => {
  state = liveWith(['a']);
  await mount();
  expect(commit).not.toHaveBeenCalled();
  expect(stored()).toBe('a super ~Hucha c');
});

it('quien no dirige no publica nada', async () => {
  await mount(false);
  await edit((r) => ({ ...r, items: r.items.slice(0, 1) }));
  expect(commit).not.toHaveBeenCalled();
  expect(onChange).not.toHaveBeenCalled();
});
