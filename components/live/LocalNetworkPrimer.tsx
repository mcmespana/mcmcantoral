/**
 * La nota antes del aviso de «Red local» de iOS (`hooks/useLocalNetworkPrimer.ts`).
 *
 * - Con `onContinue` (al unirse): una tarjeta con «Continuar». Hasta tocarla
 *   no se busca por la wifi del coro.
 * - Sin él (al empezar a dirigir): la misma explicación, sin botón; vale con
 *   «Empezar el directo».
 *
 * Y `LocalNetworkDeniedHint`: si no aparece nada por la wifi, quizá se dijo
 * que no al aviso; en iOS, un «Abrir Ajustes».
 */
import React, { useMemo } from 'react';
import { Linking, Platform, StyleSheet, Text, View } from 'react-native';
import { PressableFeedback } from 'heroui-native';
import { MaterialIcons } from '@/components/ui/icons';
import { useTheme } from '@/hooks/useTheme';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { h } from '@/utils/haptics';

export const PRIMER_TITLE = 'Seguir por la wifi del coro';
export const PRIMER_TEXT =
  'Así las canciones pasan solas aunque no haya internet. Ahora el iPhone te pedirá permiso de «Red local»: dale a «Permitir».';
export const PRIMER_TEXT_LEAD =
  'La primera vez el iPhone te pedirá permiso de «Red local»: dale a «Permitir», es lo que deja que el coro te siga por la wifi.';
export const DENIED_TEXT =
  '¿No sale nada? Mira que MCM Cantoral tenga permiso de «Red local».';

export default function LocalNetworkPrimer({
  onContinue,
}: {
  onContinue?: () => void;
}) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  return (
    <View style={styles.card} accessibilityRole="summary">
      <View style={styles.head}>
        <MaterialIcons name="wifi" size={24} color={t.accentText} />
        <Text style={styles.title}>{PRIMER_TITLE}</Text>
      </View>
      <Text style={styles.body}>
        {onContinue ? PRIMER_TEXT : PRIMER_TEXT_LEAD}
      </Text>
      {onContinue ? (
        <PressableFeedback
          onPress={() => {
            h.tap();
            onContinue();
          }}
          style={styles.button}
          accessibilityRole="button"
          accessibilityLabel="Continuar y buscar por la wifi del coro"
        >
          <PressableFeedback.Highlight />
          <Text style={styles.buttonText}>Continuar</Text>
        </PressableFeedback>
      ) : null}
    </View>
  );
}

export function LocalNetworkDeniedHint() {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  if (Platform.OS !== 'ios') return null;
  return (
    <View style={styles.denied}>
      <Text style={[styles.help, styles.flex]}>{DENIED_TEXT}</Text>
      <PressableFeedback
        onPress={() => void Linking.openSettings()}
        style={styles.link}
        accessibilityRole="button"
        accessibilityLabel="Abrir los Ajustes de MCM Cantoral"
      >
        <PressableFeedback.Highlight />
        <Text style={styles.linkText}>Abrir Ajustes</Text>
      </PressableFeedback>
    </View>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    flex: { flex: 1 },
    card: {
      backgroundColor: t.cardRaised,
      borderRadius: radii.lg,
      padding: spacing.md,
      marginTop: spacing.sm,
      gap: spacing.sm,
    },
    head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    title: { ...typography.title, color: t.text, flex: 1 },
    body: { ...typography.body, color: t.textSecondary },
    help: { ...typography.caption, color: t.textMuted },
    button: {
      alignSelf: 'flex-start',
      minHeight: TouchTarget.min,
      justifyContent: 'center',
      paddingHorizontal: spacing.lg,
      borderRadius: radii.pillFull,
      backgroundColor: t.accent,
      overflow: 'hidden',
    },
    buttonText: { ...typography.button, color: t.onAccent },
    denied: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      marginTop: spacing.xs,
    },
    link: {
      minHeight: TouchTarget.min,
      justifyContent: 'center',
      paddingHorizontal: spacing.sm,
      borderRadius: radii.pillFull,
      overflow: 'hidden',
    },
    linkText: { ...typography.button, color: t.accentText },
  });
