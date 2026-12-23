/** La línea «En Coro X · al día» (`utils/listStatus.ts`). */
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { MaterialIcons } from '@/components/ui/icons';
import { useTheme } from '@/hooks/useTheme';
import type { StatusLine } from '@/utils/listStatus';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';

export default function StatusText({ line }: { line: StatusLine }) {
  const t = useTheme();
  const color = line.warn ? t.accentText : t.textSecondary;
  return (
    <View style={styles.row} accessibilityLiveRegion="polite">
      <MaterialIcons name={line.icon} size={18} color={color} />
      <Text style={[styles.text, { color }]}>{line.text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
  text: { ...typography.subhead, flexShrink: 1 },
});
