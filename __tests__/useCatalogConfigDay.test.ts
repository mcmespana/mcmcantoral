/**
 * El modo Navidad va por fechas (`songs/cantoralConfig`, `from`/`to`): una app
 * que sigue abierta de un día para otro tiene que entrar y salir de él sola.
 */
import { act, renderHook } from '@testing-library/react-native';
import { useCatalogConfig } from '@/hooks/useCatalog';
import { catalogStore } from '@/services/catalog';

afterEach(() => jest.useRealTimers());

it('el modo cambia al pasar de día sin cerrar la app', async () => {
  jest.useFakeTimers({
    now: new Date(2026, 11, 31, 23, 0),
    doNotFake: ['nextTick', 'setImmediate', 'queueMicrotask'],
  });
  const catalog = {
    v: 1 as const,
    cantoralConfig: {
      updatedAt: 1,
      data: { mode: 'navidad', from: '2026-12-01', to: '2026-12-31' },
    },
  };
  catalogStore.__setForTests(catalog);
  const { result } = await renderHook(() => useCatalogConfig());
  expect(result.current.effectiveMode).toBe('navidad');
  jest.setSystemTime(new Date(2027, 0, 1, 9, 0));
  // Al volver a la app se mira la nube: la misma configuración.
  await act(async () => catalogStore.__setForTests(catalog));
  expect(result.current.effectiveMode).toBe('normal');
});
