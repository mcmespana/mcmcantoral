/**
 * Cambiar un dato en varios canales a la vez (selección múltiple, `14` §6):
 * «estos cuatro, al DCA 5», «todos estos, medio SM58». Lo cambiado queda
 * apuntado en las notas de cada canal, como al editar uno.
 */
import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import BottomSheet from '@/components/BottomSheet';
import AppPrimaryButton from '@/components/ui/AppPrimaryButton';
import { Choice } from '@/components/inventario/parts';
import SheetScrollView from '@/components/sheet/sheetScroll';
import { useTheme } from '@/hooks/useTheme';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { CAMPOS, type CampoCanal } from '@/services/mapeo';

export default function PonerCampoSheet({
  visible,
  n,
  onClose,
  onPoner,
}: {
  visible: boolean;
  /** Cuántos canales hay elegidos. */
  n: number;
  onClose: () => void;
  onPoner: (campo: CampoCanal, valor: string) => void;
}) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const [campo, setCampo] = useState<CampoCanal>('dca');
  const [valor, setValor] = useState('');
  const [lastVisible, setLastVisible] = useState(visible);
  if (visible !== lastVisible) {
    setLastVisible(visible);
    if (visible) setValor('');
  }
  const label = CAMPOS.find((c) => c.id === campo)?.label ?? campo;

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={`Cambiar en ${n} canal${n === 1 ? '' : 'es'}`}
    >
      <SheetScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
      >
        <Text style={styles.label}>Qué dato</Text>
        <View style={styles.choices}>
          {CAMPOS.map((c) => (
            <Choice
              key={c.id}
              label={c.label}
              selected={campo === c.id}
              onPress={() => setCampo(c.id)}
            />
          ))}
        </View>
        <Text style={styles.label}>Nuevo valor</Text>
        <TextInput
          value={valor}
          onChangeText={setValor}
          placeholder={campo === 'dca' ? '5 / 6' : 'Déjalo vacío para borrarlo'}
          placeholderTextColor={t.textMuted}
          style={styles.input}
          autoCorrect={false}
          accessibilityLabel={`Nuevo valor de ${label}`}
        />
        <Text style={styles.help}>
          Se pone igual en los {n}. Queda apuntado en las notas de cada canal,
          con tus iniciales.
        </Text>
        <AppPrimaryButton
          label={
            valor.trim()
              ? `${label}: ${valor.trim()} en los ${n}`
              : `Borrar ${label} en los ${n}`
          }
          icon="done-all"
          onPress={() => onPoner(campo, valor)}
          disabled={!n || (campo === 'origen' && !valor.trim())}
          color={t.accent}
          textColor={t.onAccent}
          style={styles.submit}
        />
      </SheetScrollView>
    </BottomSheet>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    content: { gap: spacing.xs, paddingBottom: spacing.xl },
    help: { ...typography.caption, color: t.textSecondary },
    label: {
      ...typography.sectionLabel,
      color: t.textSecondary,
      marginTop: spacing.sm,
    },
    input: {
      ...typography.body,
      color: t.text,
      backgroundColor: t.card,
      borderRadius: radii.md,
      minHeight: TouchTarget.min,
      paddingHorizontal: spacing.md,
    },
    choices: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
    submit: { marginTop: spacing.lg },
  });
