/**
 * ¿De quién es? (`13-inventario-tecnico.md` §5.4, I-04): casi todo es del
 * colegio (sin dueño); lo de una persona o una empresa lleva su nombre. Aquí
 * se elige, o se crea uno nuevo en la misma hoja.
 */
import React, { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import BottomSheet from '@/components/BottomSheet';
import SheetScrollView from '@/components/sheet/sheetScroll';
import AppPrimaryButton from '@/components/ui/AppPrimaryButton';
import { MaterialIcons } from '@/components/ui/icons';
import { Choice } from '@/components/inventario/parts';
import { useTheme } from '@/hooks/useTheme';
import {
  useInventarioActions,
  useInventarioIndex,
} from '@/hooks/useInventario';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import type { Dueno } from '@/services/inventario';
import { h } from '@/utils/haptics';

type Glyph = keyof typeof MaterialIcons.glyphMap;

export default function DuenoSheet({
  visible,
  onClose,
  onCloseComplete,
  value,
  onPick,
}: {
  visible: boolean;
  onClose: () => void;
  onCloseComplete?: () => void;
  /** `undefined` = de la organización. */
  value?: string;
  onPick: (dueno: string | undefined) => void;
}) {
  const t = useTheme();
  const styles = createStyles(t);
  const { height } = useWindowDimensions();
  const ix = useInventarioIndex();
  const actions = useInventarioActions();
  const [name, setName] = useState('');
  const [kind, setKind] = useState<Dueno['kind']>('persona');

  const [lastVisible, setLastVisible] = useState(visible);
  if (visible !== lastVisible) {
    setLastVisible(visible);
    if (visible) {
      setName('');
      setKind('persona');
    }
  }

  const row = (
    key: string,
    label: string,
    icon: Glyph,
    selected: boolean,
    onPress: () => void,
  ) => (
    <Pressable
      key={key}
      onPress={() => {
        h.select();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.row,
        pressed && { backgroundColor: t.accentSoft },
      ]}
    >
      <MaterialIcons name={icon} size={24} color={t.textSecondary} />
      <Text style={styles.label} numberOfLines={1}>
        {label}
      </Text>
      {selected ? (
        <MaterialIcons name="check" size={22} color={t.accentText} />
      ) : null}
    </Pressable>
  );

  const clean = name.trim();
  const create = () => {
    if (!clean) return;
    const existing = ix.inv.duenos.find(
      (d) => d.name.toLowerCase() === clean.toLowerCase(),
    );
    const id = existing?.id ?? actions.saveDueno({ name: clean, kind });
    h.success();
    onPick(id);
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      onCloseComplete={onCloseComplete}
      title="¿De quién es?"
    >
      <SheetScrollView
        style={{ maxHeight: height * 0.75 }}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
      >
        {row('org', 'Del colegio', 'school', !value, () => onPick(undefined))}
        {ix.inv.duenos.map((d) =>
          row(
            d.id,
            d.name,
            d.kind === 'empresa' ? 'business' : 'person',
            value === d.id,
            () => onPick(d.id),
          ),
        )}

        <Text style={styles.section}>Nuevo dueño</Text>
        <TextInput
          value={name}
          onChangeText={setName}
          placeholder="Nombre (Pepe, Sonido Levante…)"
          placeholderTextColor={t.textMuted}
          style={styles.input}
          maxLength={80}
          autoCapitalize="words"
          returnKeyType="done"
          onSubmitEditing={create}
          accessibilityLabel="Nombre del dueño nuevo"
        />
        <View style={styles.kinds}>
          <Choice
            label="Persona"
            icon="person"
            selected={kind === 'persona'}
            onPress={() => setKind('persona')}
            onCard
          />
          <Choice
            label="Empresa"
            icon="business"
            selected={kind === 'empresa'}
            onPress={() => setKind('empresa')}
            onCard
          />
        </View>
        <AppPrimaryButton
          label="Crear y elegir"
          icon="person-add"
          disabled={!clean}
          color={t.accent}
          textColor={t.onAccent}
          style={styles.button}
          onPress={create}
        />
      </SheetScrollView>
    </BottomSheet>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    content: { paddingBottom: spacing.md, gap: spacing.xs },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      minHeight: TouchTarget.live,
      paddingHorizontal: spacing.sm,
      borderRadius: radii.md,
    },
    label: { ...typography.body, color: t.text, flex: 1 },
    section: {
      ...typography.sectionLabel,
      color: t.textSecondary,
      marginTop: spacing.lg,
      marginBottom: spacing.xs,
    },
    input: {
      ...typography.body,
      color: t.text,
      backgroundColor: t.cardRaised,
      borderRadius: radii.md,
      paddingHorizontal: spacing.md,
      minHeight: TouchTarget.min,
    },
    kinds: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
    button: { marginTop: spacing.md, minHeight: TouchTarget.live },
  });
