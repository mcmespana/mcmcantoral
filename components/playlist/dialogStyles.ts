/**
 * La forma común de los diálogos de la playlist (confirmar, contraseña, QR,
 * exportar…): fondo, tarjeta, título y botones, de los roles del tema.
 *
 * Cada diálogo tenía su copia a mano y se habían separado: tarjetas de gris
 * iOS (`#1C1C1E`), botones con el azul de MCM App (`#0055A4`) y, sobre el
 * ámbar, **letra blanca** (1,6:1, ilegible). Ahora: tarjeta `card`, botón
 * principal ámbar con tinta `onAccent`, secundario en `cardRaised`, y 44 pt
 * de alto como mínimo.
 */
import { StyleSheet } from 'react-native';
import { Palette, TouchTarget } from '@/constants/theme';
import typography from '@/constants/typography';
import spacing from '@/constants/spacing';
import { radii, shadows } from '@/constants/uiStyles';

export const dialogRoles = (isDark: boolean) =>
  isDark ? Palette.dark : Palette.light;

export const createDialogStyles = (isDark: boolean) => {
  const t = dialogRoles(isDark);
  return StyleSheet.create({
    backdrop: {
      flex: 1,
      backgroundColor: t.overlay,
      justifyContent: 'center',
      alignItems: 'center',
      padding: spacing.md,
    },
    card: {
      width: '100%',
      maxWidth: 400,
      backgroundColor: t.card,
      borderRadius: radii.xl,
      padding: spacing.lg - spacing.xs,
      ...shadows.overlay,
    },
    title: {
      ...typography.h3,
      color: t.text,
    },
    description: {
      ...typography.subhead,
      lineHeight: 20,
      color: t.textSecondary,
      marginTop: spacing.xs + 2,
    },
    /** Etiqueta de un campo: en frase, no en mayúsculas. */
    label: {
      ...typography.footnote,
      fontWeight: '600',
      color: t.textSecondary,
      marginBottom: spacing.xs + 2,
    },
    errorText: {
      ...typography.footnote,
      color: t.danger,
      marginTop: spacing.xs + 2,
    },
    buttons: {
      flexDirection: 'row',
      gap: spacing.sm + 2,
      marginTop: spacing.md,
    },
    btn: {
      flex: 1,
      flexDirection: 'row',
      gap: spacing.xs + 2,
      minHeight: TouchTarget.min,
      paddingHorizontal: spacing.md,
      borderRadius: radii.md,
      alignItems: 'center',
      justifyContent: 'center',
    },
    btnPrimary: { backgroundColor: t.accent },
    btnPrimaryText: {
      ...typography.button,
      fontWeight: '700',
      color: t.onAccent,
    },
    btnSecondary: { backgroundColor: t.cardRaised },
    btnSecondaryText: {
      ...typography.button,
      color: t.text,
    },
    // Rojo solo en la letra: de relleno, el rojo es del directo.
    btnDanger: { backgroundColor: t.cardRaised },
    btnDangerText: {
      ...typography.button,
      fontWeight: '700',
      color: t.danger,
    },
    btnDisabled: { opacity: 0.45 },
    btnPressed: { opacity: 0.85 },
  });
};

export type DialogStyles = ReturnType<typeof createDialogStyles>;

/** Tinta sobre el botón principal (iconos, el indicador de «cargando»). */
export const onAccentInk = (isDark: boolean) => dialogRoles(isDark).onAccent;
