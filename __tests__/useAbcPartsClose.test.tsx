/**
 * Quien sigue con una partitura abierta en grande: si quien dirige pasa a
 * otra canción, se cierra sola (cero toques para quien sigue). Si solo cambia
 * la letra y la partitura sigue ahí, se queda.
 */
import React from 'react';
import { act, renderHook } from '@testing-library/react-native';
import { useAbcParts } from '@/components/song-sheet/useAbcParts';
import { abcFoldChoicesFor } from '@/hooks/useAbcFoldChoices';

jest.mock('@/contexts/LiveContext', () => ({
  useLive: () => ({ prefs: { inst: ['viento'], scoreInst: [] } }),
}));
jest.mock('@/contexts/SettingsContext', () => ({
  useSettings: () => ({ settings: { notation: 'ES' } }),
}));
jest.mock('@/components/song-sheet/AbcViewer', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('@/utils/haptics', () => ({
  h: { tap: jest.fn(), select: jest.fn() },
}));

const song = (abc: string, extra = '') =>
  `{title: X}\n{start_of_abc: Trompeta · Intro}\nX:1\nK:G\n${abc} |]\n{end_of_abc}\n${extra}[G]Hoy`;

const isOpen = (r: { current: ReturnType<typeof useAbcParts> }) =>
  (r.current.viewer as React.ReactElement<{ source: unknown }>).props.source !==
  null;

it('otra canción cierra la partitura en grande; la misma con más letra, no', async () => {
  const hook = await renderHook((c: string) => useAbcParts('x.cho', c), {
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

it('la lupa (también la de antes, `abc-peek`) abre el visor entero y desplegar o plegar se guarda', async () => {
  const hook = await renderHook(() => useAbcParts('y.cho', song('G2 A2')));
  const viewer = () =>
    (hook.result.current.viewer as React.ReactElement<{ source: unknown }>)
      .props.source;
  await act(async () => {
    hook.result.current.onMessage({ type: 'abc-peek', index: 0, tr: 2 });
  });
  expect(viewer()).toEqual(
    expect.objectContaining({ label: 'Trompeta · Intro', tr: 2 }),
  );
  expect(viewer()).not.toHaveProperty('peek');
  expect(hook.result.current.own).toEqual([0]); // toca viento: es suya
  // Quien toca viento pliega la suya: se guarda (no es lo de serie).
  let mine = false;
  await act(async () => {
    mine = hook.result.current.onMessage({
      type: 'abc-fold',
      index: 0,
      folded: true,
    });
  });
  expect(mine).toBe(true);
  expect(abcFoldChoicesFor('y.cho')).toEqual({ 'trompeta · intro': true });
});

type ViewerProps = {
  source: { tr: number; shift?: number; index?: number } | null;
  onClose: (shift: number) => void;
  onSave?: (shift: number) => void;
};

it('lo transportado en grande se queda en el aparato y el admin lo guarda', async () => {
  const onSave = jest.fn();
  const hook = await renderHook(() =>
    useAbcParts('z.cho', song('G2 A2'), undefined, onSave),
  );
  const props = () =>
    (hook.result.current.viewer as React.ReactElement<ViewerProps>).props;
  await act(async () => {
    hook.result.current.onMessage({ type: 'abc-open', index: 0, tr: 2 });
  });
  expect(props().source).toEqual(
    expect.objectContaining({ index: 0, tr: 2, shift: 0 }),
  );
  // Baja 3 y cierra: la hoja la pinta así (`abcShift`).
  await act(async () => props().onClose(-3));
  expect(props().source).toBeNull();
  expect(hook.result.current.sheet.abcShift).toEqual([-3]);
  // Al volver a abrirla (la hoja manda 2 − 3 = −1), el visor sabe las dos cosas.
  await act(async () => {
    hook.result.current.onMessage({ type: 'abc-open', index: 0, tr: -1 });
  });
  expect(props().source).toEqual(expect.objectContaining({ tr: 2, shift: -3 }));
  // El admin la guarda en el cantoral: en el aparato vuelve a su tono.
  await act(async () => props().onSave!(-3));
  expect(onSave).toHaveBeenCalledWith(0, -3);
  expect(props().source).toBeNull();
  expect(hook.result.current.sheet.abcShift).toEqual([0]);
});

it('sin onSave (quien no es admin), el visor no ofrece guardar', async () => {
  const hook = await renderHook(() => useAbcParts('w.cho', song('G2 A2')));
  await act(async () => {
    hook.result.current.onMessage({ type: 'abc-open', index: 0, tr: 0 });
  });
  expect(
    (hook.result.current.viewer as React.ReactElement<ViewerProps>).props
      .onSave,
  ).toBeUndefined();
});
