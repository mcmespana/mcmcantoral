/**
 * Barra inferior de vidrio, contextual por pantalla (T-05: «me cargaría el FAB
 * y que sean unos botones abajo»). Sustituye a la barra de pestañas y al FAB:
 * lo frecuente vive aquí, al alcance del pulgar (`03-diseno-y-flujos.md` §2).
 *
 * Flota sobre el contenido; la pantalla reserva su hueco con
 * `BOTTOM_BAR_SPACE` + el área segura.
 *
 * **Se desliza cuando no cabe** (05/12/2026, el Atril del móvil tenía ya más
 * botones que ancho y los últimos salían cortados): los botones normales van
 * en una tira que se mueve de lado y los `pin` se quedan quietos al final
 * (el «⋯», la consola). Para que se note que hay más, el botón que asoma por
 * un borde se **desvanece** según sale: es la opacidad de cada botón, no una
 * máscara, así que funciona igual sobre el cristal de iOS que sobre la
 * superficie de Android y web. Si cabe todo, no se desliza ni se desvanece
 * nada y los botones se reparten como siempre.
 *
 * Con un botón `grow` («Buscar…», «Siguiente · …» en el iPad) la barra es la
 * de siempre, quieta: `grow` quiere decir «quédate con lo que sobre».
 */
