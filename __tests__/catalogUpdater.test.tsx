/**
 * Cómo se entera la app de que hay un cantoral nuevo: Firebase avisa de la
 * última versión y solo entonces se pregunta a la web. Nunca cada rato.
 */
import React from 'react';
import { AppState } from 'react-native';
import { act, render } from '@testing-library/react-native';
import { onValue } from 'firebase/database';
import CatalogUpdater from '@/components/CatalogUpdater';
import { catalogStore } from '@/services/catalog';

jest.mock('@/contexts/AppToastContext', () => ({
  useToast: () => ({ toast: { show: jest.fn() } }),
}));
const mockFlush = jest.fn();
jest.mock('@/services/songEditorService', () => ({
  flushOutboxWhenOnline: () => mockFlush(),
}));

const mockOnValue = onValue as unknown as jest.Mock;

it('escucha con la app delante, baja al avisar y calla en segundo plano', async () => {
  jest.useFakeTimers();
  jest.spyOn(catalogStore, 'init').mockResolvedValue();
  const refresh = jest
    .spyOn(catalogStore, 'refresh')
    .mockResolvedValue({ status: 'unchanged' });
  const checkWeb = jest
    .spyOn(catalogStore, 'checkWeb')
    .mockResolvedValue({ status: 'unchanged' });
  let state: (s: string) => void = () => {};
  jest.spyOn(AppState, 'addEventListener').mockImplementation(((
    _: string,
    cb: (s: string) => void,
  ) => {
    state = cb;
    return { remove: jest.fn() };
  }) as never);
  const off = jest.fn();
  mockOnValue.mockReset().mockReturnValue(off);
  const offOutbox = jest.fn();
  mockFlush.mockReturnValue(offOutbox);

  await render(<CatalogUpdater />);
  await act(async () => jest.advanceTimersByTime(1000));
  expect(refresh).toHaveBeenCalledTimes(1);
  expect(mockOnValue).toHaveBeenCalledTimes(1);
  expect(mockOnValue.mock.calls[0][0]).toEqual({ path: 'songs/version' });

  // Una misa entera sin ediciones: ni una llamada.
  await act(async () => jest.advanceTimersByTime(60 * 60_000));
  expect(checkWeb).not.toHaveBeenCalled();
  expect(refresh).toHaveBeenCalledTimes(1);

  const fire = mockOnValue.mock.calls[0][1];
  fire({ val: () => null });
  expect(checkWeb).not.toHaveBeenCalled();
  fire({ val: () => '345' });
  expect(checkWeb).toHaveBeenCalledWith('345');

  await act(async () => state('background'));
  expect(off).toHaveBeenCalledTimes(1);
  expect(offOutbox).toHaveBeenCalledTimes(1);
  await act(async () => state('active'));
  expect(mockOnValue).toHaveBeenCalledTimes(2);
  expect(mockFlush).toHaveBeenCalledTimes(2);
  jest.useRealTimers();
});
