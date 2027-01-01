/**
 * Pasar de una categoría a otra del cantoral sin salir de la pantalla: en el
 * móvil, una tira que se desliza (y que enseña siempre la que está puesta); en
 * el iPad, una columna con cuántas canciones tiene cada una.
 */
import React, { useMemo, useRef } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { PressableFeedback } from 'heroui-native';
import FilterChip from '@/components/ui/FilterChip';
import spacing from '@/constants/spacing';
import { TouchTarget } from '@/constants/theme';
import typography from '@/constants/typography';
import { radii } from '@/constants/uiStyles';
import { useTheme } from '@/hooks/useTheme';
import { h } from '@/utils/haptics';

export interface NavCategory {
  key: string;
  name: string;
  emoji: string;
  count: number;
}

export default function CategoryNav({
  categories,
  selected,
  onSelect,
  column = false,
  bottom = 0,
}: {
  categories: NavCategory[];
  /** `null` mientras se busca en todo el cantoral. */
  selected: string | null;
  onSelect: (key: string) => void;
  /** En columna (iPad) y no en tira. */
  column?: boolean;
  /** Hueco al final de la columna. */
  bottom?: number;
}) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const boxes = useRef(new Map<string, { x: number; width: number }>());
  const width = useRef(0);
  const placed = useRef(false);

  /** La elegida, en el centro: se ve que hay más a los dos lados. */
  const center = (key: string, animated: boolean) => {
    const box = boxes.current.get(key);
    if (!box || !width.current) return;
    placed.current = true;
    scroll.current?.scrollTo({
      x: Math.max(0, box.x - (width.current - box.width) / 2),
      animated,
    });
  };
  const select = (key: string) => {
    h.select();
    onSelect(key);
    center(key, true);
  };

  if (column) {
    return (
      <ScrollView
        style={styles.column}
        contentContainerStyle={[
          styles.columnContent,
          { paddingBottom: bottom + spacing.lg },
        ]}
        showsVerticalScrollIndicator={false}
        accessibilityRole="tablist"
      >
        {categories.map((c) => {
          const on = c.key === selected;
          return (
            <PressableFeedback
              key={c.key}
              onPress={() => select(c.key)}
              style={[styles.item, on && styles.itemOn]}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              accessibilityLabel={`${c.name}, ${c.count} canciones`}
            >
              <PressableFeedback.Highlight />
              <Text style={styles.emoji}>{c.emoji}</Text>
              <Text
                style={[styles.name, on && styles.nameOn]}
                numberOfLines={1}
              >
                {c.name}
              </Text>
              <Text style={styles.count}>{c.count}</Text>
            </PressableFeedback>
          );
        })}
      </ScrollView>
    );
  }

  return (
    <ScrollView
      ref={scroll}
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={styles.strip}
      accessibilityRole="tablist"
      onLayout={(e) => {
        width.current = e.nativeEvent.layout.width;
        if (!placed.current && selected) center(selected, false);
      }}
      // Con el contenido ya medido: antes no hay hasta dónde deslizar.
      onContentSizeChange={() => {
        if (!placed.current && selected) center(selected, false);
      }}
    >
      {categories.map((c) => (
        <View
          key={c.key}
          onLayout={(e) => {
            const { x, width: w } = e.nativeEvent.layout;
            boxes.current.set(c.key, { x, width: w });
            if (!placed.current && c.key === selected) center(c.key, false);
          }}
        >
          <FilterChip
            label={c.name}
            emoji={c.emoji}
            selected={c.key === selected}
            accessibilityRole="tab"
            onPress={() => select(c.key)}
          />
        </View>
      ))}
    </ScrollView>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    strip: {
      gap: spacing.sm,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
    },
    column: { flexGrow: 0 },
    columnContent: { padding: spacing.sm, gap: 2 },
    item: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      minHeight: TouchTarget.min,
      paddingHorizontal: spacing.sm + spacing.xs,
      borderRadius: radii.md,
      overflow: 'hidden',
    },
    itemOn: { backgroundColor: t.cardRaised },
    emoji: { ...typography.title },
    name: { ...typography.body, flex: 1, color: t.textSecondary },
    nameOn: { fontWeight: '600', color: t.text },
    count: {
      ...typography.subhead,
      fontVariant: ['tabular-nums'],
      color: t.textMuted,
    },
  });
