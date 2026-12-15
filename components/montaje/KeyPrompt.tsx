/**
 * Pedir una llave sencilla (`utils/accessKeys.ts`): la del área técnica o la
 * de la edición rápida. Una vez puesta, el móvil la recuerda.
 *
 * `TechGate` envuelve las pantallas del área técnica: si este móvil no la
 * tiene abierta, pide la contraseña antes de enseñar nada (también si se
 * llega por un enlace).
 */
import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import AppPrimaryButton from '@/components/ui/AppPrimaryButton';
import KeyboardScroll from '@/components/ui/KeyboardScroll';
import { MaterialIcons } from '@/components/ui/icons';
import { useTheme } from '@/hooks/useTheme';
import { useAccessKeys } from '@/hooks/useAccessKeys';
import type { AccessScope } from '@/utils/accessKeys';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { h } from '@/utils/haptics';

export function KeyPrompt({
  scope,
  title,
  body,
  onOpen,
  compact,
}: {
  scope: AccessScope;
  title: string;
  body: string;
  onOpen?: () => void;
  /** Dentro de una hoja: sin el icono grande. */
  compact?: boolean;
}) {
  const t = useTheme();
  const styles = createStyles(t);
  const keys = useAccessKeys();
  const [text, setText] = useState('');
  const [wrong, setWrong] = useState(false);

  const submit = () => {
    if (keys.tryKey(scope, text)) {
      h.success();
      setWrong(false);
      onOpen?.();
    } else {
      h.error();
      setWrong(true);
    }
  };

  return (
    <View style={[styles.card, compact && styles.cardCompact]}>
      {compact ? null : (
        <View style={styles.icon}>
          <MaterialIcons name="lock" size={28} color={t.accentText} />
        </View>
      )}
      <Text style={styles.title} accessibilityRole="header">
        {title}
      </Text>
      <Text style={styles.body}>{body}</Text>
      <TextInput
        value={text}
        onChangeText={(v) => {
          setText(v);
          setWrong(false);
        }}
        onSubmitEditing={submit}
        // En la puerta no hay nada más que hacer que escribirla.
        autoFocus={!compact}
        placeholder="Contraseña"
        placeholderTextColor={t.textMuted}
        secureTextEntry
        autoCapitalize="none"
        autoCorrect={false}
        returnKeyType="go"
        style={[styles.input, wrong && styles.inputWrong]}
        accessibilityLabel="Contraseña"
      />
      {wrong ? (
        <Text style={styles.wrong} accessibilityLiveRegion="polite">
          Esa no es. Pídesela a quien coordina.
        </Text>
      ) : null}
      <AppPrimaryButton
        label="Entrar"
        icon="lock-open"
        onPress={submit}
        disabled={!text.trim()}
        color={t.accent}
        textColor={t.onAccent}
        style={styles.button}
      />
    </View>
  );
}

export default function TechGate({ children }: { children: React.ReactNode }) {
  const t = useTheme();
  const keys = useAccessKeys();
  if (!keys.ready) {
    return <View style={{ flex: 1, backgroundColor: t.background }} />;
  }
  if (keys.tecnico) return <>{children}</>;
  // En un `KeyboardScroll`: centrada en una pantalla de 844 pt, el teclado
  // tapaba el botón «Entrar» (y en Android, también el campo).
  return (
    <KeyboardScroll
      style={{ backgroundColor: t.background }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={gateStyles.content}
    >
      <KeyPrompt
        scope="tecnico"
        title="Equipo técnico"
        body="El material, los equipos y las tareas de cada montaje. Es solo para el equipo: pon su contraseña."
      />
    </KeyboardScroll>
  );
}

const gateStyles = StyleSheet.create({
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: spacing.lg,
  },
});

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    card: {
      alignSelf: 'center',
      width: '100%',
      maxWidth: 420,
      backgroundColor: t.card,
      borderRadius: radii.xl,
      padding: spacing.lg,
      gap: spacing.sm,
    },
    cardCompact: {
      backgroundColor: 'transparent',
      padding: 0,
      maxWidth: undefined,
    },
    icon: {
      width: TouchTarget.live,
      height: TouchTarget.live,
      borderRadius: radii.pillFull,
      backgroundColor: t.accentSoft,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: spacing.xs,
    },
    title: { ...typography.h2, color: t.text },
    body: { ...typography.subhead, color: t.textSecondary },
    input: {
      ...typography.body,
      color: t.text,
      backgroundColor: t.cardRaised,
      borderRadius: radii.md,
      paddingHorizontal: spacing.md,
      minHeight: TouchTarget.live,
      marginTop: spacing.sm,
      borderWidth: 1.5,
      borderColor: 'transparent',
    },
    inputWrong: { borderColor: t.danger },
    wrong: { ...typography.caption, color: t.danger },
    button: { marginTop: spacing.sm, minHeight: TouchTarget.live },
  });
