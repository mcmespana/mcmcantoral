/** Estilos de `SongListScreen` (fábrica por tema, ancho e inset inferior). */
import { Platform, StyleSheet } from 'react-native';
import { focusRing, radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import { themeColors } from '@/constants/colors';
import typography from '@/constants/typography';
import { TouchTarget } from '@/constants/theme';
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
      padding: spacing.sm,
      marginRight: Platform.OS === 'web' ? spacing.sm : 0,
    },
    // Una sola columna: el buscador, los chips y las tarjetas van de borde a
    // borde de `listContent`; los textos sueltos (recuento, cabeceras de
    // grupo) se meten lo mismo que el contenido de las filas.
    searchContainer: {
      paddingTop: spacing.sm + 2,
      paddingBottom: spacing.xs,
    },
    // El ✕ de borrar: 44 pt de toque sin agrandar la caja (cuenta 20 de alto
    // en la fila, como el texto: no salta al empezar a escribir).
    clearButton: {
      width: TouchTarget.min,
      height: TouchTarget.min,
      marginVertical: -spacing.sm - spacing.xs,
      marginRight: -spacing.sm - 2,
      alignItems: 'center',
      justifyContent: 'center',
    },
    // Solo en web (en iOS/Android el buscador es el de la cabecera). 44 pt
    // de alto en el móvil (antes 34), 48 en ancho; el borde de 2 del anillo
    // ya cuenta.
    searchBox: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: themeColors(isDark).separator,
      borderRadius: radii.md,
      paddingHorizontal: isWide ? spacing.sm + spacing.xs : spacing.sm,
      paddingVertical: isWide ? spacing.sm + spacing.xs - 2 : spacing.sm,
      gap: spacing.sm,
      // Reservado siempre, para que el anillo de foco no mueva nada.
      borderWidth: focusRing.borderWidth,
      borderColor: 'transparent',
    },
    searchFocused: {
      borderColor: themeColors(isDark).link,
    },
    searchInput: {
      flex: 1,
      ...(isWide ? { fontSize: typography.title.fontSize } : typography.body),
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
      // Cambia al escribir en el buscador: que no baile.
      fontVariant: ['tabular-nums'],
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
