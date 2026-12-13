import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Keyboard,
  Platform,
  ScrollView,
  TextInput,
  View,
  type ScrollViewInstance,
  type ScrollViewProps,
} from 'react-native';
import { keyboardEventsFor } from '@/hooks/useKeyboardVisible';

/** Aire que se deja entre el campo con foco y el teclado. */
export const KEYBOARD_GAP = 16;

/**
 * Cuánto hay que bajar el contenido para que un campo que acaba en
 * `fieldBottom` (coordenadas de ventana) quede `gap` por encima del teclado,
 * que empieza en `keyboardTop`. 0 si ya se ve. Pura, para el test.
 */
export function scrollDeltaForField(
  fieldBottom: number,
  keyboardTop: number,
  gap: number = KEYBOARD_GAP,
): number {
  return Math.max(0, fieldBottom + gap - keyboardTop);
}

/**
 * Un `ScrollView` de **pantalla** (no de hoja) con campos de texto que el
 * teclado no tapa: en las pantallas del área técnica (alta, pruebas, revisar,
 * documentos) algunos campos —las anotaciones al dar de alta un material—
 * quedaban debajo del teclado y no se podían escribir (usuario, 13/12/2026).
 *
 * - **iOS**: `automaticallyAdjustKeyboardInsets`, que sube el contenido y lleva
 *   el campo enfocado a la vista.
 * - **Android** (edge-to-edge: `adjustResize` ya no redimensiona nada): un hueco
 *   del alto del teclado al final del contenido y se desplaza hasta el campo.
 * - **Web**: nada que hacer.
 *
 * Las hojas (`BottomSheet`) tienen lo suyo: `SheetScrollView`.
 */
export default function KeyboardScroll({
  children,
  onScroll,
  keyboardShouldPersistTaps = 'handled',
  keyboardDismissMode,
  ...props
}: ScrollViewProps) {
  const ref = useRef<ScrollViewInstance>(null);
  const offsetY = useRef(0);
  const [kbHeight, setKbHeight] = useState(0);

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const events = keyboardEventsFor('android');
    if (!events) return;
    const show = Keyboard.addListener(
      events.show,
      (e: { endCoordinates: { height: number; screenY?: number } }) => {
        const { height, screenY } = e.endCoordinates;
        setKbHeight(height);
        // Cuando el hueco ya está pintado, lleva el campo a la vista.
        requestAnimationFrame(() => {
          const field = TextInput.State.currentlyFocusedInput?.();
          if (!field) return;
          field.measureInWindow((_x, y, _w, fh) => {
            if (!screenY || screenY <= 0) return;
            const delta = scrollDeltaForField(y + fh, screenY);
            if (delta > 0) {
              ref.current?.scrollTo({
                y: offsetY.current + delta,
                animated: true,
              });
            }
          });
        });
      },
    );
    const hide = Keyboard.addListener(events.hide, () => setKbHeight(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  const handleScroll = useCallback<NonNullable<ScrollViewProps['onScroll']>>(
    (e) => {
      offsetY.current = e.nativeEvent.contentOffset.y;
      onScroll?.(e);
    },
    [onScroll],
  );

  return (
    <ScrollView
      ref={ref}
      automaticallyAdjustKeyboardInsets
      keyboardShouldPersistTaps={keyboardShouldPersistTaps}
      keyboardDismissMode={
        keyboardDismissMode ??
        (Platform.OS === 'ios' ? 'interactive' : 'on-drag')
      }
      scrollEventThrottle={16}
      onScroll={handleScroll}
      {...props}
    >
      {children}
      {kbHeight > 0 ? <View style={{ height: kbHeight }} /> : null}
    </ScrollView>
  );
}
