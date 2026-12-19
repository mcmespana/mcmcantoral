/** Estilos de `SongFullscreenScreen` (fábrica por tema) y sus medidas. */
import { StyleSheet } from 'react-native';
import { TouchTarget } from '@/constants/theme';
import typography from '@/constants/typography';
import { radii, shadows } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import type { useTheme } from '@/hooks/useTheme';

type Theme = ReturnType<typeof useTheme>;
export type Styles = ReturnType<typeof createStyles>;

export const SIDE_SIZE = TouchTarget.min;
/** Círculo de cada velocidad; con su `hitSlop` llega a los 44 pt. */
export const SEGMENT_SLOP = spacing.xs + 2;
export const SEGMENT_SIZE = TouchTarget.min - SEGMENT_SLOP * 2;
/** Lo que mide «Muy rápido»: así el panel no cambia de ancho al cambiar. */
export const SPEED_LABEL_WIDTH = 72;

export const centered = {
  justifyContent: 'center',
  alignItems: 'center',
} as const;

export const baseStyles = StyleSheet.create({
  container: {
    flex: 1,
  },
  contentWrapper: {
    flex: 1,
  },
});

export const createStyles = (t: Theme) =>
  StyleSheet.create({
    absolute: { position: 'absolute', zIndex: 4 },
    top: { zIndex: 5 },
    round: { borderRadius: radii.pillFull },
    /* Botón de vidrio: la sombra fuera, el recorte dentro. */
    glassShadow: {
      ...shadows.raised,
    },
    glassButton: {
      borderRadius: radii.pillFull,
      overflow: 'hidden',
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: t.separator,
      ...centered,
    },
    /* Anterior / siguiente — abajo a la izquierda */
    navCluster: {
      position: 'absolute',
      flexDirection: 'row',
      alignItems: 'center',
      padding: 2,
      borderRadius: radii.pillFull,
      overflow: 'hidden',
      zIndex: 3,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: t.separator,
    },
    navCount: {
      ...typography.subhead,
      color: t.text,
      fontWeight: '700',
      fontVariant: ['tabular-nums'],
      minWidth: spacing.xl + spacing.md,
      textAlign: 'center',
    },
    followPill: {
      gap: spacing.sm,
      minHeight: TouchTarget.min,
      paddingHorizontal: spacing.md,
      // El nombre de quien dirige puede ser largo: que no cruce la pantalla
      // hasta el play.
      maxWidth: '60%',
    },
    followText: {
      ...typography.subhead,
      color: t.text,
      fontWeight: '600',
      flexShrink: 1,
    },
    /* Panel de velocidades, encima del play */
    speedPanel: {
      position: 'absolute',
      zIndex: 6,
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: SIDE_SIZE,
      paddingLeft: spacing.md,
      paddingRight: spacing.xs + 2,
      borderRadius: radii.pillFull,
      overflow: 'hidden',
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: t.separator,
      gap: spacing.sm,
      transformOrigin: 'bottom right',
    },
    speedHeading: {
      ...typography.footnote,
      color: t.textSecondary,
      fontWeight: '600',
      minWidth: SPEED_LABEL_WIDTH,
      textAlign: 'right',
    },
    // Separadas lo que sobresale su zona de toque: así no se pisan y un
    // dedo entre dos no cae en la de al lado.
    segmentRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SEGMENT_SLOP * 2,
    },
    playNudge: { marginLeft: 2 },
    segment: {
      width: SEGMENT_SIZE,
      height: SEGMENT_SIZE,
      borderRadius: radii.pillFull,
      backgroundColor: t.cardRaised,
      ...centered,
    },
    segmentSelected: {
      backgroundColor: t.text,
    },
    segmentPressed: {
      opacity: 0.7,
    },
    segmentText: {
      ...typography.footnote,
      color: t.textSecondary,
      fontWeight: '700',
      fontVariant: ['tabular-nums'],
    },
    segmentTextSelected: {
      color: t.background,
    },
    /* La velocidad de ahora, sobre el play */
    levelBadge: {
      position: 'absolute',
      top: spacing.xs,
      right: spacing.xs,
      minWidth: spacing.md,
      height: spacing.md,
      borderRadius: radii.pillFull,
      paddingHorizontal: spacing.xs,
      backgroundColor: t.text,
      ...centered,
    },
    levelBadgeText: {
      ...typography.overline,
      color: t.background,
      fontWeight: '800',
      lineHeight: 12,
      fontVariant: ['tabular-nums'],
    },
  });
