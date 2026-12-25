/**
 * «¿Qué más hay aquí?» al revisar: buscar a mano lo que no lleva código y
 * está en el sitio sin ser de allí.
 */
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import BottomSheet from '@/components/BottomSheet';
import SheetScrollView from '@/components/sheet/sheetScroll';
import { CatIcon } from '@/components/inventario/parts';
import { useTheme } from '@/hooks/useTheme';
import {
  dondeAhora,
  fold,
  piezaName,
  type Index,
  type Pieza,
} from '@/services/inventario';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';

export default function BuscarSheet({
  visible,
  ix,
  excluir,
  onClose,
  onPick,
}: {
  visible: boolean;
  ix: Index;
  excluir: Set<string>;
  onClose: () => void;
  onPick: (p: Pieza) => void;
}) {
  const t = useTheme();
  const styles = createStyles(t);
  const [q, setQ] = useState('');
  const [lastVisible, setLastVisible] = useState(visible);
  if (visible !== lastVisible) {
    setLastVisible(visible);
    if (visible) setQ('');
  }
  const needle = fold(q.trim());
  const shown = needle
    ? ix.inv.piezas
        .filter(
          (p) =>
            p.st !== 'baja' &&
            !excluir.has(p.id) &&
            fold(
              `${piezaName(ix, p)} ${ix.ficha.get(p.f)?.name ?? ''} ${p.code ?? ''}`,
            ).includes(needle),
        )
        .slice(0, 30)
    : [];
  return (
    <BottomSheet visible={visible} onClose={onClose} title="¿Qué más hay aquí?">
      <View style={styles.sheet}>
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder="Buscar: sm58, regleta, ricky…"
          placeholderTextColor={t.textMuted}
          style={styles.input}
          autoFocus
          autoCorrect={false}
        />
        <SheetScrollView
          style={styles.results}
          keyboardShouldPersistTaps="handled"
        >
          {shown.map((p) => (
            <Pressable
              key={p.id}
              onPress={() => onPick(p)}
              style={({ pressed }) => [
                styles.option,
                pressed && styles.pressed,
              ]}
              accessibilityRole="button"
            >
              <CatIcon cat={ix.ficha.get(p.f)?.cat ?? 'otros'} />
              <View style={styles.flex}>
                <Text style={styles.rowTitle} numberOfLines={1}>
                  {piezaName(ix, p)}
                  {p.qty > 1 ? ` ×${p.qty}` : ''}
                </Text>
                <Text style={styles.meta} numberOfLines={1}>
                  {dondeAhora(ix, p)}
                </Text>
              </View>
            </Pressable>
          ))}
          {needle && !shown.length ? (
            <Text style={styles.meta}>Nada con «{q.trim()}».</Text>
          ) : null}
        </SheetScrollView>
      </View>
    </BottomSheet>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    flex: { flex: 1 },
    pressed: { opacity: 0.7 },
    meta: { ...typography.caption, color: t.textSecondary },
    rowTitle: { ...typography.title, color: t.text },
    sheet: { gap: spacing.sm, paddingBottom: spacing.md },
    option: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      minHeight: TouchTarget.live,
      paddingVertical: spacing.xs,
    },
    input: {
      ...typography.body,
      color: t.text,
      backgroundColor: t.cardRaised,
      borderRadius: radii.md,
      paddingHorizontal: spacing.md,
      minHeight: TouchTarget.live,
    },
    results: { maxHeight: 360 },
  });
