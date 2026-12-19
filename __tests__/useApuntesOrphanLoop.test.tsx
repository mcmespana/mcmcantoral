/**
 * Un apunte huérfano no debe meter a `useApuntes` en bucle («Maximum update
 * depth exceeded» al abrir el himno, 17/12/2026): se recoloca una vez, se
 * guarda una vez y se queda quieto.
 */
import { renderHook, waitFor } from '@testing-library/react-native';
import { useApuntes } from '@/hooks/useApuntes';
import { apuntesStore, anchorFor, type Apunte } from '@/services/apuntes';

const OLD = '{title: X}\n[Am]Avui cantem sense [F]por\nCantem junts';
const NEW = '{title: X}\n[Am]Avui cantem ja sense [F]por\nOtra cosa del todo';

it('huérfano: se guarda una vez y no hay bucle', async () => {
  const song = { category: 'navidad', filename: 'himno.cho' };
  const orphanLike: Apunte = {
    id: 'a1',
    song,
    ...anchorFor(OLD, 2),
    layer: 'yo',
    kind: 'texto',
    text: 'golpes',
    updatedAt: 1,
  } as Apunte;
  apuntesStore.replace(song, [orphanLike]);
  const spy = jest.spyOn(apuntesStore, 'replace');
  const hook = await renderHook(() => useApuntes(song, NEW));
  await waitFor(() => expect(hook.result.current.notes[0].orphan).toBe(true));
  const calls = spy.mock.calls.length;
  await new Promise((r) => setTimeout(r, 50));
  expect(spy.mock.calls.length).toBe(calls);
  expect(calls).toBeLessThanOrEqual(1);
  spy.mockRestore();
});
