/**
 * Estilos de `screens/SelectedSongsScreen.tsx`.
 *
 * Extraídos tal cual (sin tocar ni un valor): eran 250 líneas de las 2.039 de la
 * pantalla, que es la más tocada del repo. Mismo patrón que
 * `components/grupos/gruposStyles.ts` y `components/evaluation/wizardStyles.ts`.
 *
 * Depende del esquema de color y del layout responsive, así que sigue siendo una
 * factoría y la pantalla la memoiza.
 */
import { Palette, TouchTarget } from '@/constants/theme';
import spacing from '@/constants/spacing';
import { StyleSheet } from 'react-native';
import { radii, shadows } from '@/constants/uiStyles';
import typography from '@/constants/typography';

export const createStyles = (
  scheme: 'light' | 'dark' | null,
  isWide: boolean = false,
  maxWidth: number = 9999,
) => {
  const isDark = scheme === 'dark';
  const t = isDark ? Palette.dark : Palette.light;
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: t.backgroundSunken,
    },
    headerActions: {
      flexDirection: 'row',
      alignItems: 'center',
      marginRight: -spacing.xs,
    },
    headerIconBtn: {
      width: TouchTarget.min,
      height: TouchTarget.min,
      borderRadius: radii.pillFull,
      alignItems: 'center',
      justifyContent: 'center',
    },
    summaryRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: spacing.md,
      paddingTop: spacing.md,
      paddingBottom: spacing.xs,
      gap: spacing.sm,
    },
    statusRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      minHeight: TouchTarget.min,
      paddingHorizontal: spacing.md,
    },
    legendRow: {
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.xs,
    },
    // La pista del conmutador: sobre el fondo hundido de esta pantalla, la
    // de serie (hundida en claro) no se distinguía del fondo.
    viewToggleTrack: {
      backgroundColor: isDark ? t.cardRaised : t.separator,
    },
    statusRowPressed: { opacity: 0.6 },
    statusText: {
      flex: 1,
      marginTop: 0,
    },
    statusAction: {
      marginTop: 0,
      textDecorationLine: 'underline',
    },
    viewToggleRow: {
      paddingHorizontal: spacing.md,
      paddingTop: spacing.sm,
      paddingBottom: spacing.sm,
    },
    selectionCount: {
      flexShrink: 1,
      ...typography.subhead,
      fontWeight: '600',
      color: t.textSecondary,
      fontVariant: ['tabular-nums'],
    },
    subInfo: {
      ...typography.footnote,
      color: t.accentText,
      marginTop: 3,
      fontWeight: '600',
    },
    /** Mismo sitio, en tinta: hay cambios que no están subidos. */
    subInfoDirty: {
      color: t.text,
    },
    // 44 de alto; el margen negativo lo come el hueco de la fila.
    clearBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      minHeight: TouchTarget.min,
      marginVertical: -spacing.sm,
      marginRight: -spacing.sm,
      paddingHorizontal: spacing.sm,
      borderRadius: radii.sm,
    },
    clearBtnPressed: {
      backgroundColor: isDark ? t.cardRaised : t.backgroundSunken,
    },
    clearBtnText: {
      ...typography.footnote,
      fontWeight: '600',
      color: t.textSecondary,
    },
    // `paddingBottom` lo pone la pantalla (`useTabBarPaddingBottom`): el
    // hueco de la barra de pestañas flotante depende del safe-area.
    listContentContainer: {
      ...(isWide ? { maxWidth, width: '100%', alignSelf: 'center' } : null),
    },
    categoryContainer: {
      marginTop: 12,
      marginHorizontal: 16,
      // El mismo fondo que las filas (`PlaylistRow`), sobre el hundido.
      backgroundColor: t.background,
      borderRadius: radii.lg,
      overflow: 'hidden',
      ...shadows.card,
    },
    // La etiqueta de sección de la casa (`typography.sectionLabel`), no una
    // versión propia más grande: una por bloque, como en el resto de la app.
    categoryTitle: {
      ...typography.sectionLabel,
      paddingHorizontal: 16,
      paddingTop: 12,
      paddingBottom: 6,
      color: t.textSecondary,
    },
    emptyContainer: {
      flex: 1,
      padding: 20,
      backgroundColor: t.backgroundSunken,
      // Todo arriba, junto: con el mensaje centrado en el hueco y los botones
      // al fondo quedaba media pantalla vacía y el último botón bajo la barra.
      justifyContent: 'flex-start',
      gap: 28,
      ...(isWide ? { maxWidth, width: '100%', alignSelf: 'center' } : null),
    },
    emptyScroll: {
      flex: 1,
      backgroundColor: t.backgroundSunken,
    },
    // Dentro del ScrollView: crece hasta llenar (no `flex: 1`, que no deja
    // hacer scroll con letra grande) y reparte arriba y abajo como antes.
    emptyScrollContent: {
      flex: undefined,
      flexGrow: 1,
    },
    emptySunday: { marginTop: 10 },
    emptyContent: {
      alignItems: 'center',
      paddingHorizontal: 24,
      paddingTop: 12,
    },
    emptyIconContainer: {
      width: 76,
      height: 76,
      borderRadius: radii.full,
      backgroundColor: t.card,
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: 16,
      ...shadows.card,
    },
    emptyTitle: {
      ...typography.h3,
      color: t.text,
      marginBottom: 8,
      textAlign: 'center',
    },
    emptyDescription: {
      ...typography.body,
      color: t.textSecondary,
      textAlign: 'center',
      lineHeight: 22,
    },
    importButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: TouchTarget.min + 6,
      borderRadius: radii.lg,
      backgroundColor: t.card,
      overflow: 'hidden',
      gap: 8,
    },
    importButtonText: {
      ...typography.body,
      fontWeight: '600',
      color: t.text,
    },
  });
};

export type SelectedSongsStyles = ReturnType<typeof createStyles>;