import React, { useEffect, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated';
import { PressableFeedback } from 'heroui-native';
import GlassSurface from '@/components/ui/GlassSurface';
import { MaterialIcons } from '@/components/ui/icons';
import { useTheme } from '@/hooks/useTheme';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { h } from '@/utils/haptics';

/** Alto de la barra (sin área segura): lo que una lista deja libre abajo. */
export const BOTTOM_BAR_SPACE = TouchTarget.min + spacing.md * 2;

/** Hueco de serie entre botones. */
const BASE_GAP = spacing.xs;

/** Opacidad de un botón que ya casi ha salido por el borde. */
const EDGE_OPACITY = 0.12;

export interface BottomBarItem {
  key: string;
  icon: keyof typeof MaterialIcons.glyphMap;
  /** Texto visible (en botones anchos) y etiqueta de accesibilidad. */
  label: string;
  onPress: () => void;
  /** Acción principal: relleno ámbar. */
  primary?: boolean;
  /** Ocupa el ancho que sobre, con el texto visible (p. ej. «Buscar…»). */
  grow?: boolean;
  /** Enseña el texto junto al icono aunque no crezca. */
  showLabel?: boolean;
  disabled?: boolean;
  /** Tamaño de directo (56 pt): guantes y prisa. */
  live?: boolean;
  /** Encendido (un panel abierto): relleno ámbar suave. */
  active?: boolean;
  /** Con `grow`: el texto en tinta plena (p. ej. «Siguiente · …»). */
  strong?: boolean;
  /**
   * Insignia en la esquina del icono («+5», «3»): lo de ESTA pantalla que no
   * está como viene (el tono cambiado, cuántos apuntes). El icono se tiñe de
   * ámbar; la etiqueta de accesibilidad tiene que decirlo con palabras.
   */
  badge?: string;
  /** Quieto al final de la barra aunque el resto se deslice («⋯»). */
  pin?: boolean;
}

/** ¿Hace falta deslizar? (medio punto de tolerancia por el redondeo). */
export function barOverflows(contentWidth: number, viewportWidth: number) {
  return viewportWidth > 0 && contentWidth > viewportWidth + 0.5;
}

/**
 * El hueco entre botones para que, deslizando, se vean `k` enteros y el
 * siguiente asome por la mitad (el «peek» de iOS). `itemsWidth` es lo que
 * miden los botones solos, sin huecos. Nunca menos que `BASE_GAP` ni más del
 * doble del ancho medio (con muy pocos, mejor que se corte).
 */
export function peekGap(itemsWidth: number, count: number, viewport: number) {
  if (count < 2 || viewport <= 0 || itemsWidth <= 0) return BASE_GAP;
  const avg = itemsWidth / count;
  const k = Math.max(1, Math.floor((viewport - avg / 2) / (avg + BASE_GAP)));
  if (k >= count) return BASE_GAP;
  const gap = (viewport - avg / 2 - k * avg) / k;
  return Math.min(Math.max(BASE_GAP, gap), avg * 2);
}

/**
 * La medida nueva de la tira, o la de antes si no ha cambiado de verdad (el
 * mismo hueco y menos de un píxel): así medir no vuelve a pintar en bucle.
 */
export function nextMeasure(
  prev: { w: number; gap: number },
  w: number,
  gap: number,
): { w: number; gap: number } {
  return prev.gap === gap && Math.abs(prev.w - w) < 1 ? prev : { w, gap };
}

/**
 * Opacidad de un botón según cuánto asoma: 1 dentro; baja hasta
 * `EDGE_OPACITY` cuando el 60 % ya ha salido por un borde.
 */
export function edgeOpacity(
  left: number,
  width: number,
  viewport: number,
): number {
  'worklet';
  const fade = Math.max(1, width * 0.6);
  const fromLeft = interpolate(
    left,
    [-fade, 0],
    [EDGE_OPACITY, 1],
    Extrapolation.CLAMP,
  );
  const fromRight = interpolate(
    left + width,
    [viewport, viewport + fade],
    [1, EDGE_OPACITY],
    Extrapolation.CLAMP,
  );
  return Math.min(fromLeft, fromRight);
}

export default function BottomBar({
  items,
  style,
  maxWidth = 640,
}: {
  items: BottomBarItem[];
  style?: ViewStyle;
  /** Ancho máximo de la cápsula (en iPad, más botones a la vista). */
  maxWidth?: number;
}) {
  const insets = useSafeAreaInsets();
  const t = useTheme();
  const scrolls = !items.some((it) => it.grow);
  const flow = scrolls ? items.filter((it) => !it.pin) : items;
  const pinned = scrolls ? items.filter((it) => it.pin) : [];

  // Lo que mide la tira (para saber si desliza) y por dónde va.
  const [viewportW, setViewportW] = useState(0);
  // Lo que mide la tira y con qué hueco se midió (para sacar el ancho de los
  // botones solos, que no cambia al abrir el hueco).
  const [measure, setMeasure] = useState<{ w: number; gap: number }>({
    w: 0,
    gap: BASE_GAP,
  });
  const contentW = measure.w;
  const overflow = scrolls && barOverflows(contentW, viewportW);
  // Al deslizar, el hueco entre botones se abre lo justo para que el último
  // asome por la mitad: si el borde cae justo entre dos, no se nota que hay
  // más (pasaba en el iPhone con 6 botones enteros a la vista).
  // Redondeado y con `nextMeasure`: si no, en web la medida y el hueco se
  // perseguían en décimas de píxel y la barra temblaba sin parar (5/12/2026).
  const flowGap = overflow
    ? Math.round(
        peekGap(
          contentW - (flow.length - 1) * measure.gap,
          flow.length,
          viewportW,
        ),
      )
    : BASE_GAP;
  const scrollX = useSharedValue(0);
  const viewport = useSharedValue(0);
  // El ancho de cada botón de la tira: su posición sale de aquí y del hueco
  // (en web `onLayout` no avisa cuando un botón solo se MUEVE, y al abrir el
  // hueco del «peek» se mueven todos).
  const widths = useSharedValue<number[]>([]);
  const fading = useSharedValue(false);
  useEffect(() => {
    fading.set(overflow);
  }, [fading, overflow]);
  const onScroll = useAnimatedScrollHandler((e) => {
    scrollX.set(e.contentOffset.x);
  });

  const renderItem = (item: BottomBarItem) => (
    <BarButton key={item.key} item={item} t={t} />
  );

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.wrap,
        { paddingBottom: Math.max(insets.bottom, spacing.sm) },
        style,
      ]}
    >
      <View style={[styles.bar, { maxWidth }]}>
        {/* El vidrio es el FONDO de la cápsula (`GlassSurface` pinta con
            `absoluteFill`), no su contenedor: usado como contenedor, en iOS y
            Android la barra se estiraba al hueco del área segura y salía
            pegada abajo, recortada y desde el borde izquierdo (03/12/2026).
            `bottomBar.test` lo vigila. */}
        <GlassSurface variant="regular" style={styles.glass} />
        {scrolls ? (
          <Animated.ScrollView
            horizontal
            style={styles.strip}
            contentContainerStyle={[
              styles.flow,
              { gap: flowGap },
              // Si cabe, la tira ocupa todo y los botones se reparten.
              viewportW > 0 ? { minWidth: viewportW } : null,
            ]}
            showsHorizontalScrollIndicator={false}
            scrollEnabled={overflow}
            bounces={overflow}
            onScroll={onScroll}
            scrollEventThrottle={16}
            onLayout={(e: LayoutChangeEvent) => {
              const w = e.nativeEvent.layout.width;
              viewport.set(w);
              setViewportW(w);
            }}
            onContentSizeChange={(w: number) =>
              setMeasure((prev) => nextMeasure(prev, w, flowGap))
            }
            accessibilityRole="toolbar"
          >
            {flow.map((item, index) => (
              <EdgeFade
                key={item.key}
                index={index}
                gap={flowGap}
                widths={widths}
                scrollX={scrollX}
                viewport={viewport}
                fading={fading}
              >
                {renderItem(item)}
              </EdgeFade>
            ))}
          </Animated.ScrollView>
        ) : (
          flow.map(renderItem)
        )}
        {pinned.length ? (
          <>
            {overflow ? (
              <View
                style={[styles.divider, { backgroundColor: t.separator }]}
              />
            ) : null}
            {pinned.map(renderItem)}
          </>
        ) : null}
      </View>
    </View>
  );
}

