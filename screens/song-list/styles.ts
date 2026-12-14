/** Estilos de `SongListScreen` (fábrica por tema, ancho e inset inferior). */
import { Platform, StyleSheet } from 'react-native';
import { focusRing, radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import { SystemGray, themeColors } from '@/constants/colors';
import typography from '@/constants/typography';
import {
  LIST_INSET_WIDE,
  TAG_LIST_INSET,
} from '@/screens/song-list/songListData';

export const createStyles = (
  scheme: 'light' | 'dark' | null,
  bottomInset: number = 0,
  isWide: boolean = false,
  maxWidth: number = 9999,
) => {
  const isDark = scheme === 'dark';
  const inset = isWide ? LIST_INSET_WIDE : TAG_LIST_INSET;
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
    // Una sola columna: el buscador, los chips y las tarjetas van de borde a
    // borde de `listContent`; los textos sueltos (recuento, cabeceras de
    // grupo) se meten lo mismo que el contenido de las filas.
    searchContainer: {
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
      // Reservado siempre, para que el anillo de foco no mueva nada.
      borderWidth: focusRing.borderWidth,
      borderColor: 'transparent',
    },
    searchFocused: {
      borderColor: themeColors(isDark).link,
    },
    searchInput: {
      flex: 1,
      fontSize: isWide ? 17 : 16,
      color: themeColors(isDark).text,
      padding: 0,
      margin: 0,
      // El anillo lo pinta la caja (`searchFocused`).
      ...(Platform.OS === 'web' ? { outlineWidth: 0 } : null),
    },
    countRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: spacing.sm,
      paddingHorizontal: spacing.md,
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
    // Aire entre «▶ vídeo» y «🎧 audio», en vez de un puntito.
    legendGroupEnd: {
      marginRight: spacing.sm - 3,
    },
    // Modo etiqueta: lista agrupada al estilo de Ajustes de iOS. Cada
    // categoría es una tarjeta con su cabecera ENCIMA, sobre el fondo, no una
    // franja blanca más entre filas blancas (que es lo que había y por lo que
    // no se distinguía dónde acababa un grupo). Es el mismo molde que
    // «Por categoría» en la playlist.
    subChipsBleed: {
      marginHorizontal: -inset,
    },
    subChips: {
      gap: spacing.sm,
      paddingHorizontal: inset,
      paddingTop: spacing.sm,
    },
    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingHorizontal: spacing.md,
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
      paddingHorizontal: inset,
      ...(isWide
        ? {
            maxWidth,
            width: '100%',
            alignSelf: 'center',
          }
        : null),
    },
  });
};
