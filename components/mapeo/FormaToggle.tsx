/**
 * «Todo» del mapeo en filas, en tarjetas de verdad o como la tabla del
 * documento: tres botoncitos al lado del buscador.
 */
import React, { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { MaterialIcons } from '@/components/ui/icons';
import { useTheme } from '@/hooks/useTheme';
import { h } from '@/utils/haptics';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';

export type FormaTodo = 'filas' | 'tarjetas' | 'tabla';

const FORMAS = [
  ['filas', 'view-agenda', 'Ver en filas'],
  ['tarjetas', 'grid-view', 'Ver en tarjetas'],
  ['tabla', 'table-chart', 'Ver como tabla, como el documento'],
] as const;

export default function FormaToggle({
  forma,
  onForma,
}: {
  forma: FormaTodo;
  onForma: (f: FormaTodo) => void;
}) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  return (
    <View style={styles.formas} accessibilityRole="tablist">
      {FORMAS.map(([f, icon, label]) => (
        <Pressable
          key={f}
          onPress={() => {
            h.select();
            onForma(f);
          }}
          hitSlop={2}
          accessibilityRole="tab"
          accessibilityState={{ selected: forma === f }}
          accessibilityLabel={label}
          style={({ pressed }) => [
            styles.forma,
            forma === f && styles.formaOn,
            pressed && styles.pressed,
          ]}
        >
          <MaterialIcons
            name={icon}
            size={20}
            color={forma === f ? t.text : t.textMuted}
          />
        </Pressable>
      ))}
    </View>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    formas: {
      flexDirection: 'row',
      gap: 2,
      padding: 2,
      borderRadius: radii.sm,
      backgroundColor: t.backgroundSunken,
      flexShrink: 0,
    },
    forma: {
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: TouchTarget.min - 8,
      minWidth: TouchTarget.min - 6,
      borderRadius: radii.sm - 2,
    },
    formaOn: { backgroundColor: t.card },
    pressed: { opacity: 0.7 },
  });
