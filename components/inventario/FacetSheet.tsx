/**
 * Elegir valores de un filtro del inventario (`13-inventario-tecnico.md`
 * I-12): una hoja con la lista y cuántas unidades saldrían con cada uno.
 * Se eligen varios (O dentro del filtro); «Quitar» los deja todos.
 * Lo que daría 0 sale tenue pero se puede elegir igual.
 */
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import BottomSheet from '@/components/BottomSheet';
import SheetScrollView from '@/components/sheet/sheetScroll';
import { MaterialIcons } from '@/components/ui/icons';
import { CatIcon, ZoneDot } from '@/components/inventario/parts';
import { useTheme } from '@/hooks/useTheme';
import { TouchTarget } from '@/constants/theme';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import type { ZoneColor } from '@/services/inventario';
import { h } from '@/utils/haptics';

export interface FacetOption {
  id: string;
  label: string;
  n: number;
  color?: ZoneColor;
  /** Icono de categoría. */
  cat?: string;
  /** Sangría (lugares dentro de lugares). */
  depth?: number;
}

export default function FacetSheet({
  visible,
  onClose,
  title,
  options,
  selected,
  onChange,
}: {
  visible: boolean;
  onClose: () => void;
  title: string;
  options: FacetOption[];
  selected: string[];
  onChange: (ids: string[]) => void;
}) {
  const t = useTheme();
  const styles = createStyles(t);
  const set = new Set(selected);
  const toggle = (id: string) => {
    h.select();
    const next = new Set(set);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onChange([...next]);
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={title}
      headerRight={
        selected.length ? (
          <Pressable
            onPress={() => {
              h.select();
              onChange([]);
            }}
            accessibilityRole="button"
            style={styles.clear}
          >
            <Text style={styles.clearText}>Quitar</Text>
          </Pressable>
        ) : undefined
      }
    >
      <SheetScrollView contentContainerStyle={styles.list}>
        {options.map((o) => {
          const on = set.has(o.id);
          return (
            <Pressable
              key={o.id}
              onPress={() => toggle(o.id)}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              accessibilityLabel={`${o.label}, ${o.n}`}
              style={({ pressed }) => [
                styles.row,
                { paddingLeft: spacing.sm + (o.depth ?? 0) * spacing.lg },
                pressed && { backgroundColor: t.accentSoft },
              ]}
            >
              <MaterialIcons
                name={on ? 'check-box' : 'check-box-outline-blank'}
                size={24}
                color={on ? t.accentText : t.textMuted}
              />
              {o.cat ? <CatIcon cat={o.cat} /> : null}
              {o.color ? <ZoneDot color={o.color} size={12} /> : null}
              <Text
                style={[styles.label, !o.n && !on && styles.dim]}
                numberOfLines={1}
              >
                {o.label}
              </Text>
              <Text style={[styles.n, !o.n && styles.dim]}>{o.n}</Text>
            </Pressable>
          );
        })}
        <View style={styles.end} />
      </SheetScrollView>
    </BottomSheet>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    list: { paddingBottom: spacing.md },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      minHeight: TouchTarget.live,
      paddingRight: spacing.sm,
    },
    label: { ...typography.body, color: t.text, flex: 1 },
    n: {
      ...typography.subhead,
      color: t.textSecondary,
      fontVariant: ['tabular-nums'],
    },
    dim: { opacity: 0.5 },
    clear: {
      minHeight: TouchTarget.min,
      justifyContent: 'center',
      paddingHorizontal: spacing.sm,
    },
    clearText: { ...typography.button, color: t.accentText },
    end: { height: spacing.md },
  });
