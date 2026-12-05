/**
 * Reglas de plataforma del `BottomSheet` compartido (lo usan ~30 hojas).
 *
 *  · Teclado: en Android la hoja no subía nunca (solo se escuchaba
 *    `keyboardWillShow`, que Android no emite), y el teclado tapaba el campo
 *    y el botón de enviar de Feedback, Sugerir canción, login, código de coro…
 *  · Ancho: en web de escritorio y iPad las hojas ocupaban todo el ancho del
 *    monitor. Decisión del usuario (2026-10-16): ~560 px y centradas.
 */
import {
  contentClaimsTouch,
  keyboardShiftDuration,
  sheetWidthFor,
} from '@/components/BottomSheet';
import { keyboardEventsFor } from '@/hooks/useKeyboardVisible';
import { durations } from '@/constants/animations';
import { breakpoints, sheetMaxWidth } from '@/constants/breakpoints';

describe('keyboardEventsFor', () => {
  it('iOS escucha los avisos previos para subir a la vez que el teclado', () => {
    expect(keyboardEventsFor('ios')).toEqual({
      show: 'keyboardWillShow',
      hide: 'keyboardWillHide',
    });
  });

  it('Android escucha los Did*, que son los únicos que emite', () => {
    expect(keyboardEventsFor('android')).toEqual({
      show: 'keyboardDidShow',
      hide: 'keyboardDidHide',
    });
  });

  it('web no mueve la hoja', () => {
    expect(keyboardEventsFor('web')).toBeNull();
  });
});

describe('keyboardShiftDuration', () => {
  it('respeta la duración del teclado de iOS', () => {
    expect(keyboardShiftDuration(250)).toBe(250);
  });

  it('un 0 (Android) o ausente no es un salto seco', () => {
    expect(keyboardShiftDuration(0)).toBe(durations.quick);
    expect(keyboardShiftDuration(undefined)).toBe(durations.quick);
  });
});

describe('sheetWidthFor', () => {
  it('en móvil ocupa todo el ancho (sin ancho fijo)', () => {
    expect(sheetWidthFor(390)).toBeUndefined();
    expect(sheetWidthFor(breakpoints.md - 1)).toBeUndefined();
  });

  it('en pantalla ancha se limita a sheetMaxWidth', () => {
    expect(sheetWidthFor(breakpoints.md)).toBe(sheetMaxWidth);
    expect(sheetWidthFor(1440)).toBe(sheetMaxWidth);
  });
});

describe('contentClaimsTouch', () => {
  // En iOS, un «responder» antepasado de un ScrollView le quita el scroll:
  // Ajustes no bajaba (usuario, 05/12/2026).
  it('en nativo el contenido no se queda el toque (deja hacer scroll)', () => {
    expect(contentClaimsTouch('ios')).toBe(false);
    expect(contentClaimsTouch('android')).toBe(false);
  });

  it('en web sí, para que no caiga al fondo', () => {
    expect(contentClaimsTouch('web')).toBe(true);
  });
});
