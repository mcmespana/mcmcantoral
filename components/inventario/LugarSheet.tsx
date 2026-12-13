/**
 * Crear o editar un lugar del inventario (`13-inventario-tecnico.md` §5.5):
 * nombre, dentro de qué otro lugar está (Iglesia › Coro), el color de la
 * cinta y si está fuera del colegio («Casa de Pepe»).
 *
 * - Un lugar no puede colgar de sí mismo ni de lo suyo (`puedeColgar`).
 * - Borrarlo no pierde nada: sus estancias y sus cosas suben al de arriba
 *   (`removeLugar`).
 */
import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import BottomSheet from '@/components/BottomSheet';
import SheetScrollView from '@/components/sheet/sheetScroll';
import AppPrimaryButton from '@/components/ui/AppPrimaryButton';
import { ChipStrip, Choice } from '@/components/inventario/parts';
import { useTheme } from '@/hooks/useTheme';
import {
  useInventarioActions,
  useInventarioIndex,
} from '@/hooks/useInventario';
import {
  ZONE_COLORS,
  puedeColgar,
  rutaLugar,
  type ZoneColor,
} from '@/services/inventario';
import { confirmAsync } from '@/utils/confirmDialog';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { h } from '@/utils/haptics';

export default function LugarSheet({
  visible,
  onClose,
  onCloseComplete,
  lugarId,
  parent,
  onSaved,
}: {
  visible: boolean;
  onClose: () => void;
  onCloseComplete?: () => void;
  /** El lugar que se edita; sin él, uno nuevo. */
  lugarId?: string;
  /** Uno nuevo dentro de este. */
  parent?: string;
  onSaved?: (id: string) => void;
}) {
  const t = useTheme();
  const styles = createStyles(t);
  const ix = useInventarioIndex();
  const actions = useInventarioActions();
  const editing = lugarId ? ix.lugar.get(lugarId) : undefined;

  const [name, setName] = useState('');
  const [up, setUp] = useState<string | undefined>(undefined);
  const [color, setColor] = useState<ZoneColor | undefined>(undefined);
  const [ext, setExt] = useState(false);

  // Se rellena al ABRIR (patrón de React para «cambiar estado cuando cambia
  // una prop»).
  const [lastVisible, setLastVisible] = useState(visible);
  if (visible !== lastVisible) {
    setLastVisible(visible);
    if (visible) {
      setName(editing?.name ?? '');
      setUp(editing ? editing.parent : parent);
      setColor(editing?.color);
      setExt(editing?.ext === true);
    }
  }

  const value = name.trim();
  const canSubmit = !!value;
  const parents = ix.inv.lugares.filter(
    (l) => !lugarId || (l.id !== lugarId && puedeColgar(ix, lugarId, l.id)),
  );
  const parentLabel = (id: string) =>
    rutaLugar(ix, id)
      .map((l) => l.name)
      .join(' › ');

  const submit = () => {
    if (!canSubmit) return;
    const id = actions.saveLugar({
      ...(editing ? { id: editing.id, order: editing.order } : {}),
      name: value,
      ...(up && ix.lugar.has(up) ? { parent: up } : {}),
      ...(color ? { color } : {}),
      ...(ext ? { ext: true } : {}),
      ...(editing?.note ? { note: editing.note } : {}),
    });
    h.success();
    onSaved?.(id);
    onClose();
  };

  const remove = async () => {
    if (!editing) return;
    const ok = await confirmAsync({
      title: `¿Borrar «${editing.name}»?`,
      message:
        'Sus estancias y todo lo que hay en él pasan al lugar de arriba. No se pierde nada.',
      confirmLabel: 'Borrar',
      destructive: true,
    });
    if (!ok) return;
    actions.removeLugar(editing.id);
    onClose();
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      onCloseComplete={onCloseComplete}
      title={editing ? 'Editar lugar' : 'Nuevo lugar'}
    >
      <SheetScrollView keyboardShouldPersistTaps="handled">
        <View style={styles.content}>
          <Text style={styles.label}>Nombre</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="Coro, cabina, almacén técnico…"
            placeholderTextColor={t.textMuted}
            style={styles.input}
            autoFocus={!editing}
            autoCapitalize="sentences"
            maxLength={80}
            returnKeyType="done"
            onSubmitEditing={submit}
            accessibilityLabel="Nombre del lugar"
          />

          <Text style={styles.label}>Dentro de</Text>
          <ChipStrip>
            <Choice
              label="Arriba del todo"
              selected={!up}
              onPress={() => setUp(undefined)}
              onCard
            />
            {parents.map((l) => (
              <Choice
                key={l.id}
                label={parentLabel(l.id)}
                selected={up === l.id}
                onPress={() => setUp(l.id)}
                onCard
              />
            ))}
          </ChipStrip>

          <Text style={styles.label}>Color</Text>
          <ChipStrip>
            <Choice
              label="Sin color"
              selected={!color}
              onPress={() => setColor(undefined)}
              onCard
            />
            {ZONE_COLORS.map((c) => (
              <Choice
                key={c.id}
                label={c.label}
                dot={c.id}
                selected={color === c.id}
                onPress={() => setColor(c.id)}
                onCard
              />
            ))}
          </ChipStrip>
          <Text style={styles.help}>
            El de la cinta del material; si no, el de su zona.
          </Text>

          <Text style={styles.label}>Fuera del colegio</Text>
          <View style={styles.row}>
            <Choice
              label="No"
              selected={!ext}
              onPress={() => setExt(false)}
              onCard
            />
            <Choice
              label="Sí"
              selected={ext}
              onPress={() => setExt(true)}
              onCard
            />
          </View>
          <Text style={styles.help}>Por ejemplo, «Casa de Pepe».</Text>

          <AppPrimaryButton
            label={editing ? 'Guardar' : 'Crear'}
            icon={editing ? 'check' : 'add'}
            disabled={!canSubmit}
            color={t.accent}
            textColor={t.onAccent}
            style={styles.button}
            onPress={submit}
          />
          {editing ? (
            <AppPrimaryButton
              label="Borrar lugar"
              icon="delete-outline"
              color={t.cardRaised}
              textColor={t.danger}
              style={styles.delete}
              onPress={() => void remove()}
            />
          ) : null}
        </View>
      </SheetScrollView>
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
      marginTop: spacing.md,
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
    row: { flexDirection: 'row', gap: spacing.sm },
    button: { marginTop: spacing.lg, minHeight: TouchTarget.live },
    delete: { marginTop: spacing.sm, minHeight: TouchTarget.min },
  });
