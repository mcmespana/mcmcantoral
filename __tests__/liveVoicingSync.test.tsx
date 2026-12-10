/**
 * Quien dirige cambia el tono de una canción en directo: el repertorio del
 * directo lo copia y, con él, la playlist del coro que leen MCM App y las
 * versiones viejas (revisión, 10/12/2026: allí se quedaba el tono de antes).
 */
import { act, renderHook } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useLiveVoicingSync } from '@/hooks/useLiveVoicingSync';
import { repertoriosStore, type Repertorio } from '@/services/repertorios';
import { memoryFiles } from '@/services/catalog/filesTypes';
import type { LiveState } from '@/services/live/protocol';

const state = {
  repertorio: {
    id: 'r1',
    name: 'Navidad',
    items: [{ category: 'navidad', filename: 'x.cho' }],
  },
} as unknown as LiveState;

beforeEach(async () => {
  await AsyncStorage.clear();
  repertoriosStore.__reset(memoryFiles());
  await repertoriosStore.init();
  repertoriosStore.create({
    id: 'r1',
    name: 'Navidad',
    updatedAt: 1,
    items: [{ category: 'navidad', filename: 'x.cho' }],
  } as Repertorio);
});

it('el tono nuevo va al directo y a la playlist del coro', async () => {
  const commit = jest.fn();
  const onChange = jest.fn();
  await renderHook(() =>
    useLiveVoicingSync(true, { current: state }, () => state, commit, onChange),
  );
  expect(onChange).not.toHaveBeenCalled();
  await act(async () => {
    repertoriosStore.update('r1', (r) => ({
      ...r,
      items: [{ category: 'navidad', filename: 'x.cho', transpose: 2 }],
    }));
  });
  expect(commit).toHaveBeenCalledTimes(1);
  const next = commit.mock.calls[0][0].repertorio;
  expect(next.items[0].transpose).toBe(2);
  expect(onChange).toHaveBeenCalledWith(next);
});

it('quien no dirige no publica nada', async () => {
  const onChange = jest.fn();
  await renderHook(() =>
    useLiveVoicingSync(
      false,
      { current: state },
      () => state,
      jest.fn(),
      onChange,
    ),
  );
  await act(async () => {
    repertoriosStore.update('r1', (r) => ({
      ...r,
      items: [{ category: 'navidad', filename: 'x.cho', transpose: 2 }],
    }));
  });
  expect(onChange).not.toHaveBeenCalled();
});
