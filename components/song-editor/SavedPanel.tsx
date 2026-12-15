/**
 * Lo que pasa después de «Guardar», dicho claro: dónde está el cambio ahora y
 * cuándo lo verán los demás. Y el aviso de lo que sigue pendiente de enviar.
 */
import React, { useEffect, useState } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';
import { PressableFeedback } from 'heroui-native';
import AppPrimaryButton from '@/components/ui/AppPrimaryButton';
import { MaterialIcons } from '@/components/ui/icons';
import { themeColors } from '@/constants/colors';
import { TouchTarget } from '@/constants/theme';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { radii } from '@/constants/uiStyles';
import { useColorScheme } from '@/hooks/useColorScheme';
import { useTheme } from '@/hooks/useTheme';
import {
  flushOutbox,
  getOutbox,
  subscribeOutbox,
  type SaveResult,
} from '@/services/songEditorService';

type IconName = keyof typeof MaterialIcons.glyphMap;

export default function SavedPanel({
  result,
  isNew,
  onClose,
}: {
  result: SaveResult;
  isNew: boolean;
  onClose: () => void;
}) {
  const isDark = useColorScheme() === 'dark';
  const theme = themeColors(isDark);
  const roles = useTheme();
  const sent = result.where === 'sent';

  const steps: { icon: IconName; text: string }[] = sent
    ? [
        ...(isNew
          ? []
          : [
              {
                icon: 'smartphone' as const,
                text: 'En este móvil ya lo ves.',
              },
            ]),
        {
          icon: 'cloud-done',
          text: result.pushed
            ? 'El cantoral lo está publicando: en un par de minutos la app se pone al día sola.'
            : 'El cantoral lo tiene, pero aún no lo ha podido publicar. Lo reintenta con el próximo cambio.',
        },
        {
          icon: 'groups',
          text: 'Los demás lo verán la próxima vez que abran la app.',
        },
      ]
    : [
        {
          icon: 'smartphone',
          text: isNew
            ? 'La canción está guardada en este móvil.'
            : 'En este móvil ya ves el cambio.',
        },
        {
          icon: 'cloud-off',
          // No hay inicio de sesión que cerrar: lo que se pierde es borrar la app.
          text: 'El cantoral no contesta. Se enviará solo cuando vuelva; no borres la app mientras tanto.',
        },
      ];

  return (
    <View style={[styles.root, { backgroundColor: theme.background }]}>
      <MaterialIcons
        name={sent ? 'check-circle' : 'schedule-send'}
        size={56}
        color={sent ? roles.success : theme.textSecondary}
      />
      <Text style={[styles.title, { color: theme.text }]}>
        {sent ? 'Enviado al cantoral' : 'Guardado en este móvil'}
      </Text>
      <View style={[styles.steps, { backgroundColor: theme.backgroundSunken }]}>
        {steps.map((s) => (
          <View key={s.text} style={styles.step}>
            <MaterialIcons name={s.icon} size={20} color={theme.link} />
            <Text style={[styles.stepText, { color: theme.text }]}>
              {s.text}
            </Text>
          </View>
        ))}
      </View>
      <AppPrimaryButton label="Hecho" onPress={onClose} />
    </View>
  );
}

/** Cuántos cambios siguen en el móvil; intenta enviarlos al entrar y al volver. */
export function useOutboxCount(): number {
  const [count, setCount] = useState(0);
  useEffect(() => {
    let alive = true;
    const read = () =>
      void getOutbox().then((items) => alive && setCount(items.length));
    const unsub = subscribeOutbox(read);
    read();
    void flushOutbox().catch(() => {});
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void flushOutbox().catch(() => {});
    });
    return () => {
      alive = false;
      unsub();
      sub.remove();
    };
  }, []);
  return count;
}

export function OutboxNotice({ count }: { count: number }) {
  const isDark = useColorScheme() === 'dark';
  const theme = themeColors(isDark);
  const [busy, setBusy] = useState(false);
  if (count === 0) return null;
  return (
    <View style={[styles.notice, { backgroundColor: theme.backgroundSunken }]}>
      <MaterialIcons
        name="schedule-send"
        size={18}
        color={theme.textSecondary}
      />
      <Text style={[styles.noticeText, { color: theme.textSecondary }]}>
        {count === 1
          ? '1 cambio sin enviar al cantoral'
          : `${count} cambios sin enviar al cantoral`}
      </Text>
      <PressableFeedback
        onPress={async () => {
          setBusy(true);
          await flushOutbox().catch(() => {});
          setBusy(false);
        }}
        isDisabled={busy}
        style={styles.noticeBtn}
        accessibilityRole="button"
        accessibilityLabel="Enviar ahora"
      >
        <Text style={[styles.noticeAction, { color: theme.link }]}>
          {busy ? 'Enviando…' : 'Enviar ahora'}
        </Text>
      </PressableFeedback>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    gap: spacing.md,
  },
  title: { ...typography.h2, textAlign: 'center' },
  steps: {
    alignSelf: 'stretch',
    borderRadius: radii.lg,
    padding: spacing.md,
    gap: spacing.md,
    marginBottom: spacing.sm,
  },
  step: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  stepText: { ...typography.body, flex: 1 },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginHorizontal: spacing.md,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.md - spacing.xs,
    minHeight: 40,
    borderRadius: radii.md,
  },
  noticeText: { ...typography.caption, flex: 1 },
  /** «Enviar ahora» de 44 de alto: un texto de 13 solo no se acierta. */
  noticeBtn: {
    minHeight: TouchTarget.min,
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
  },
  noticeAction: { ...typography.caption, fontWeight: '700' },
});