/** Un botón de la tira: se desvanece al asomar por un borde. */
function EdgeFade({
  index,
  gap,
  widths,
  scrollX,
  viewport,
  fading,
  children,
}: {
  index: number;
  gap: number;
  widths: SharedValue<number[]>;
  scrollX: SharedValue<number>;
  viewport: SharedValue<number>;
  fading: SharedValue<boolean>;
  children: React.ReactNode;
}) {
  const style = useAnimatedStyle(() => {
    if (!fading.get()) return { opacity: 1 };
    const all = widths.get();
    let x = index * gap;
    for (let i = 0; i < index; i++) x += all[i] ?? 0;
    return {
      opacity: edgeOpacity(x - scrollX.get(), all[index] ?? 0, viewport.get()),
    };
  });
  return (
    <Animated.View
      style={style}
      onLayout={(e) => {
        const next = [...widths.get()];
        next[index] = e.nativeEvent.layout.width;
        widths.set(next);
      }}
    >
      {children}
    </Animated.View>
  );
}

function BarButton({
  item,
  t,
}: {
  item: BottomBarItem;
  t: ReturnType<typeof useTheme>;
}) {
  const size = item.live ? TouchTarget.live : TouchTarget.min;
  const fg = item.primary
    ? t.onAccent
    : item.active || item.badge
      ? t.accentText
      : t.text;
  const muted = item.grow && !item.strong;
  return (
    <PressableFeedback
      isDisabled={item.disabled}
      onPress={() => {
        h.tap();
        item.onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={item.label}
      accessibilityState={
        item.active !== undefined ? { selected: item.active } : undefined
      }
      style={[
        styles.item,
        { minHeight: size, minWidth: size },
        item.grow && styles.grow,
        (item.grow || item.showLabel) && styles.withLabel,
        item.grow && { backgroundColor: t.cardRaised },
        item.active && { backgroundColor: t.accentSoft },
        item.primary && { backgroundColor: t.accent },
        item.disabled && styles.disabled,
      ]}
    >
      <PressableFeedback.Highlight />
      <MaterialIcons
        name={item.icon}
        size={item.live ? 28 : 22}
        color={muted ? t.textMuted : fg}
      />
      {item.grow || item.showLabel ? (
        <Text
          numberOfLines={1}
          style={[
            styles.label,
            { color: muted ? t.textMuted : fg },
            (item.primary || item.strong) && styles.labelStrong,
          ]}
        >
          {item.label}
        </Text>
      ) : null}
      {item.badge ? (
        <View
          pointerEvents="none"
          style={[styles.badge, { backgroundColor: t.accent }]}
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
        >
          <Text
            style={[styles.badgeText, { color: t.onAccent }]}
            numberOfLines={1}
            maxFontSizeMultiplier={1.2}
          >
            {item.badge}
          </Text>
        </View>
      ) : null}
    </PressableFeedback>
  );
}

const styles = StyleSheet.create({
  wrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    gap: spacing.xs,
    padding: spacing.xs,
    borderRadius: radii.pillFull,
    width: '100%',
    overflow: 'hidden',
  },
  glass: {
    borderRadius: radii.pillFull,
  },
  strip: {
    flex: 1,
    // Los botones de los bordes no se cortan contra la cápsula: el borde
    // redondo ya recorta, y así el que asoma se ve desvanecerse.
    borderRadius: radii.pillFull,
  },
  flow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    gap: spacing.xs,
  },
  divider: {
    width: StyleSheet.hairlineWidth * 2,
    height: TouchTarget.min * 0.5,
    borderRadius: radii.pillFull,
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pillFull,
    overflow: 'hidden',
  },
  grow: {
    flex: 1,
    justifyContent: 'flex-start',
  },
  withLabel: {
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
  },
  label: {
    ...typography.subhead,
  },
  labelStrong: {
    fontWeight: '700',
  },
  disabled: {
    opacity: 0.4,
  },
  // Insignia pegada a la esquina del icono, dentro del botón (que recorta su
  // resaltado con `overflow: hidden`).
  badge: {
    position: 'absolute',
    top: 3,
    right: 1,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 5,
    borderRadius: radii.pillFull,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    ...typography.micro,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    lineHeight: 14,
  },
});
