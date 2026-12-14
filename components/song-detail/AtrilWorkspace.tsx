/**
 * La disposición del Atril (`utils/songWorkspace.ts`): la letra en el centro
 * y, a los lados, la Lista (izquierda) y la Consola (derecha).
 *
 * - **Acoplados** (ancho de sobra): columnas del mismo suelo; la letra se
 *   queda con el resto y se reparte en columnas si caben.
 * - **Flotando** (iPad en vertical, Split View, móvil): cajones que entran
 *   desde su lado encima de un velo; tocar fuera los cierra. La letra no
 *   pierde ni un punto de ancho.
 *
 * Solo coloca: qué panel va abierto lo decide la pantalla.
 */
import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
  SlideInLeft,
  SlideInRight,
  SlideOutLeft,
  SlideOutRight,
  useReducedMotion,
} from 'react-native-reanimated';
import { PressableFeedback } from 'heroui-native';
import { useTheme } from '@/hooks/useTheme';
import { durations, motionEasings } from '@/constants/animations';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { h } from '@/utils/haptics';

// Los cajones entran con la curva de las hojas de iOS y salen deprisa, sin
// arrancar despacio: la curva de serie de Reanimated (ease-in-out) retrasaba
// justo el principio, que es lo que se mira.
const DRAWER_IN = motionEasings.sheet;
const DRAWER_OUT = motionEasings.out;

export default function AtrilWorkspace({
  docked,
  left,
  right,
  onDismiss,
  centerStyle,
  children,
}: {
  docked: boolean;
  /** La Lista, ya montada (o `null` si va cerrada). */
  left: React.ReactNode;
  /** La Consola, ya montada (o `null`). */
  right: React.ReactNode;
  /** Tocar el velo (solo flotando). */
  onDismiss: () => void;
  centerStyle?: StyleProp<ViewStyle>;
  /** La letra. */
  children: React.ReactNode;
}) {
  const t = useTheme();
  const reducedMotion = useReducedMotion();
  const dockIn = reducedMotion ? undefined : FadeIn.duration(durations.quick);
  const floating = !docked && (left || right);

  return (
    <>
      <View style={styles.row}>
        {docked && left ? (
          <Animated.View entering={dockIn}>{left}</Animated.View>
        ) : null}
        <View style={[styles.center, centerStyle]}>{children}</View>
        {docked && right ? (
          <Animated.View entering={dockIn}>{right}</Animated.View>
        ) : null}
      </View>
      {floating ? (
        <Animated.View
          entering={FadeIn.duration(durations.quick)}
          exiting={FadeOut.duration(durations.quick)}
          style={[
            StyleSheet.absoluteFill,
            styles.scrim,
            { backgroundColor: t.overlay },
          ]}
        >
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={onDismiss}
            accessibilityRole="button"
            accessibilityLabel="Cerrar el panel"
          />
        </Animated.View>
      ) : null}
      {!docked && left ? (
        <Animated.View
          entering={SlideInLeft.duration(durations.base).easing(DRAWER_IN)}
          exiting={SlideOutLeft.duration(durations.quick).easing(DRAWER_OUT)}
          style={styles.drawerLeft}
        >
          {left}
        </Animated.View>
      ) : null}
      {!docked && right ? (
        <Animated.View
          entering={SlideInRight.duration(durations.base).easing(DRAWER_IN)}
          exiting={SlideOutRight.duration(durations.quick).easing(DRAWER_OUT)}
          style={styles.drawerRight}
        >
          {right}
        </Animated.View>
      ) : null}
    </>
  );
}

/**
 * «1 / 2» arriba a la derecha cuando la hoja va en páginas; tocarlo pasa
 * de página (como tocar la hoja, las flechas o el pedal) y, en la última,
 * vuelve a la primera (para volver a empezar sin deslizar hacia atrás).
 */
export function PageBadge({
  page,
  count,
  top,
  onPress,
}: {
  page: number;
  count: number;
  top: number;
  onPress: () => void;
}) {
  const t = useTheme();
  return (
    <PressableFeedback
      onPress={() => {
        h.tap();
        onPress();
      }}
      style={[styles.pageBadge, { top, backgroundColor: t.card }]}
      // Se ve de 32 pt (no tapa letra) y se toca de 44.
      hitSlop={PAGE_BADGE_SLOP}
      accessibilityRole="button"
      accessibilityLabel={`Página ${page + 1} de ${count}. ${
        page >= count - 1 ? 'Toca para volver a la primera' : 'Toca para pasar'
      }`}
    >
      <PressableFeedback.Highlight />
      <Text style={[styles.pageBadgeText, { color: t.textSecondary }]}>
        {page + 1} / {count}
      </Text>
    </PressableFeedback>
  );
}

const PAGE_BADGE_H = 32;
const PAGE_BADGE_SLOP = {
  top: (TouchTarget.min - PAGE_BADGE_H) / 2,
  bottom: (TouchTarget.min - PAGE_BADGE_H) / 2,
  left: spacing.xs,
  right: spacing.xs,
};

const styles = StyleSheet.create({
  row: { flex: 1, flexDirection: 'row' },
  center: { flex: 1, minWidth: 0, overflow: 'hidden' },
  scrim: { zIndex: 30 },
  drawerLeft: { position: 'absolute', top: 0, bottom: 0, left: 0, zIndex: 31 },
  drawerRight: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: 0,
    zIndex: 31,
  },
  pageBadge: {
    position: 'absolute',
    right: spacing.md,
    minHeight: PAGE_BADGE_H,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pillFull,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    zIndex: 5,
  },
  pageBadgeText: {
    ...typography.caption,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
});
