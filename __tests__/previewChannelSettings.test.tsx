/**
 * «Canal alpha» en Ajustes: el interruptor llama al contexto, el estado se
 * cuenta en castellano y «Reiniciar» solo sale cuando hay algo descargado.
 */
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { HeroUINativeProvider } from 'heroui-native';
import PreviewChannelSettings, {
  statusText,
} from '@/components/PreviewChannelSettings';

let mockWeb: unknown = null;
jest.mock('@/utils/webCatalog', () => ({
  getWebStatus: () => mockWeb,
  subscribeWebStatus: () => () => {},
}));

const mockSetEnabled = jest.fn(() => Promise.resolve());
const mockRestart = jest.fn(() => Promise.resolve());
let mockValue: Record<string, unknown> = {};

jest.mock('@/contexts/PreviewChannelContext', () => ({
  usePreviewChannel: () => mockValue,
}));

function setValue(over: Record<string, unknown> = {}) {
  mockValue = {
    enabled: false,
    hydrated: true,
    status: { kind: 'idle' },
    unsupported: null,
    diagnostics: {
      activeChannel: 'production',
      runtimeVersion: '1.0.0',
      updateId: 'abcdef123',
      isEmbeddedLaunch: false,
    },
    setEnabled: mockSetEnabled,
    restart: mockRestart,
    refreshDiagnostics: jest.fn(),
    ...over,
  };
}

const show = () =>
  render(
    <HeroUINativeProvider>
      <PreviewChannelSettings />
    </HeroUINativeProvider>,
  );

beforeEach(() => {
  jest.clearAllMocks();
  setValue();
});

describe('PreviewChannelSettings', () => {
  it('el interruptor pide el canal alpha', async () => {
    await show();
    fireEvent.press(
      screen.getByLabelText('Recibir las versiones de prueba (canal alpha)'),
    );
    expect(mockSetEnabled).toHaveBeenCalledWith(true);
  });

  it.each([
    [{ ok: true, foto: '348' }, /canciones de Neon, versión 348/],
    [{ ok: false }, /Neon no contesta/],
  ])('dice si las canciones vienen de Neon (%j)', async (web, text) => {
    mockWeb = web;
    await show();
    expect(screen.getByText(text)).toBeTruthy();
    mockWeb = null;
  });

  it('enseña el canal en uso', async () => {
    await show();
    expect(
      screen.getByText(/canal production · runtime 1\.0\.0 · update abcdef1/),
    ).toBeTruthy();
  });

  it('con una OTA descargada ofrece reiniciar', async () => {
    setValue({ enabled: true, status: { kind: 'ready' } });
    await show();
    fireEvent.press(screen.getByLabelText('Reiniciar la app'));
    expect(mockRestart).toHaveBeenCalled();
  });

  it('sin binario compatible no deja tocar y explica por qué', async () => {
    setValue({ unsupported: 'build' });
    await show();
    fireEvent.press(
      screen.getByLabelText('Recibir las versiones de prueba (canal alpha)'),
    );
    expect(mockSetEnabled).not.toHaveBeenCalled();
    expect(screen.getByText(/Hace falta una build nueva/)).toBeTruthy();
  });
});

describe('statusText', () => {
  it('cuenta cada estado', () => {
    expect(statusText({ kind: 'idle' }, false)).toBeNull();
    expect(statusText({ kind: 'up-to-date' }, true)).toMatch(/alpha/);
    expect(statusText({ kind: 'up-to-date' }, false)).toMatch(/de todos/);
    expect(statusText({ kind: 'offline', message: 'x' }, true)).toMatch(
      /Sin conexión/,
    );
    expect(statusText({ kind: 'error', message: 'boom' }, true)).toBe(
      'No se pudo: boom',
    );
  });
});
