/**
 * La hoja de abajo **del sistema** en iOS y Android, con TrueSheet
 * (`@lodev09/react-native-true-sheet`): en iOS la hoja de UIKit
 * (`UISheetPresentationController`) y en Android la de Material, con
 * contenido React Native de siempre dentro (`SheetBody`).
 *
 * Lo que da el sistema y no hay que hacer a mano: el asa, arrastrarla arriba
 * y abajo (también desde la lista, cuando está arriba del todo:
 * `SheetScrollView`), alto según el contenido, cerrarla al bajarla, tocar
 * fuera o con el atrás de Android, el teclado, y **encadenar hojas**: si se
 * abre una mientras otra se está cerrando, espera a que se vaya; si se abre
 * una mientras otra está abierta, sale encima.
 *
 * Por qué no `@expo/ui` (8/12/2026): su hoja de SwiftUI con contenido React
 * Native no se cerraba arrastrando el contenido, y encadenar dos (toque largo
 * → «Un apunte», «Una partitura») dejaba la app bloqueada.
 */
import React, { useCallback, useEffect, useRef } from 'react';
import { TurboModuleRegistry } from 'react-native';
import type { BottomSheetProps } from '@/components/BottomSheet';
import SheetBody from '@/components/sheet/SheetBody';
import {
  SheetScrollContext,
  type ScrollViewNode,
} from '@/components/sheet/sheetScroll';
import { Colors } from '@/constants/colors';
import { useColorScheme } from '@/hooks/useColorScheme';
import { useResponsiveLayout } from '@/hooks/useResponsiveLayout';
import { logger } from '@/utils/logger';
import { presentWithRetry } from '@/components/sheet/presentWithRetry';

type TrueSheetModule = typeof import('@lodev09/react-native-true-sheet');
type TrueSheetRef = import('@lodev09/react-native-true-sheet').TrueSheet;

// Carga perezosa: una build sin TrueSheet (si le llega una OTA antes que la
// build nativa) usa la hoja de siempre y nunca toca este módulo.
let lib: TrueSheetModule | null = null;

export function nativeSheetsAvailable(): boolean {
  if (process.env.NODE_ENV === 'test') return false;
  if (!TurboModuleRegistry.get('TrueSheetModule')) return false;
  import('@lodev09/react-native-true-sheet').then(
    (m) => {
      lib = m;
    },
    (e) => logger.warn('Hojas nativas no disponibles', e),
  );
  return true;
}

export default function TrueSheetHost(props: BottomSheetProps) {
  const { visible, onClose, onCloseComplete, height } = props;
  const scheme = useColorScheme() ?? 'light';
  const bg = Colors[scheme].background;
  const { height: windowHeight } = useResponsiveLayout();
  const sheet = useRef<TrueSheetRef>(null);
  const scrollRef = useRef<ScrollViewNode | null>(null);
  // ¿Está (o va a estar) en pantalla para el sistema?
  const shown = useRef(false);
  // La cerró la app (no el usuario): al irse no hay que avisar con onClose.
  const closingByApp = useRef(false);
  const visibleRef = useRef(visible);
  const onCloseRef = useRef(onClose);
  const onCompleteRef = useRef(onCloseComplete);
  useEffect(() => {
    visibleRef.current = visible;
    onCloseRef.current = onClose;
    onCompleteRef.current = onCloseComplete;
  });

  useEffect(() => {
    const s = sheet.current;
    if (!s) return;
    let cancelRetry: (() => void) | null = null;
    if (visible && !shown.current) {
      shown.current = true;
      cancelRetry = presentWithRetry({
        present: () => (sheet.current ?? s).present(),
        wanted: () => visibleRef.current,
        onDropped: () => {
          shown.current = false;
        },
        onGiveUp: (e) => {
          shown.current = false;
          logger.warn('No se pudo abrir la hoja', e);
          if (visibleRef.current) onCloseRef.current();
        },
      });
    } else if (!visible && shown.current) {
      closingByApp.current = true;
      s.dismiss().catch((e: unknown) =>
        logger.warn('No se pudo cerrar la hoja', e),
      );
    }
    return () => {
      cancelRetry?.();
    };
  }, [visible]);

  const onDidPresent = useCallback(() => {
    // Se cerró mientras se abría: ahora que está, que se vaya.
    if (!visibleRef.current) sheet.current?.dismiss().catch(() => {});
  }, []);

  const onDidDismiss = useCallback(() => {
    shown.current = false;
    // OJO: NO se suelta `scrollRef` aquí. TrueSheet deja el contenido
    // montado entre aperturas, así que la lista (`SheetScrollView`) solo se
    // registra al montarse; si se borrara al cerrar, la SEGUNDA vez que se
    // abre la hoja no tendría `scrollableRef` y se queda sin alto ni teclado
    // (editar una caja por segunda vez: no salían los campos, 13/12/2026).
    // Si la lista se va de verdad, ella misma suelta el sitio al desmontarse.
    const byApp = closingByApp.current;
    closingByApp.current = false;
    if (!byApp) {
      // La bajó el usuario (o el atrás de Android): avisar al padre.
      if (visibleRef.current) onCloseRef.current();
    } else if (visibleRef.current) {
      // Se volvió a abrir mientras se cerraba: otra vez arriba.
      shown.current = true;
      sheet.current?.present().catch(() => {
        shown.current = false;
      });
    }
    onCompleteRef.current?.();
  }, []);

  if (!lib) return null;
  const { TrueSheet } = lib;

  return (
    <TrueSheet
      ref={sheet}
      detents={
        height !== undefined ? [Math.min(1, height / windowHeight)] : ['auto']
      }
      grabber
      cornerRadius={24}
      backgroundColor={bg}
      scrollableRef={scrollRef}
      onDidPresent={onDidPresent}
      onDidDismiss={onDidDismiss}
    >
      <SheetScrollContext.Provider value={scrollRef}>
        <SheetBody {...props} />
      </SheetScrollContext.Provider>
    </TrueSheet>
  );
}
