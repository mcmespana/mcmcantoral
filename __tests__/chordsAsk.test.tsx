/**
 * «¿Cantas o tocas?» (22/12/2026: casi todo el que seguía el concierto veía
 * los acordes sin querer): solo a quien sigue, una vez, y con «Solo canto»
 * la hoja se queda sin acordes.
 */
import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { HeroUINativeProvider } from 'heroui-native';
import ChordsAsk, { useChordsAsk } from '@/components/live/ChordsAsk';
import { DEFAULT_LIVE_PREFS, type LivePrefs } from '@/contexts/LiveContext';

let mockRole = 'follower';
let mockPrefs: LivePrefs;
const mockSetPrefs = jest.fn((patch: Partial<LivePrefs>) => {
  mockPrefs = { ...mockPrefs, ...patch };
});
jest.mock('@/contexts/LiveContext', () => {
  const actual = jest.requireActual('@/contexts/LiveContext');
  return {
    ...actual,
    useLive: () => ({
      role: mockRole,
      prefs: mockPrefs,
      setPrefs: mockSetPrefs,
    }),
  };
});
const mockSetSettings = jest.fn();
jest.mock('@/contexts/SettingsContext', () => ({
  useSettings: () => ({
    settings: { chordsVisible: true },
    setSettings: mockSetSettings,
  }),
}));

function Host() {
  return useChordsAsk() ? <ChordsAsk /> : null;
}
const ui = () => (
  <HeroUINativeProvider>
    <Host />
  </HeroUINativeProvider>
);

beforeEach(() => {
  mockRole = 'follower';
  mockPrefs = { ...DEFAULT_LIVE_PREFS };
  mockSetPrefs.mockClear();
  mockSetSettings.mockClear();
});

it('«Solo canto» quita los acordes y no vuelve a preguntar', async () => {
  const { getByLabelText, queryByText, rerender } = await render(ui());
  await fireEvent.press(getByLabelText('Solo canto: sin acordes'));
  expect(mockSetSettings).toHaveBeenCalledWith({ chordsVisible: false });
  expect(mockPrefs).toMatchObject({ instrument: 'voz', chordsAsked: true });
  await rerender(ui());
  expect(queryByText('¿Cantas o tocas?')).toBeNull();
});

it('«Toco» deja los acordes y pregunta qué', async () => {
  const { getByLabelText, getByText } = await render(ui());
  await fireEvent.press(getByLabelText('Toco: con acordes'));
  expect(getByText('¿Qué tocas?')).toBeTruthy();
  await fireEvent.press(getByLabelText('Guitarra'));
  expect(mockSetSettings).toHaveBeenCalledWith({ chordsVisible: true });
  expect(mockPrefs).toMatchObject({ instrument: 'guitarra' });
});

it.each([
  ['a quien dirige', () => (mockRole = 'master')],
  ['fuera del directo', () => (mockRole = 'off')],
  ['a quien ya dijo qué toca', () => (mockPrefs.inst = ['guitarra'])],
  ['a quien la cerró', () => (mockPrefs.chordsAsked = true)],
])('no se pregunta %s', async (_, set) => {
  set();
  const { queryByText } = await render(ui());
  expect(queryByText('¿Cantas o tocas?')).toBeNull();
});
