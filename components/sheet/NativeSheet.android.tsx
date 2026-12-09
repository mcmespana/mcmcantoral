/**
 * Hoja de abajo **del sistema** en Android: la `ModalBottomSheet` de Material
 * 3 (Jetpack Compose, vía `@expo/ui`), con su asa, su arrastre, su alto
 * ajustado al contenido, el atrás del sistema y el toque fuera. El contenido
 * es React Native de siempre (`SheetBody` dentro de un `RNHostView`).
 *
 * `onCloseComplete` llega cuando la animación de salida ha terminado
 * (`hide()` resuelve), que es cuando se puede abrir otra cosa.
 */
import React, { useContext, useEffect, useRef } from 'react';
import { StyleSheet } from 'react-native';
import { requireOptionalNativeModule } from 'expo';
import type { BottomSheetProps } from '@/components/BottomSheet';
import SheetBody from '@/components/sheet/SheetBody';
import {
  InsideNativeSheet,
  useNativeSheetLifecycle,
} from '@/components/sheet/useNativeSheetLifecycle';
import { Colors, UIColors } from '@/constants/colors';
import { useColorScheme } from '@/hooks/useColorScheme';
import { logger } from '@/utils/logger';

type Compose = typeof import('@expo/ui/jetpack-compose');
type SheetRef = import('@expo/ui/jetpack-compose').ModalBottomSheetRef;

// Carga perezosa: en una build sin `@expo/ui` (una OTA que llegue antes que
// la build nativa) el módulo falla al importarse.
let ui: Compose | null = null;
export function nativeSheetsAvailable(): boolean {
  if (process.env.NODE_ENV === 'test') return false;
  if (!requireOptionalNativeModule('ExpoUI')) return false;
  // Se carga al arrancar (este módulo lo importa `BottomSheet`), mucho antes
  // de que nadie pueda abrir una hoja.
  import('@expo/ui/jetpack-compose').then(
    (c) => {
      ui = c;
    },
    (e) => logger.warn('Hojas nativas no disponibles', e),
  );
  return true;
}

export default function NativeSheet(props: BottomSheetProps) {
  const { visible, onClose, onCloseComplete, height } = props;
  const nested = useContext(InsideNativeSheet);
  const scheme = useColorScheme() ?? 'light';
  const bg = Colors[scheme].background;
  const ref = useRef<SheetRef>(null);
  const { presented, closing, onUserDismiss, onDismissed } =
    useNativeSheetLifecycle({ visible, nested, onClose, onCloseComplete });

  // Cerrada desde la app (botón, acción): animación de salida y, al acabar,
  // fuera del árbol. Si la cerró el usuario, `hide()` resuelve en seguida.
  useEffect(() => {
    if (!closing) return;
    let done = false;
    const end = () => {
      if (done) return;
      done = true;
      onDismissed();
    };
    const p = ref.current?.hide();
    if (p) p.then(end, end);
    else end();
  }, [closing, onDismissed]);

  if (!ui || (!presented && !closing)) return null;
  const { Host, ModalBottomSheet, RNHostView } = ui;

  return (
    // Ocupa el padre para que `removeClippedSubviews` no lo suelte por tener
    // tamaño cero (lo mismo que hace `@expo/ui`).
    <Host style={StyleSheet.absoluteFill} pointerEvents="none">
      <ModalBottomSheet
        ref={ref}
        onDismissRequest={onUserDismiss}
        showDragHandle
        // Abierta del todo a su alto; con `height`, ese alto.
        skipPartiallyExpanded
        containerColor={bg}
        scrimColor={UIColors.modalOverlay}
      >
        <RNHostView matchContents={{ vertical: true }}>
          <InsideNativeSheet.Provider value>
            <SheetBody {...props} height={height} />
          </InsideNativeSheet.Provider>
        </RNHostView>
      </ModalBottomSheet>
    </Host>
  );
}
