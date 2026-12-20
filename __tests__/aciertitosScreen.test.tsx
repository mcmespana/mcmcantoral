/**
 * La pantalla de aciertitos monta con la lista, apunta uno (con fiesta) y la
 * carita grande suelta la fiesta gorda cada `MEGA_EVERY` toques.
 */
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import AciertitosScreen from '@/screens/AciertitosScreen';
import { MEGA_EVERY } from '@/components/aciertitos/Faces';
import { h } from '@/utils/haptics';

const mockActions = {
  apuntar: jest.fn(),
  corregir: jest.fn(),
  moverDeAño: jest.fn(),
  borrar: jest.fn(),
};
const mockList = [
  {
    id: 'a1',
    year: new Date().getFullYear(),
    text: 'La iglesia, revisada',
    sticker: '🦄',
    at: 1,
    order: 2,
  },
  {
    id: 'a2',
    year: new Date().getFullYear(),
    text: 'Cero cables de menos',
    sticker: '🍕',
    by: 'DP',
    at: 1,
    order: 1,
  },
];

jest.mock('@/hooks/useAciertitos', () => ({
  useAciertitos: () => ({ list: mockList, synced: true, actions: mockActions }),
}));
// La puerta del área técnica, abierta.
jest.mock('@/components/montaje/KeyPrompt', () => ({
  __esModule: true,
  default: ({ children }: { children: React.ReactNode }) => children,
}));
// El menú (hoja del sistema) no pinta nada aquí.
jest.mock('@/components/ContextMenuSheet', () => ({
  __esModule: true,
  default: () => null,
}));
// Una función distinta por cada háptica, para contar cada una por separado.
jest.mock('@/utils/haptics', () => {
  const fns: Record<string, jest.Mock> = {};
  return {
    h: new Proxy({}, { get: (_t, k: string) => (fns[k] ??= jest.fn()) }),
  };
});

beforeEach(() => jest.clearAllMocks());

it('enseña las tarjetas con su pegatina y su texto', async () => {
  await render(<AciertitosScreen />);
  expect(screen.getByText('La iglesia, revisada')).toBeTruthy();
  expect(screen.getByText('Cero cables de menos')).toBeTruthy();
  expect(screen.getByText('🦄')).toBeTruthy();
  expect(screen.getByText('🍕')).toBeTruthy();
  expect(screen.getByLabelText('Carita feliz')).toBeTruthy();
});

it('apuntar uno lo guarda y suelta la fiesta (háptica incluida)', async () => {
  await render(<AciertitosScreen />);
  await fireEvent.press(screen.getByLabelText('Apuntar un aciertito'));
  const input = screen.getByLabelText('Apuntar un aciertito');
  await fireEvent.changeText(input, 'La furgo llegó a la hora');
  await fireEvent(input, 'submitEditing');
  expect(mockActions.apuntar).toHaveBeenCalledWith(
    mockList,
    new Date().getFullYear(),
    'La furgo llegó a la hora',
  );
  expect(h.party).toHaveBeenCalledTimes(1);
});

it('la carita grande: toques chicos y, cada MEGA_EVERY, fiesta gorda', async () => {
  await render(<AciertitosScreen />);
  const face = screen.getByLabelText('Carita feliz');
  for (let i = 1; i < MEGA_EVERY; i++) await fireEvent.press(face);
  expect(h.party).not.toHaveBeenCalled();
  await fireEvent.press(face);
  expect(h.party).toHaveBeenCalledTimes(1);
});
