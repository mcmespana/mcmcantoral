/**
 * «Solo la letra»: sin cabecera, sin barra y sin paneles, la canción ocupa
 * toda la pantalla. Queda esta píldora pequeña en una esquina —por encima
 * del hueco del final de la hoja, sin tapar la letra—: pasar de canción,
 * ▶ desplazar sola la letra, páginas o scroll, y los menús de un toque.
 *
 * Se esconde sola (`useImmersiveChrome`) y vuelve al tocar la hoja, mover el
 * ratón o pulsar una tecla. En directo, para quien dirige NO: es su mando
 * (sin menús no hay otro) y pasar de canción tiene que ser un toque, no dos.
 * Sus botones, a 56 pt. Escondida, el número de página se queda.
 */
import React, { useEffect, useImperativeHandle, useMemo } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { PressableFeedback } from 'heroui-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import GlassSurface from '@/components/ui/GlassSurface';
import { MaterialIcons } from '@/components/ui/icons';
import { AUTO_SCROLL_SPEEDS, type AutoScroller } from '@/hooks/useAutoScroller';
import { useImmersiveChrome } from '@/hooks/useImmersiveChrome';
import { CHROME_MAX_FONT_SCALE } from '@/hooks/useLargeText';
import { useTheme } from '@/hooks/useTheme';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { h } from '@/utils/haptics';

/** Lo que la píldora ocupa abajo (la hoja deja ese hueco al final). */
export function readerPillSpace(live: boolean): number {
  return (live ? TouchTarget.live : TouchTarget.min) + spacing.sm * 2;
}

export interface ReaderPillHandle {
  /** Se ha tocado la hoja: la píldora vuelve. */
  poke: () => void;
}

export interface PagingButton {
  icon: React.ComponentProps<typeof MaterialIcons>['name'];
  label: string;
  onPress: () => void;
}

export default function ReaderPill({
  ref,
  onShowMenus,
  onPrev,
  onNext,
  nextTitle,
  pageLabel,
  live = false,
  nav = true,
  keep = false,
  scroller,
  paging,
}: {
  ref?: React.Ref<ReaderPillHandle>;
  onShowMenus: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  /** En pantallas anchas, el título de la siguiente al lado de ›. */
  nextTitle?: string;
  /** «1 / 2» si la hoja va en páginas. */
  pageLabel?: string;
  /** En directo: botones de 56 pt (controles de directo, `03` §1). */
  live?: boolean;
  /**
   * Hay por dónde pasar (una lista). Una canción suelta no lleva ‹ ›: eran
   * dos botones apagados que no hacían nada, siempre a la vista.
   */
  nav?: boolean;
  /** Siempre a la vista (quien dirige el directo). */
  keep?: boolean;
  /** Desplazamiento automático; su ▶ solo sale si hay letra por debajo. */
  scroller?: AutoScroller;
  /** Páginas o scroll, entera o letra grande (sin él, no hay botón). */
  paging?: PagingButton;
}) {
  const t = useTheme();
  const { shown, poke, style: fade } = useImmersiveChrome();
  useImperativeHandle(ref, () => ({ poke }), [poke]);
  // En la web, también con el ratón o el teclado fuera de la hoja.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const events = ['mousemove', 'mousedown', 'keydown'] as const;
    events.forEach((e) => window.addEventListener(e, poke));
    return () => events.forEach((e) => window.removeEventListener(e, poke));
  }, [poke]);
  const visible = keep || shown;
  const playing = !!scroller?.isPlaying;
  const styles = useMemo(() => createStyles(t), [t]);
  const insets = useSafeAreaInsets();
  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.wrap,
        {
          bottom: Math.max(insets.bottom, spacing.sm),
          right: Math.max(insets.right, spacing.md),
        },
      ]}
    >
      {pageLabel && !visible ? (
        <Text style={[styles.page, styles.pageAlone]}>{pageLabel}</Text>
      ) : null}
      <Animated.View
        style={[styles.pill, !keep && fade]}
        pointerEvents={visible ? 'auto' : 'none'}
        onTouchStart={poke}
      >
        <GlassSurface variant="regular" style={styles.glass} />
        {pageLabel ? <Text style={styles.page}>{pageLabel}</Text> : null}
        {/* En marcha, las velocidades ocupan el sitio de ‹ y de páginas: el
            ⏸ se queda donde estaba el ▶, debajo del dedo. */}
        {playing && scroller ? (
          <>
            <Button
              icon="remove"
              label="Más despacio"
              onPress={
                scroller.speedIndex > 0
                  ? () => scroller.setSpeedIndex(scroller.speedIndex - 1)
                  : undefined
              }
              styles={styles}
              color={t.text}
              live={live}
            />
            <Text
              style={styles.speed}
              maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
              accessibilityLabel={`Velocidad ${scroller.speedIndex + 1} de ${AUTO_SCROLL_SPEEDS.length}`}
            >
              {scroller.speedIndex + 1}
            </Text>
            <Button
              icon="add"
              label="Más deprisa"
              onPress={
                scroller.speedIndex < AUTO_SCROLL_SPEEDS.length - 1
                  ? () => scroller.setSpeedIndex(scroller.speedIndex + 1)
                  : undefined
              }
              styles={styles}
              color={t.text}
              live={live}
            />
          </>
        ) : (
          <>
            {nav ? (
              <Button
                icon="chevron-left"
                label="Canción anterior"
                onPress={onPrev}
                styles={styles}
                color={t.text}
                live={live}
              />
            ) : null}
            {paging ? (
              <Button
                icon={paging.icon}
                label={paging.label}
                onPress={paging.onPress}
                styles={styles}
                color={t.text}
                live={live}
              />
            ) : null}
          </>
        )}
        {scroller && (scroller.canScroll || playing) ? (
          <Button
            icon={playing ? 'pause' : 'play-arrow'}
            label={playing ? 'Parar la letra' : 'Desplazar la letra sola'}
            onPress={scroller.toggle}
            styles={styles}
            color={t.text}
            live={live}
          />
        ) : null}
        <Button
          icon="menu-open"
          label="Mostrar los menús"
          onPress={onShowMenus}
          styles={styles}
          color={t.text}
          live={live}
        />
        {nav ? (
          <Button
            icon="chevron-right"
            label={nextTitle ? `Siguiente: ${nextTitle}` : 'Canción siguiente'}
            text={nextTitle}
            onPress={onNext}
            styles={styles}
            color={t.text}
            live={live}
          />
        ) : null}
      </Animated.View>
    </View>
  );
}

