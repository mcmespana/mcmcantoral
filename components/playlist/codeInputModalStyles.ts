/**
 * Estilos de `CodeInputModal`. Extraídos a su propio módulo al añadir el botón
 * de escanear QR: con ellos dentro, el componente pasaba de las 400 líneas que
 * marca la convención del proyecto.
 *
 * Roles del tema (`constants/theme.ts`): antes eran grises de iOS a mano y
 * DOS rellenos ámbar con letra blanca (escanear y confirmar, 1,6:1). Ahora el
 * único relleno es el botón de confirmar, con su tinta `onAccent`.
 */
import { Platform, StyleSheet } from 'react-native';
import { Palette, TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import typography from '@/constants/typography';
import spacing from '@/constants/spacing';
import { createDialogStyles } from '@/components/playlist/dialogStyles';

export const createStyles = (isDark: boolean) => {
  const t = isDark ? Palette.dark : Palette.light;
  const d = createDialogStyles(isDark);
  return StyleSheet.create({
    container: {
      paddingBottom: spacing.lg,
    },
    description: {
      ...typography.subhead,
      color: t.textSecondary,
      marginBottom: spacing.md,
      lineHeight: 20,
    },
    codeRow: {
      position: 'relative',
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.md - 2,
      marginTop: spacing.xs + 2,
    },
    nameRow: {
      marginBottom: spacing.sm,
    },
    inputLabel: d.label,
    inputLabelSpaced: { marginTop: spacing.md - 4 },
    hiddenInput: {
      position: 'absolute',
      width: '100%',
      height: 56,
      opacity: 0.01,
      color: 'transparent',
      // En web, dejamos un caret invisible para no ver doble cursor.
      ...(Platform.OS === 'web' ? ({ caretColor: 'transparent' } as any) : {}),
      fontSize: 1,
    },
    cells: {
      flexDirection: 'row',
      gap: spacing.sm + 2,
    },
    cell: {
      width: 52,
      height: 60,
      borderRadius: radii.md,
      borderWidth: 1.5,
      borderColor: t.separator,
      backgroundColor: t.cardRaised,
      alignItems: 'center',
      justifyContent: 'center',
    },
    cellFilled: {
      borderColor: t.textMuted,
    },
    // La celda donde va el siguiente dígito: el ámbar dice «aquí».
    cellActive: {
      borderColor: t.accent,
      backgroundColor: t.accentSoft,
    },
    cellText: {
      ...typography.h1,
      color: t.text,
      fontVariant: ['tabular-nums'],
    },
    scanBtn: {
      ...d.btn,
      flex: 0,
      backgroundColor: t.cardRaised,
      marginBottom: spacing.md - 2,
    },
    scanBtnText: {
      ...typography.button,
      color: t.text,
    },
    suggestRow: {
      flexDirection: 'row',
      gap: spacing.sm,
      marginBottom: spacing.md - 2,
      justifyContent: 'center',
    },
    suggestBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs + 2,
      minHeight: TouchTarget.min,
      paddingHorizontal: spacing.md - 4,
      borderRadius: radii.sm,
      backgroundColor: t.cardRaised,
    },
    suggestText: {
      ...typography.caption,
      fontWeight: '600',
      color: t.accentText,
    },
    error: {
      ...typography.caption,
      color: t.danger,
      marginBottom: spacing.sm,
      textAlign: 'center',
    },
    buttons: { ...d.buttons, marginTop: spacing.xs },
    btn: d.btn,
    btnSecondary: d.btnSecondary,
    btnSecondaryText: d.btnSecondaryText,
    btnPrimary: d.btnPrimary,
    btnPrimaryText: d.btnPrimaryText,
    btnDisabled: d.btnDisabled,
  });
};
