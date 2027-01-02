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
 * (el «⋯», la consola). Para que se note que hay más, el hueco entre botones
 * se abre lo justo para que el último **asome por la mitad**, cortado por el
 * borde redondo de la cápsula. Si cabe todo, no se desliza nada y los botones
 * se reparten como siempre.
 *
 * Antes, además, cada botón se desvanecía según salía por un borde; en el
 * iPhone las posiciones salían mal y se apagaban botones enteros que estaban
 * a la vista (vídeo del usuario, 05/12/2026). Fuera: el corte ya lo dice.
 *
 * Con un botón `grow` («Buscar…», «Siguiente · …» en el iPad) la barra es la
 * de siempre, quieta: `grow` quiere decir «quédate con lo que sobre».
 */
import React, { useState } from 'react';
import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PressableFeedback } from 'heroui-native';
import GlassSurface from '@/components/ui/GlassSurface';
import { MaterialIcons } from '@/components/ui/icons';
import { CHROME_MAX_FONT_SCALE } from '@/hooks/useLargeText';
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
  /** Punto rojo de «en directo» (la consola de quien dirige). */
  liveDot?: boolean;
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
  // Una sola acción (con o sin candado al final): se queda con la barra.
  // Centrada en la tira dejaba un hueco vacío a cada lado («Nuevo montaje»
  // flotando y el candado solo en la punta).
  const lone = scrolls && flow.length === 1;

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
  const renderItem = (item: BottomBarItem) => (
    <BarButton key={item.key} item={item} t={t} fill={lone && !item.pin} />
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
      <View
        style={[
          styles.bar,
          { maxWidth },
          // Fuera de iOS (allí el borde lo pone el vidrio) la cápsula es del
          // color de las tarjetas: sin borde, encima de una lista no se veía.
          Platform.OS !== 'ios' && {
            borderWidth: 1,
            borderColor: t.separator,
          },
        ]}
      >
        {/* El vidrio es el FONDO de la cápsula (`GlassSurface` pinta con
            `absoluteFill`), no su contenedor: usado como contenedor, en iOS y
            Android la barra se estiraba al hueco del área segura y salía
            pegada abajo, recortada y desde el borde izquierdo (03/12/2026).
            `bottomBar.test` lo vigila. */}
        <GlassSurface variant="regular" style={styles.glass} />
        {lone ? (
          flow.map(renderItem)
        ) : scrolls ? (
          <ScrollView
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
            onLayout={(e: LayoutChangeEvent) =>
              setViewportW(e.nativeEvent.layout.width)
            }
            onContentSizeChange={(w: number) =>
              setMeasure((prev) => nextMeasure(prev, w, flowGap))
            }
            accessibilityRole="toolbar"
          >
            {flow.map(renderItem)}
          </ScrollView>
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

function BarButton({
  item,
  t,
  fill,
}: {
  item: BottomBarItem;
  t: ReturnType<typeof useTheme>;
  /** La única acción de la barra: ocupa lo que sobra. */
  fill?: boolean;
}) {
  const size = item.live ? TouchTarget.live : TouchTarget.min;
  // La principal sin poder usarse va en gris, no en ámbar a medias: el ámbar
  // desvaído quedaba ocre y seguía llamando.
  const off = item.primary && item.disabled;
  const fg = off
    ? t.textMuted
    : item.primary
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
        fill && styles.fill,
        (item.grow || item.showLabel) && styles.withLabel,
        item.grow && { backgroundColor: t.cardRaised },
        item.active && { backgroundColor: t.accentSoft },
        item.primary && { backgroundColor: off ? t.cardRaised : t.accent },
        item.disabled && !off && styles.disabled,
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
          maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
          style={[
            styles.label,
            { color: muted ? t.textMuted : fg },
            (item.primary || item.strong) && styles.labelStrong,
          ]}
        >
          {item.label}
        </Text>
      ) : null}
      {item.liveDot ? (
        <View
          pointerEvents="none"
          style={[styles.liveDot, { backgroundColor: t.live }]}
        />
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
    // El borde redondo recorta al que asoma: así se ve que hay más.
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
  fill: {
    flex: 1,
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
    // «Tono +2» no cambia de ancho al subir o bajar.
    fontVariant: ['tabular-nums'],
  },
  labelStrong: {
    fontWeight: '700',
  },
  disabled: {
    opacity: 0.4,
  },
  // Insignia pegada a la esquina del icono, dentro del botón (que recorta su
  // resaltado con `overflow: hidden`).
  liveDot: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 10,
    height: 10,
    borderRadius: radii.pillFull,
  },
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
