/**
 * El hueco de la capa del directo: en páginas solo crece dentro de la misma
 * canción (cada cambio remaqueta la hoja entera; en un iPad 6/7 tarda más de
 * un segundo y en un directo largo no dejaba pasar de página, 19/12/2026).
 */
import { act, renderHook } from '@testing-library/react-native';
import { useLiveSpace } from '@/hooks/useLiveSpace';

async function setup() {
  return renderHook(({ song }: { song: string }) => useLiveSpace(song), {
    initialProps: { song: 'a.cho' },
  });
}

it('en páginas, un aviso que se va no encoge el hueco', async () => {
  const hook = await setup();
  await act(async () => hook.result.current[1](80, true));
  expect(hook.result.current[0]).toBe(80);
  // Llega un aviso: crece.
  await act(async () => hook.result.current[1](140, true));
  expect(hook.result.current[0]).toBe(140);
  // Se va: se queda (no se remaqueta otra vez).
  await act(async () => hook.result.current[1](80, true));
  expect(hook.result.current[0]).toBe(140);
  // Otra canción: vuelve al alto de verdad.
  await hook.rerender({ song: 'b.cho' });
  await act(async () => {});
  expect(hook.result.current[0]).toBe(80);
});

it('con scroll sigue al alto de la capa, sin hacer caso de 1 px', async () => {
  const hook = await setup();
  await act(async () => hook.result.current[1](140, false));
  await act(async () => hook.result.current[1](80, false));
  expect(hook.result.current[0]).toBe(80);
  const before = hook.result.current[0];
  await act(async () => hook.result.current[1](81, false));
  expect(hook.result.current[0]).toBe(before);
});
