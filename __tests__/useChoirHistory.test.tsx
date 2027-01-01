/**
 * `useChoirHistory`: el historial llega tarde (se baja) y tiene que aparecer
 * solo, sin tocar nada.
 */
import { renderHook, waitFor } from '@testing-library/react-native';
import { useChoirHistory } from '@/hooks/useChoirHistory';

const mockFetchChoir = jest.fn();
jest.mock('@/services/choirDirectoryService', () => ({
  fetchChoir: (...a: unknown[]) => mockFetchChoir(...a),
}));
jest.mock('@/services/cloudPlaylistService', () => ({
  fetchCloudPlaylist: jest.fn(),
}));
jest.mock('@/hooks/useMyChoir', () => ({
  useMyChoir: () => ({ choir: { id: 'coro', name: 'Coro' } }),
}));

it('con `always` lo cantado aparece en cuanto se baja, sin el interruptor', async () => {
  mockFetchChoir.mockResolvedValue({
    playlists: {},
    log: [{ at: Date.now() - 1000, code: '1234', songs: ['santo1'] }],
  });
  const off = await renderHook(() => useChoirHistory());
  expect(off.result.current.history).toBeUndefined();
  expect(mockFetchChoir).not.toHaveBeenCalled();

  const { result } = await renderHook(() => useChoirHistory({ always: true }));
  await waitFor(() => expect(result.current.history?.size).toBe(1));
  expect(result.current.history!.get('santo1')!.lastAt).toBeTruthy();
  // Y sigue apagado donde manda el interruptor.
  expect(off.result.current.history).toBeUndefined();
});
