/**
 * Estilos de `ChoirSheet`. En módulo aparte para que el componente se quede en
 * lógica de flujos (la convención del proyecto: nada de componentes de 400+
 * líneas con la hoja de estilos dentro).
 */
import { Palette, TouchTarget } from '@/constants/theme';
import { StyleSheet } from 'react-native';
import { radii } from '@/constants/uiStyles';
import typography from '@/constants/typography';

/** Roles del modo activo. */
const roles = (isDark: boolean) => (isDark ? Palette.dark : Palette.light);

/** Ámbar como texto o icono (sobre la hoja). */
export const accent = (isDark: boolean) => roles(isDark).accentText;

/** Lo del coro en vivo (dirigir, seguir): el rojo del directo. */
export const liveInk = (isDark: boolean) => roles(isDark).live;

/** Tinta sobre el relleno ámbar de la acción destacada. */
export const onAccent = (isDark: boolean) => roles(isDark).onAccent;

/** Iconos neutros (el chevron de las filas). */
export const iconInk = (isDark: boolean) => roles(isDark).textMuted;

export const createStyles = (isDark: boolean) => {
  const t = roles(isDark);
  return StyleSheet.create({
    container: {
      paddingBottom: 24,
      gap: 12,
    },
    /* --- Cabecera con el coro elegido --- */
    choirRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingVertical: 10,
      paddingHorizontal: 12,
      borderRadius: radii.md,
      backgroundColor: t.cardRaised,
    },
    choirIcon: {
      width: 34,
      height: 34,
      borderRadius: radii.pillFull,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: t.accentSoft,
    },
    choirTextBlock: { flex: 1 },
    choirLabel: {
      ...typography.footnote,
      color: t.textSecondary,
    },
    choirName: {
      ...typography.body,
      fontWeight: '700',
      color: t.text,
    },
    linkBtn: {
      minHeight: TouchTarget.min,
      justifyContent: 'center',
      paddingHorizontal: 10,
      marginVertical: -6,
      borderRadius: radii.sm,
    },
    linkBtnText: {
      ...typography.caption,
      fontWeight: '700',
      color: accent(isDark),
    },

    /* --- Acción destacada («Importar la última») --- */
    hero: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingVertical: 14,
      paddingHorizontal: 14,
      borderRadius: radii.lg,
      backgroundColor: t.accent,
    },
    heroIcon: {
      width: 40,
      height: 40,
      borderRadius: radii.xl,
      alignItems: 'center',
      justifyContent: 'center',
    },
    heroTextBlock: { flex: 1 },
    heroTitle: {
      ...typography.body,
      fontWeight: '800',
      color: t.onAccent,
    },
    heroSubtitle: {
      ...typography.caption,
      color: t.onAccent,
      opacity: 0.8,
      marginTop: 2,
    },
    heroDisabled: { opacity: 0.5 },

    /* --- Filas de acción normales --- */
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      minHeight: TouchTarget.min + 12,
      paddingVertical: 10,
      paddingHorizontal: 12,
      borderRadius: radii.md,
    },
    rowIcon: {
      width: 36,
      height: 36,
      borderRadius: radii.xl,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: t.cardRaised,
    },
    rowIconLive: {
      backgroundColor: t.liveSoft,
    },
    rowTextBlock: { flex: 1 },
    rowLabel: {
      ...typography.button,
      fontWeight: '600',
      color: t.text,
    },
    rowDescription: {
      ...typography.caption,
      color: t.textSecondary,
      marginTop: 2,
    },
    rowDisabled: { opacity: 0.4 },

    /* --- Listas --- */
    list: { maxHeight: 340 },
    listItem: {
      paddingVertical: 12,
      paddingHorizontal: 12,
      borderRadius: radii.md,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },
    listItemActive: {
      backgroundColor: t.cardRaised,
    },
    listTitle: {
      ...typography.button,
      fontWeight: '600',
      color: t.text,
    },
    listMeta: {
      ...typography.footnote,
      color: t.textSecondary,
      marginTop: 2,
    },
    /* El código pasa a ser un detalle pequeñito, no el protagonista. */
    codeChip: {
      ...typography.micro,
      fontWeight: '700',
      color: t.textMuted,
      fontVariant: ['tabular-nums'],
    },

    /* --- Varios --- */
    sectionTitle: {
      ...typography.sectionLabel,
      color: t.textSecondary,
      paddingHorizontal: 12,
      paddingTop: 6,
    },
    separator: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: t.separator,
      marginVertical: 2,
      marginHorizontal: 12,
    },
    description: {
      ...typography.subhead,
      lineHeight: 20,
      color: t.textSecondary,
      paddingHorizontal: 12,
    },
    error: {
      ...typography.caption,
      color: t.danger,
      paddingHorizontal: 12,
      fontWeight: '600',
    },
    loading: {
      paddingVertical: 26,
    },
    field: {
      paddingHorizontal: 12,
      gap: 6,
    },
    fieldLabel: {
      ...typography.footnote,
      fontWeight: '600',
      color: t.textSecondary,
    },
    buttons: {
      flexDirection: 'row',
      gap: 10,
      paddingHorizontal: 12,
      paddingTop: 4,
    },
    btn: {
      flex: 1,
      minHeight: TouchTarget.min,
      borderRadius: radii.md,
      alignItems: 'center',
      justifyContent: 'center',
    },
    btnPrimary: { backgroundColor: t.accent },
    btnSecondary: {
      backgroundColor: isDark
        ? Palette.dark.cardRaised
        : Palette.light.backgroundSunken,
    },
    btnDisabled: { opacity: 0.45 },
    btnPrimaryText: {
      ...typography.button,
      fontWeight: '700',
      color: t.onAccent,
    },
    btnSecondaryText: {
      color: t.text,
      ...typography.button,
      fontWeight: '600',
    },
    backRow: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      gap: 6,
      minHeight: TouchTarget.min,
      paddingHorizontal: 12,
    },
    backText: {
      ...typography.subhead,
      fontWeight: '600',
      color: accent(isDark),
    },
  });
};

export type ChoirSheetStyles = ReturnType<typeof createStyles>;
