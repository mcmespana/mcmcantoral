/**
 * Una fila de una hoja: icono, título, una línea que explica y, a la derecha,
 * si lleva a otro sitio. La de Compartir, Traer y el coro
 * (`15-flujos-playlists-y-directo.md` §4): todas las hojas de las playlists
 * se leen igual.
 */
import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { PressableFeedback } from 'heroui-native';
import { MaterialIcons } from '@/components/ui/icons';
import { useTheme } from '@/hooks/useTheme';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { h } from '@/utils/haptics';

export interface SheetRowProps {
  icon: keyof typeof MaterialIcons.glyphMap;
  title: string;
  help?: string;
  onPress: () => void;
  /** Lo que se viene a hacer aquí: relleno ámbar suave. */
  strong?: boolean;
  destructive?: boolean;
  disabled?: boolean;
  busy?: boolean;
  /** Lleva a otra pantalla u otro paso. */
  more?: boolean;
  /** Elegida (una de varias). */
  selected?: boolean;
  accessibilityLabel?: string;
}

export default function SheetRow({
  icon,
  title,
  help,
  onPress,
  strong,
  destructive,
  disabled,
  busy,
  more,
  selected,
  accessibilityLabel,
}: SheetRowProps) {
  const t = useTheme();
  const styles = createStyles(t);
  const ink = destructive ? t.danger : t.text;
  return (
    <PressableFeedback
      onPress={() => {
        h.tap();
        onPress();
      }}
      isDisabled={disabled || busy}
      style={[
        styles.row,
        strong && styles.strong,
        disabled && !busy && styles.disabled,
      ]}
      accessibilityRole="button"
      accessibilityLabel={
        accessibilityLabel ?? (help ? `${title}. ${help}` : title)
      }
      accessibilityState={{ busy, selected, disabled: disabled || busy }}
    >
      <PressableFeedback.Highlight />
      <MaterialIcons
        name={icon}
        size={24}
        color={destructive ? t.danger : t.accentText}
      />
      <View style={styles.text}>
        <Text style={[styles.title, { color: ink }]} numberOfLines={2}>
          {title}
        </Text>
        {help ? (
          <Text style={styles.help} numberOfLines={3}>
            {help}
          </Text>
        ) : null}
      </View>
      {busy ? (
        <ActivityIndicator color={t.accentText} />
      ) : selected ? (
        <MaterialIcons name="check" size={22} color={t.accentText} />
      ) : more ? (
        <MaterialIcons name="chevron-right" size={22} color={t.textMuted} />
      ) : null}
    </PressableFeedback>
  );
}

/** El título de un grupo de filas. */
export function SheetLabel({ children }: { children: React.ReactNode }) {
  const t = useTheme();
  return (
    <Text
      style={[styles.label, { color: t.textSecondary }]}
      accessibilityRole="header"
    >
      {children}
    </Text>
  );
}

/** Lo que ha fallado, donde ha fallado. */
export function SheetError({ children }: { children: React.ReactNode }) {
  const t = useTheme();
  if (!children) return null;
  return (
    <Text
      style={[styles.error, { color: t.danger }]}
      accessibilityLiveRegion="polite"
    >
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  label: {
    ...typography.sectionLabel,
    marginTop: spacing.md,
    marginBottom: spacing.xs,
  },
  error: { ...typography.subhead, marginVertical: spacing.sm },
});

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      minHeight: TouchTarget.live,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      marginBottom: spacing.xs,
      borderRadius: radii.md,
      backgroundColor: t.cardRaised,
      overflow: 'hidden',
    },
    strong: { backgroundColor: t.accentSoft },
    disabled: { opacity: 0.45 },
    text: { flex: 1, minWidth: 0 },
    title: { ...typography.body, fontWeight: '600' },
    help: { ...typography.caption, color: t.textSecondary, marginTop: 2 },
  });
