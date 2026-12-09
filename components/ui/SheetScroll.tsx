import React from 'react';
import {
  useWindowDimensions,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import SheetScrollView from '@/components/sheet/sheetScroll';

/**
 * Lo que ocupa el `BottomSheet` alrededor del contenido: el hueco de arriba
 * (8), el asa (20), la cabecera con el título (48) y el margen de abajo (8),
 * más un poco de aire para que se note que la hoja no llega al borde.
 */
export const SHEET_CHROME = 96;

/** Alto máximo del contenido de una hoja, para que nunca se corte. */
export function sheetScrollMaxHeight(
  windowHeight: number,
  insetTop: number,
  insetBottom: number,
): number {
  return Math.max(160, windowHeight - insetTop - insetBottom - SHEET_CHROME);
}

/**
 * El contenido de una hoja de controles (`BottomSheet`) que puede no caber:
 * «Letra y vista» en un iPad en horizontal, con columnas, tema y estribillo,
 * pasaba del alto de la pantalla y se cortaba por abajo sin poder
 * desplazarlo (usuario, 8/12/2026). Si cabe, se ve igual que antes; si no,
 * se desplaza. Con el teclado abierto manda el hueco que deja la hoja.
 */
export default function SheetScroll({
  contentContainerStyle,
  children,
}: {
  contentContainerStyle?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  return (
    <SheetScrollView
      style={{
        maxHeight: sheetScrollMaxHeight(height, insets.top, insets.bottom),
      }}
      contentContainerStyle={contentContainerStyle}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {children}
    </SheetScrollView>
  );
}
