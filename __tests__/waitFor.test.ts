/**
 * `utils/waitFor.ts`: dirigir un evento la primera vez en iOS (con la nota de
 * «Red local») espera a que aparezca el directo de la wifi del coro antes de
 * decidir; si no, se abría un segundo directo en vez de unirse al que suena.
 */
import { waitFor } from '@/utils/waitFor';

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

it('devuelve lo que aparece mientras espera', async () => {
  let found: string | null = null;
  const p = waitFor(() => found, 6000);
  await jest.advanceTimersByTimeAsync(1000);
  found = 'directo';
  await jest.advanceTimersByTimeAsync(300);
  await expect(p).resolves.toBe('directo');
});

it('si no aparece nada, null al acabar el tiempo', async () => {
  const p = waitFor(() => null, 6000);
  await jest.advanceTimersByTimeAsync(6500);
  await expect(p).resolves.toBeNull();
});

it('si ya está, sin esperar', async () => {
  await expect(waitFor(() => 1, 6000)).resolves.toBe(1);
});
