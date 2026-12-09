/**
 * Lo de dentro de una hoja nativa (`NativeSheet`): la cabecera de siempre
 * (título, botón a la izquierda y a la derecha) y el contenido, con un tope
 * de alto para que lo que no cabe se desplace dentro (su `ScrollView`) en vez
 * de salirse de la pantalla. El asa, el fondo oscurecido, el arrastre y el
 * cierre son del sistema: aquí no hay nada de eso.
 */
import React from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Colors } from '@/constants/colors';
import { useColorScheme } from '@/hooks/useColorScheme';
import { useResponsiveLayout } from '@/hooks/useResponsiveLayout';
import type { BottomSheetProps } from '@/components/BottomSheet';

/**
 * Lo que el sistema ocupa por encima del contenido de la hoja: en iOS el
 * hueco de arriba de la pantalla que la hoja nunca cubre; en Android, el asa
 * de Material (48 dp). Con algo de aire para que se vea que no llega al borde.
 */
export const NATIVE_SHEET_CHROME = Platform.OS === 'android' ? 64 : 24;

/** Alto máximo del contenido de una hoja nativa. */
export function nativeSheetMaxHeight(
  windowHeight: number,
  insetTop: number,
  insetBottom: number,
): number {
  return Math.max(
    160,
    windowHeight - insetTop - insetBottom - NATIVE_SHEET_CHROME,
  );
}

export default function SheetBody({
  children,
  height,
  title,
  headerLeft,
  headerRight,
  paddingHorizontal = 16,
  safeAreaBottom = true,
}: BottomSheetProps) {
  const scheme = useColorScheme();
  const theme = Colors[scheme ?? 'light'];
  const insets = useSafeAreaInsets();
  const { height: windowHeight } = useResponsiveLayout();
  const maxHeight = nativeSheetMaxHeight(
    windowHeight,
    insets.top,
    insets.bottom,
  );
  const hasHeader =
    title !== undefined ||
    headerLeft !== undefined ||
    headerRight !== undefined;

  return (
    // Una hoja nativa es otra ventana: los gestos de gesture-handler de
    // dentro (listas que se reordenan, deslizar…) necesitan su propia raíz.
    <GestureHandlerRootView
      style={[
        styles.root,
        {
          backgroundColor: theme.background,
          maxHeight,
          ...(height !== undefined && { height: Math.min(height, maxHeight) }),
        },
      ]}
    >
      {hasHeader ? (
        <View style={styles.header}>
          {headerLeft ? (
            <View style={styles.headerLeft}>{headerLeft}</View>
          ) : null}
          {title ? (
            <Text
              style={[styles.title, { color: theme.text }]}
              numberOfLines={1}
              accessibilityRole="header"
            >
              {title}
            </Text>
          ) : null}
          {headerRight ? (
            <View style={styles.headerRight}>{headerRight}</View>
          ) : null}
        </View>
      ) : null}
      <View
        style={[
          styles.content,
          {
            paddingHorizontal,
            paddingBottom: safeAreaBottom ? 12 : 0,
            // Sin cabecera, que el contenido no empiece pegado al asa.
            paddingTop: hasHeader ? 0 : Platform.OS === 'ios' ? 22 : 4,
          },
        ]}
      >
        {children}
      </View>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  // `flexGrow: 0` + `flexShrink: 1`: mide lo que su contenido, pero con el
  // tope de `maxHeight` el `ScrollView` de dentro encoge y se desplaza.
  root: { width: '100%', flexGrow: 0, flexShrink: 1 },
  header: {
    height: 48,
    // El asa del sistema va encima: que el título no la toque.
    marginTop: Platform.OS === 'ios' ? 14 : 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 54,
  },
  headerLeft: {
    position: 'absolute',
    left: 16,
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  headerRight: {
    position: 'absolute',
    right: 16,
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    letterSpacing: -0.3,
    textAlign: 'center',
  },
  content: { flexShrink: 1 },
});
