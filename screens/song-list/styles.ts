/** Estilos de `SongListScreen` (fábrica por tema, ancho e inset inferior). */
import { Platform, StyleSheet } from 'react-native';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import { SystemGray, themeColors } from '@/constants/colors';
import typography from '@/constants/typography';
import { TAG_LIST_INSET } from '@/screens/song-list/songListData';

export const createStyles = (
  scheme: 'light' | 'dark' | null,
  bottomInset: number = 0,
  isWide: boolean = false,
  maxWidth: number = 9999,
) => {
  const isDark = scheme === 'dark';
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: themeColors(isDark).backgroundSunken,
    },
    // Vacío/error a pantalla completa: centrado, para que en iOS no quede
    // debajo de la cabecera transparente.
    centered: {
      justifyContent: 'center',
    },
    headerButton: {
      padding: 8,
      marginRight: Platform.OS === 'web' ? 8 : 0,
    },
    searchContainer: {
      paddingHorizontal: isWide ? 0 : 16,
      paddingTop: 10,
      paddingBottom: 4,
    },
    searchBox: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: isDark ? SystemGray.dark.gray5 : SystemGray.light.gray5,
      borderRadius: radii.md,
      paddingHorizontal: isWide ? 14 : 10,
      paddingVertical: isWide ? 12 : Platform.OS === 'ios' ? 9 : 7,
      gap: 8,
    },
    searchInput: {
      flex: 1,
      fontSize: isWide ? 17 : 16,
      color: themeColors(isDark).text,
      padding: 0,
      margin: 0,
    },
    countRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: isWide ? 4 : 20,
      paddingTop: 10,
      paddingBottom: 2,
    },
    songCount: {
      ...typography.footnote,
      // Era un gris a mano que se quedaba en 2:1 (claro) y 2,8:1 (oscuro).
      color: themeColors(isDark).textMuted,
      letterSpacing: 0.2,
    },
    legend: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
    },
    legendText: {
      ...typography.micro,
      color: themeColors(isDark).textMuted,
    },
    legendDot: {
      ...typography.micro,
      color: isDark ? '#48484A' : '#D1D1D6',
      marginHorizontal: 1,
    },
    // Modo etiqueta: lista agrupada al estilo de Ajustes de iOS. Cada
    // categoría es una tarjeta con su cabecera ENCIMA, sobre el fondo, no una
    // franja blanca más entre filas blancas (que es lo que había y por lo que
    // no se distinguía dónde acababa un grupo). Es el mismo molde que
    // «Por categoría» en la playlist.
    countRowTag: {
      paddingHorizontal: spacing.xs,
    },
    subChips: {
      gap: spacing.sm,
      paddingHorizontal: spacing.md,
      paddingBottom: spacing.sm,
    },
    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingHorizontal: spacing.xs,
      paddingTop: spacing.lg,
      paddingBottom: spacing.sm,
    },
    sectionHeaderEmoji: {
      ...typography.subhead,
    },
    sectionHeaderText: {
      flex: 1,
      ...typography.subhead,
      fontWeight: '600',
      color: themeColors(isDark).textSecondary,
    },
    sectionHeaderCount: {
      ...typography.footnote,
      fontWeight: '600',
      color: themeColors(isDark).textMuted,
      fontVariant: ['tabular-nums'],
    },
    groupRow: {
      overflow: 'hidden',
      backgroundColor: themeColors(isDark).background,
    },
    groupRowFirst: {
      borderTopLeftRadius: radii.lg,
      borderTopRightRadius: radii.lg,
    },
    groupRowLast: {
      borderBottomLeftRadius: radii.lg,
      borderBottomRightRadius: radii.lg,
    },
    listContent: {
      paddingHorizontal: isWide ? 20 : TAG_LIST_INSET,
      ...(isWide
        ? {
            maxWidth,
            width: '100%',
            alignSelf: 'center',
          }
        : null),
    },
    menuActions: {
      paddingBottom: 8,
    },
    menuAction: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      paddingVertical: 14,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: isDark ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.06)',
    },
    menuActionText: {
      ...typography.body,
      fontWeight: '500',
    },
  });
};
