/**
 * «Traer» puede tardar (el código está en la nube). Si se cierra la hoja sin
 * esperar, la playlist llega igual y **se dice**: antes no pasaba nada y se
 * abría sola la siguiente vez que se tocaba «Traer» (revisión, 23/12/2026).
 */
import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { HeroUINativeProvider } from 'heroui-native';
import ImportSheet from '@/components/playlist/ImportSheet';

let mockArrive: (rep: object) => void;
const mockToast = jest.fn();
const mockOpen = jest.fn();
jest.mock('@/contexts/AppToastContext', () => ({
  useToast: () => ({ toast: { show: mockToast } }),
}));
jest.mock('@/hooks/useImportList', () => ({
  useImportList: () => ({
    code: () => new Promise((r) => (mockArrive = r)),
    explain: () => 'No ha salido',
  }),
}));
jest.mock('@/hooks/useMyChoir', () => ({
  useMyChoir: () => ({ choir: null, isHydrated: true }),
}));
jest.mock('@/hooks/useListVocab', () => ({
  useListVocab: () => ({ aOne: 'una playlist', theOne: 'la playlist' }),
}));
jest.mock('@/utils/cantoralNavigation', () => ({
  openCantoral: (...a: unknown[]) => mockOpen(...a),
}));
jest.mock('@/components/playlist/QrScannerModal', () => ({
  __esModule: true,
  default: () => null,
  isQrScanSupported: () => false,
}));
jest.mock('@/components/playlist/ChoirPicker', () => () => null);
jest.mock('@/components/sheet/sheetScroll', () => ({
  __esModule: true,
  default: ({ children }: { children: React.ReactNode }) => children,
}));
/** Como la de verdad: avisa cuando ha terminado de irse. */
jest.mock('@/components/BottomSheet', () => {
  const { useEffect, useRef } = jest.requireActual('react');
  return function Sheet({
    visible,
    children,
    onCloseComplete,
  }: {
    visible: boolean;
    children: React.ReactNode;
    onCloseComplete: () => void;
  }) {
    const was = useRef(visible);
    useEffect(() => {
      if (was.current && !visible) onCloseComplete();
      was.current = visible;
    });
    return visible ? children : null;
  };
});

const REP = { id: 'r9', name: 'Misa del coro', items: [] };
const onClose = jest.fn();
const sheet = (visible: boolean) => (
  <HeroUINativeProvider>
    <ImportSheet visible={visible} onClose={onClose} />
  </HeroUINativeProvider>
);
const askForCode = async () => {
  await render(sheet(true));
  await fireEvent.changeText(
    screen.getByLabelText(/^Código de la playlist/),
    '1234',
  );
  await fireEvent.press(screen.getByLabelText('Traer la de ese código'));
};
beforeEach(() => jest.clearAllMocks());

it('al llegar, se cierra la hoja y se abre la playlist', async () => {
  await askForCode();
  await act(async () => mockArrive(REP));
  expect(onClose).toHaveBeenCalledTimes(1);
  await screen.rerender(sheet(false));
  expect(mockOpen).toHaveBeenCalledWith('Repertorio', { id: 'r9' });
  expect(mockToast).not.toHaveBeenCalled();
});

it('con la hoja ya cerrada, lo dice y no se abre sola', async () => {
  await askForCode();
  await screen.rerender(sheet(false));
  await act(async () => mockArrive(REP));
  expect(mockOpen).not.toHaveBeenCalled();
  expect(mockToast.mock.calls[0][0].label).toBe('«Misa del coro» ya está aquí');
  // Ni la próxima vez que se abra y se cierre «Traer».
  await screen.rerender(sheet(true));
  await screen.rerender(sheet(false));
  expect(mockOpen).not.toHaveBeenCalled();
});
