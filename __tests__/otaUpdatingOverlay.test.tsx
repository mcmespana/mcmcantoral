/**
 * `OTAUpdatingOverlay`: la pantalla de «un momentín». Lo que importa es la
 * salida: no hay botón de «cerrar y hacer más tarde» hasta `LATER_AFTER_MS`
 * (la recarga suele ir en un par de segundos) y, pasado ese rato, tanto el
 * botón como «atrás» de Android lo cierran. La animación es decorativa.
 */
import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
import OTAUpdatingOverlay, {
  LATER_AFTER_MS,
} from '@/components/OTAUpdatingOverlay';
import { OTA_PHRASES } from '@/utils/otaPhrases';

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

const advance = (ms: number) =>
  act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });

describe('OTAUpdatingOverlay', () => {
  it('enseña una frasecita musical (y nada técnico)', async () => {
    const screen = await render(
      <OTAUpdatingOverlay visible onDismiss={jest.fn()} />,
    );
    const shown = OTA_PHRASES.filter((p) =>
      screen.queryByText(p, { includeHiddenElements: true }),
    );
    expect(shown).toHaveLength(1);
  });

  it('pinta las notas que bailan, fuera del árbol de accesibilidad', async () => {
    const screen = await render(
      <OTAUpdatingOverlay visible onDismiss={jest.fn()} />,
    );
    expect(
      screen.getAllByText(/^[♪♫♬♩]$/, { includeHiddenElements: true }).length,
    ).toBeGreaterThanOrEqual(8);
    expect(screen.queryAllByText(/^[♪♫♬♩]$/)).toHaveLength(0);
  });

  it('antes de los 5 s el botón no se puede tocar', async () => {
    const onDismiss = jest.fn();
    const screen = await render(
      <OTAUpdatingOverlay visible onDismiss={onDismiss} />,
    );
    await advance(LATER_AFTER_MS - 100);

    await fireEvent.press(
      screen.getByText('Cerrar y hacer más tarde', {
        includeHiddenElements: true,
      }),
    );
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('pasados los 5 s, el botón cierra la pantalla', async () => {
    const onDismiss = jest.fn();
    const screen = await render(
      <OTAUpdatingOverlay visible onDismiss={onDismiss} />,
    );
    await advance(LATER_AFTER_MS + 100);

    await fireEvent.press(
      screen.getByText('Cerrar y hacer más tarde', {
        includeHiddenElements: true,
      }),
    );
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('«atrás» de Android solo cierra pasados los 5 s', async () => {
    const onDismiss = jest.fn();
    const screen = await render(
      <OTAUpdatingOverlay visible onDismiss={onDismiss} />,
    );
    const modal = screen.getByTestId('ota-updating-overlay', {
      includeHiddenElements: true,
    });

    await act(async () => modal.props.onRequestClose());
    expect(onDismiss).not.toHaveBeenCalled();

    await advance(LATER_AFTER_MS + 100);
    await act(async () => modal.props.onRequestClose());
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('al volver a aparecer, el contador de 5 s empieza de nuevo', async () => {
    const onDismiss = jest.fn();
    const screen = await render(
      <OTAUpdatingOverlay visible onDismiss={onDismiss} />,
    );
    await advance(LATER_AFTER_MS + 100);
    await screen.rerender(
      <OTAUpdatingOverlay visible={false} onDismiss={onDismiss} />,
    );
    await screen.rerender(<OTAUpdatingOverlay visible onDismiss={onDismiss} />);
    await advance(1000);

    await fireEvent.press(
      screen.getByText('Cerrar y hacer más tarde', {
        includeHiddenElements: true,
      }),
    );
    expect(onDismiss).not.toHaveBeenCalled();
  });
});
