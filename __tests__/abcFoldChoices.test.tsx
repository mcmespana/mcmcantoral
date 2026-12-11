/**
 * Lo que cada uno despliega o pliega, por canción y partitura, guardado en
 * el aparato «para siempre» (usuario, 10/12/2026). La hoja sale ya así al
 * abrir la canción, pero un toque NO recompone la que se está viendo (sería
 * recargarla entera: ese toque ya está en la hoja).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, renderHook } from '@testing-library/react-native';
import {
  __resetAbcFoldChoices,
  abcFoldChoicesFor,
  rememberAbcFold,
  useAbcFoldedScores,
} from '@/hooks/useAbcFoldChoices';
import { abcBlocks } from '@/utils/abcParts';

// Las preferencias son estado: el mismo objeto de un pintado a otro.
const mockPrefs = { inst: ['cuerda'], scoreInst: [] };
jest.mock('@/contexts/LiveContext', () => ({
  useLive: () => ({ prefs: mockPrefs }),
}));

const KEY = '@cantoral_abc_fold_v1';
const SONG = [
  '{start_of_abc: Violín · Intro}',
  'X:1',
  'K:G',
  'd|]',
  '{end_of_abc}',
  '{start_of_abc: Trompeta · Intro}',
  'X:1',
  'K:G',
  'B|]',
  '{end_of_abc}',
  '[G]Hoy',
].join('\n');
const blocks = abcBlocks(SONG);

beforeEach(async () => {
  await AsyncStorage.removeItem(KEY);
  __resetAbcFoldChoices();
});

it('guarda solo lo que se aparta de lo de serie', () => {
  // El violín despliega la de trompeta (de serie, plegada).
  rememberAbcFold('a.cho', blocks, ['cuerda'], 1, false);
  expect(abcFoldChoicesFor('a.cho')).toEqual({ 'trompeta · intro': false });
  expect(AsyncStorage.setItem).toHaveBeenLastCalledWith(
    KEY,
    JSON.stringify({ 'a.cho': { 'trompeta · intro': false } }),
  );
  // Volver a dejarla como venía la borra: manda otra vez el instrumento.
  rememberAbcFold('a.cho', blocks, ['cuerda'], 1, true);
  expect(abcFoldChoicesFor('a.cho')).toBeUndefined();
});

it('la canción sale como la dejaste, y un toque no recompone la hoja', async () => {
  await AsyncStorage.setItem(
    KEY,
    JSON.stringify({ 'b.cho': { 'trompeta · intro': false } }),
  );
  const hook = await renderHook(
    ({ file }: { file: string }) => useAbcFoldedScores(file, SONG),
    { initialProps: { file: 'b.cho' } },
  );
  await act(async () => {});
  // La de trompeta, abierta como la dejó; la del violín, la suya.
  expect(hook.result.current).toEqual([]);
  const shown = hook.result.current;
  // Pliega la del violín en la hoja: la hoja que se ve no se recompone…
  rememberAbcFold('b.cho', blocks, ['cuerda'], 0, true);
  await hook.rerender({ file: 'b.cho' });
  expect(hook.result.current).toBe(shown);
  // …y la próxima vez que entra, sale plegada.
  await hook.rerender({ file: 'otra.cho' });
  await hook.rerender({ file: 'b.cho' });
  expect(hook.result.current).toEqual([0]);
});