/**
 * Web: tras un clic, el foco se quedaba en el botón y el espacio (▶) lo
 * volvía a pulsar. Quien va con el teclado (`:focus-visible`) lo conserva.
 */
function dropPointerFocus() {
  if (Platform.OS !== 'web') return;
  const el = document.activeElement as HTMLElement | null;
  if (el && !el.matches(':focus-visible')) el.blur();
}

type Styles = ReturnType<typeof createStyles>;

function Button({
  icon,
  label,
  text,
  onPress,
  styles,
  color,
  live,
}: {
  icon: React.ComponentProps<typeof MaterialIcons>['name'];
  label: string;
  text?: string;
  onPress?: () => void;
  styles: Styles;
  color: string;
  live: boolean;
}) {
  return (
    <PressableFeedback
      onPress={() => {
        h.tap();
        onPress?.();
        dropPointerFocus();
      }}
      isDisabled={!onPress}
      style={[
        styles.button,
        live && styles.buttonLive,
        text && styles.withText,
        !onPress && styles.off,
      ]}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <PressableFeedback.Highlight />
      {text ? (
        <Text style={[styles.text, { color }]} numberOfLines={1}>
          {text}
        </Text>
      ) : null}
      <MaterialIcons name={icon} size={24} color={color} />
    </PressableFeedback>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    wrap: { position: 'absolute', zIndex: 20 },
    pill: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: 2,
      borderRadius: radii.pillFull,
      overflow: 'hidden',
    },
    glass: { borderRadius: radii.pillFull },
    page: {
      ...typography.caption,
      fontWeight: '700',
      color: t.textSecondary,
      paddingHorizontal: spacing.sm,
      fontVariant: ['tabular-nums'],
    },
    // La píldora escondida: solo el número, en su sitio y sin vidrio.
    pageAlone: {
      position: 'absolute',
      right: 0,
      bottom: spacing.sm,
    },
    speed: {
      ...typography.subhead,
      fontWeight: '700',
      color: t.text,
      minWidth: spacing.lg,
      textAlign: 'center',
      fontVariant: ['tabular-nums'],
    },
    button: {
      minWidth: TouchTarget.min,
      minHeight: TouchTarget.min,
      borderRadius: radii.pillFull,
      alignItems: 'center',
      justifyContent: 'center',
      flexDirection: 'row',
      overflow: 'hidden',
    },
    buttonLive: { minWidth: TouchTarget.live, minHeight: TouchTarget.live },
    withText: {
      gap: 2,
      paddingLeft: spacing.md,
      paddingRight: spacing.xs,
      maxWidth: 220,
    },
    text: { ...typography.subhead, fontWeight: '600', flexShrink: 1 },
    off: { opacity: 0.35 },
  });
