/**
 * Nombre de un sitio del material: crear uno nuevo («Furgo», «Sacristía»…) o
 * cambiar el de uno que ya existe. El sitio no se guarda aparte: es el campo
 * `site` de cada cosa. Por eso uno nuevo nace con su primera cosa (al aceptar
 * se abre «Añadir a la lista» con él elegido) y renombrar reescribe el sitio
 * en todas las suyas (`renameSite`).
 */
import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import BottomSheet from '@/components/BottomSheet';
import AppPrimaryButton from '@/components/ui/AppPrimaryButton';
import { useTheme } from '@/hooks/useTheme';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';

export default function SiteNameSheet({
  visible,
  onClose,
  onCloseComplete,
  renaming,
  sites,
  onSubmit,
}: {
  visible: boolean;
  onClose: () => void;
  onCloseComplete?: () => void;
  /** El sitio al que se le cambia el nombre; sin él, uno nuevo. */
  renaming?: string | null;
  /** Los que ya hay, para avisar si se juntan dos. */
  sites: string[];
  onSubmit: (name: string) => void;
}) {
  const t = useTheme();
  const styles = createStyles(t);
  const [name, setName] = useState('');

  // Se rellena al ABRIR (patrón de React para «cambiar estado cuando cambia
  // una prop»).
  const [lastVisible, setLastVisible] = useState(visible);
  if (visible !== lastVisible) {
    setLastVisible(visible);
    if (visible) setName(renaming ?? '');
  }

  const value = name.trim();
  const clash = !!value && value !== renaming && sites.includes(value);
  const canSubmit = !!value && value !== renaming;

  const submit = () => {
    if (!canSubmit) return;
    onSubmit(value);
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      onCloseComplete={onCloseComplete}
      title={renaming ? 'Cambiar el nombre del sitio' : 'Nuevo sitio'}
    >
      <View style={styles.content}>
        <Text style={styles.label}>Nombre del sitio</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="Furgo, sacristía, almacén…"
          placeholderTextColor={t.textMuted}
          style={styles.input}
          autoFocus
          autoCapitalize="sentences"
          maxLength={60}
          returnKeyType="done"
          onSubmitEditing={submit}
          accessibilityLabel="Nombre del sitio"
        />
        <Text style={styles.help}>
          {clash
            ? renaming
              ? `Ya hay un sitio «${value}»: se juntarán los dos.`
              : `Ya hay un sitio «${value}»: lo que añadas irá ahí.`
            : renaming
              ? 'Cambia en todas sus cosas, para todo el equipo.'
              : 'Ahora añades lo primero que hay en él.'}
        </Text>
        <AppPrimaryButton
          label={renaming ? 'Guardar' : 'Crear y añadir algo'}
          icon={renaming ? 'check' : 'add'}
          disabled={!canSubmit}
          color={t.accent}
          textColor={t.onAccent}
          style={styles.button}
          onPress={submit}
        />
      </View>
    </BottomSheet>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    content: { paddingBottom: spacing.md },
    label: {
      ...typography.sectionLabel,
      color: t.textSecondary,
      marginBottom: spacing.xs,
      marginTop: spacing.sm,
    },
    input: {
      ...typography.body,
      color: t.text,
      backgroundColor: t.cardRaised,
      borderRadius: radii.md,
      paddingHorizontal: spacing.md,
      minHeight: TouchTarget.live,
    },
    help: {
      ...typography.caption,
      color: t.textMuted,
      marginTop: spacing.xs,
    },
    button: { marginTop: spacing.lg, minHeight: TouchTarget.live },
  });
