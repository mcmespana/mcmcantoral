/**
 * Material · ordenar y mover de sitio arrastrando (18/12/2026): la lista por
 * sitio y por su orden, sin mirar si está cogido. Mantener una cosa y
 * arrastrarla: se queda en el sitio de la cabecera que le quede encima
 * (`planDrop`). Las cabeceras no se mueven. Solo en el móvil (la lista que
 * arrastra no va en web; allí está «Mover a…»).
 */
import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import ReorderableList, {
  useReorderableDrag,
  type ReorderableListReorderEvent,
} from 'react-native-reorderable-list';
import { CategoryIcon } from '@/components/montaje/parts';
import { MaterialIcons } from '@/components/ui/icons';
import { useTheme } from '@/hooks/useTheme';
import { reorderRows, type Montaje, type ReorderRow } from '@/services/montaje';
import { h } from '@/utils/haptics';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';

export default function ReorderMaterial({
  montaje,
  onDrop,
  bottomSpace,
}: {
  montaje: Montaje;
  onDrop: (rows: ReorderRow[], from: number, to: number) => void;
  bottomSpace: number;
}) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const rows = useMemo(() => reorderRows(montaje), [montaje]);

  const onReorder = ({ from, to }: ReorderableListReorderEvent) => {
    h.select();
    onDrop(rows, from, to);
  };

  return (
    <ReorderableList
      data={rows}
      keyExtractor={(r) => r.key}
      onReorder={onReorder}
      renderItem={({ item }) => <Row row={item} styles={styles} />}
      ListHeaderComponent={
        <Text style={styles.help}>
          Mantén una cosa y arrástrala a su sitio. Se queda en el sitio que
          tenga encima.
        </Text>
      }
      contentContainerStyle={[styles.list, { paddingBottom: bottomSpace }]}
      contentInsetAdjustmentBehavior="automatic"
    />
  );
}

function Row({
  row,
  styles,
}: {
  row: ReorderRow;
  styles: ReturnType<typeof createStyles>;
}) {
  const t = useTheme();
  const drag = useReorderableDrag();
  if (row.k === 'site') {
    return (
      <Text style={styles.site} accessibilityRole="header">
        {row.site}
      </Text>
    );
  }
  const it = row.item;
  return (
    <Pressable
      onLongPress={() => {
        h.menuOpen();
        drag();
      }}
      delayLongPress={200}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel={`${it.name}, en ${it.site}`}
      accessibilityHint="Mantén y arrastra para moverla"
    >
      <CategoryIcon cat={it.cat} />
      <Text style={styles.name} numberOfLines={2}>
        {it.name}
      </Text>
      <Text style={styles.units}>×{it.units}</Text>
      <MaterialIcons name="drag-indicator" size={24} color={t.textMuted} />
    </Pressable>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    list: {
      padding: spacing.md,
      width: '100%',
      maxWidth: 720,
      alignSelf: 'center',
    },
    help: {
      ...typography.subhead,
      color: t.textSecondary,
      marginBottom: spacing.sm,
    },
    site: {
      ...typography.h3,
      color: t.text,
      paddingTop: spacing.md,
      paddingBottom: spacing.xs,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      backgroundColor: t.card,
      borderRadius: radii.md,
      paddingHorizontal: spacing.md,
      minHeight: TouchTarget.live,
      marginBottom: spacing.xs,
    },
    pressed: { opacity: 0.8 },
    name: { ...typography.title, color: t.text, flex: 1 },
    units: {
      ...typography.subhead,
      color: t.textSecondary,
      fontVariant: ['tabular-nums'],
    },
  });
