/**
 * Cambiar el estado de una o varias piezas (`13-inventario-tecnico.md`
 * §5.4, I-05): Nuevo · Bien · Por probar · Averiado · En reparación · Por
 * retirar · Retirado. Un toque en la fila lo aplica; la nota («no suena el
 * canal 2») es opcional y va con él al historial.
 */
import React, { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
} from 'react-native';
import BottomSheet from '@/components/BottomSheet';
import SheetScrollView from '@/components/sheet/sheetScroll';
import { MaterialIcons } from '@/components/ui/icons';
import { estadoIcon, estadoTone } from '@/components/inventario/parts';
import { useTheme } from '@/hooks/useTheme';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { ESTADOS, type Estado } from '@/services/inventario';
import { h } from '@/utils/haptics';

export default function EstadoSheet({
  visible,
  onClose,
  onCloseComplete,
  value,
  count,
  onPick,
}: {
  visible: boolean;
  onClose: () => void;
  onCloseComplete?: () => void;
  /** El estado de ahora (si todas comparten uno). */
  value?: Estado;
  /** Cuántas piezas se cambian (para el título). */
  count?: number;
  onPick: (st: Estado, note?: string) => void;
}) {
  const t = useTheme();
  const styles = createStyles(t);
  const { height } = useWindowDimensions();
  const [note, setNote] = useState('');

  const [lastVisible, setLastVisible] = useState(visible);
  if (visible !== lastVisible) {
    setLastVisible(visible);
    if (visible) setNote('');
  }

  const title =
    count && count > 1 ? `Estado de ${count} piezas` : 'Cambiar el estado';

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      onCloseComplete={onCloseComplete}
      title={title}
    >
      <SheetScrollView
        style={{ maxHeight: height * 0.75 }}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
      >
        <TextInput
          value={note}
          onChangeText={setNote}
          placeholder="¿Qué le pasa? (opcional)"
          placeholderTextColor={t.textMuted}
          style={styles.input}
          maxLength={200}
          returnKeyType="done"
          accessibilityLabel="Nota del cambio de estado (opcional)"
        />
        {ESTADOS.map((e) => {
          const current = e.id === value;
          const color = estadoTone(t, e.id);
          return (
            <Pressable
              key={e.id}
              onPress={() => {
                h.select();
                onPick(e.id, note.trim() || undefined);
              }}
              accessibilityRole="button"
              accessibilityState={{ selected: current }}
              accessibilityLabel={e.label}
              style={({ pressed }) => [
                styles.row,
                pressed && { backgroundColor: t.accentSoft },
              ]}
            >
              <MaterialIcons name={estadoIcon(e.id)} size={24} color={color} />
              <Text style={styles.label}>{e.label}</Text>
              {current ? (
                <MaterialIcons name="check" size={22} color={t.accentText} />
              ) : null}
            </Pressable>
          );
        })}
      </SheetScrollView>
    </BottomSheet>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    content: { paddingBottom: spacing.md, gap: spacing.xs },
    input: {
      ...typography.body,
      color: t.text,
      backgroundColor: t.cardRaised,
      borderRadius: radii.md,
      paddingHorizontal: spacing.md,
      minHeight: TouchTarget.min,
      marginBottom: spacing.sm,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      minHeight: TouchTarget.live,
      paddingHorizontal: spacing.sm,
      borderRadius: radii.md,
    },
    label: { ...typography.body, color: t.text, flex: 1 },
  });
