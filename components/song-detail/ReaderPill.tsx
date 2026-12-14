/**
 * «Solo la letra»: sin cabecera, sin barra y sin paneles, la canción ocupa
 * toda la pantalla. Queda esta píldora pequeña en una esquina —por encima
 * del hueco del final de la hoja, sin tapar la letra— para pasar de canción
 * (o de página) y devolver los menús de un toque. En directo es el mando de
 * quien dirige (sin menús no hay otro): sus botones, a 56 pt.
 */
import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PressableFeedback } from 'heroui-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import GlassSurface from '@/components/ui/GlassSurface';
import { MaterialIcons } from '@/components/ui/icons';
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

export default function ReaderPill({
  onShowMenus,
  onPrev,
  onNext,
  nextTitle,
  pageLabel,
  live = false,
  nav = true,
}: {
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
}) {
  const t = useTheme();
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
      <View style={styles.pill}>
        <GlassSurface variant="regular" style={styles.glass} />
        {pageLabel ? <Text style={styles.page}>{pageLabel}</Text> : null}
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
      </View>
    </View>
  );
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
