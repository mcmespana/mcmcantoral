/**
 * Quien sigue con una partitura abierta en grande: si quien dirige pasa a
 * otra canción, se cierra sola (cero toques para quien sigue). Si solo cambia
 * la letra y la partitura sigue ahí, se queda.
 */
import React from 'react';
import { act, renderHook } from '@testing-library/react-native';
import { useAbcParts } from '@/components/song-sheet/useAbcParts';

jest.mock('@/contexts/LiveContext', () => ({
  useLive: () => ({ prefs: { inst: 'trompeta' } }),
}));
jest.mock('@/contexts/SettingsContext', () => ({
  useSettings: () => ({ settings: { notation: 'ES' } }),
}));
jest.mock('@/components/song-sheet/AbcViewer', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('@/utils/haptics', () => ({ h: { tap: jest.fn() } }));

const song = (abc: string, extra = '') =>
  `{title: X}\n{start_of_abc: Trompeta · Intro}\nX:1\nK:G\n${abc} |]\n{end_of_abc}\n${extra}[G]Hoy`;

const isOpen = (r: { current: ReturnType<typeof useAbcParts> }) =>
  (r.current.viewer as React.ReactElement<{ source: unknown }>).props.source !==
  null;

it('otra canción cierra la partitura en grande; la misma con más letra, no', async () => {
  const hook = await renderHook((c: string) => useAbcParts(c), {
    initialProps: song('G2 A2'),
  });
  await act(async () => {
    hook.result.current.onMessage({ type: 'abc-open', index: 0, tr: 0 });
  });
  expect(isOpen(hook.result)).toBe(true);
  await hook.rerender(song('G2 A2', '{comment: nuevo}\n'));
  expect(isOpen(hook.result)).toBe(true);
  await hook.rerender(song('d2 B2'));
  expect(isOpen(hook.result)).toBe(false);
});
