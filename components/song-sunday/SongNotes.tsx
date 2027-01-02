/**
 * Lo pequeño de una canción en «Canciones para esta semana», en una línea: por
 * qué pega («Agua») y cuánto se ha cantado («3 veces, hace 1 semana»). Se
 * distinguen por el tono; con la letra grande, la segunda baja.
 */
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { useTheme } from '@/hooks/useTheme';

export default function SongNotes({
  note,
  sung,
}: {
  note?: string | null;
  sung?: string | null;
}) {
  const t = useTheme();
  if (!note && !sung) return null;
  return (
    <View style={styles.row}>
      {note ? (
        <Text
          style={[styles.note, { color: t.textSecondary }]}
          numberOfLines={2}
        >
          {note}
        </Text>
      ) : null}
      {sung ? (
        <Text style={[styles.sung, { color: t.textMuted }]}>{sung}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: spacing.sm + spacing.xs,
  },
  note: { ...typography.caption, fontWeight: '500' },
  sung: { ...typography.caption, fontVariant: ['tabular-nums'] },
});
