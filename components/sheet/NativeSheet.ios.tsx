/**
 * Hoja de abajo **del sistema** en iOS: la `sheet` de SwiftUI (vía
 * `@expo/ui`), con su asa, su arrastre, su alto ajustado al contenido y su
 * cierre al bajarla o tocar fuera. El contenido es React Native de siempre
 * (`SheetBody` dentro de un `RNHostView`).
 *
 * Dos reglas de iOS que se cumplen aquí y no en cada hoja:
 *  · Una hoja cada vez (`sheetQueue`): si otra hermana está en pantalla o
 *    yéndose, esta espera a que se vaya del todo. Así «cierra esta y abre
 *    aquella» funciona sin temporizadores.
 *  · `onCloseComplete` llega cuando UIKit confirma que la hoja se ha ido
 *    (`onDismiss`), que es cuando se puede abrir otra cosa (`Share.share`, otra
 *    hoja, un `Modal`).
 */
import React, { useContext } from 'react';
import { requireOptionalNativeModule } from 'expo';
import type { BottomSheetProps } from '@/components/BottomSheet';
import SheetBody from '@/components/sheet/SheetBody';
import {
  InsideNativeSheet,
  useNativeSheetLifecycle,
} from '@/components/sheet/useNativeSheetLifecycle';
import { Colors } from '@/constants/colors';
import { useColorScheme } from '@/hooks/useColorScheme';
import { logger } from '@/utils/logger';

type SwiftUI = typeof import('@expo/ui/swift-ui');
type Modifiers = typeof import('@expo/ui/swift-ui/modifiers');

// Carga perezosa: en una build sin `@expo/ui` (una OTA que llegue antes que
// la build nativa) estos módulos fallan al importarse. Solo se cargan si el
// módulo nativo está.
let ui: { s: SwiftUI; m: Modifiers } | null = null;
export function nativeSheetsAvailable(): boolean {
  if (process.env.NODE_ENV === 'test') return false;
  if (!requireOptionalNativeModule('ExpoUI')) return false;
  // Se carga al arrancar (este módulo lo importa `BottomSheet`), mucho antes
  // de que nadie pueda abrir una hoja.
  Promise.all([
    import('@expo/ui/swift-ui'),
    import('@expo/ui/swift-ui/modifiers'),
  ]).then(
    ([s, m]) => {
      ui = { s, m };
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
  const { presented, onUserDismiss, onDismissed } = useNativeSheetLifecycle({
    visible,
    nested,
    onClose,
    onCloseComplete,
  });
  if (!ui) return null;
  const { Host, BottomSheet: SUISheet, Group, RNHostView } = ui.s;
  const m = ui.m;

  const sheet = (
    <SUISheet
      isPresented={presented}
      onIsPresentedChange={(p) => {
        if (!p) onUserDismiss();
      }}
      onDismiss={onDismissed}
      fitToContents={height === undefined}
    >
      <Group
        modifiers={[
          m.presentationDragIndicator('visible'),
          m.presentationBackground(bg),
          m.preferredColorScheme(scheme),
          ...(height !== undefined
            ? [m.presentationDetents([{ height }])]
            : []),
        ]}
      >
        <RNHostView matchContents={{ vertical: true }}>
          <InsideNativeSheet.Provider value>
            <SheetBody {...props} />
          </InsideNativeSheet.Provider>
        </RNHostView>
      </Group>
    </SUISheet>
  );

  return (
    <Host
      style={{ position: 'absolute' }}
      pointerEvents="none"
      colorScheme={scheme}
    >
      {sheet}
    </Host>
  );
}
