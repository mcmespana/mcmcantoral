/**
 * Las lecturas de un domingo, para leerlas de verdad: una cada vez, el
 * Evangelio primero, con la letra y el aire de la sección Contigo de MCM App
 * (serif de 18, renglón de 30, párrafos separados). La usan la hoja de
 * lecturas y, en pantalla ancha, la columna de «Canciones para esta semana».
 */
import React, { useMemo, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import SegmentedControl from '@/components/ui/SegmentedControl';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import type { DailyReadings } from '@/hooks/useDailyReadings';
import { useTheme } from '@/hooks/useTheme';
import { readingBlocks } from '@/utils/readingText';

const PARTS = [
  { value: 'evangelio', label: 'Evangelio', title: 'Evangelio' },
  { value: 'lectura1', label: '1.ª lectura', title: 'Primera lectura' },
  { value: 'salmo', label: 'Salmo', title: 'Salmo' },
  { value: 'lectura2', label: '2.ª lectura', title: 'Segunda lectura' },
] as const;
type PartId = (typeof PARTS)[number]['value'];

export const hasReadings = (r: DailyReadings | null): r is DailyReadings =>
  !!r && PARTS.some((p) => !!r[p.value]?.texto?.trim());

export default function ReadingBody({ readings }: { readings: DailyReadings }) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const parts = PARTS.filter((p) => !!readings[p.value]?.texto?.trim());
  const [picked, setPicked] = useState<PartId>('evangelio');
  const part = parts.find((p) => p.value === picked) ?? parts[0];
  const reading = part ? readings[part.value] : undefined;
  const { paragraphs, notes } = useMemo(
    () => readingBlocks(reading?.texto),
    [reading?.texto],
  );
  if (!part || !reading) return null;

  return (
    <View style={styles.root}>
      {parts.length > 1 ? (
        <SegmentedControl
          options={parts}
          value={part.value}
          onChange={setPicked}
          accessibilityLabel="Qué lectura"
        />
      ) : null}
      <View style={styles.page}>
        {/* Qué lectura es ya lo dice la pestaña: aquí, de dónde sale. */}
        <Text
          style={styles.title}
          accessibilityRole="header"
          accessibilityLabel={`${part.title}, ${reading.cita ?? ''}`}
        >
          {reading.cita || part.title}
        </Text>
        <View style={styles.text}>
          {paragraphs.map((p, i) => (
            <Text key={i} style={styles.paragraph} selectable>
              {p.text}
              {p.response ? <Text style={styles.response}> R/.</Text> : null}
            </Text>
          ))}
        </View>
        {notes.map((n, i) => (
          <Text key={i} style={styles.note}>
            {n}
          </Text>
        ))}
      </View>
    </View>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    root: { gap: spacing.md },
    page: {
      backgroundColor: t.card,
      borderRadius: radii.xl,
      padding: spacing.lg - spacing.xs,
    },
    title: { ...typography.h2, color: t.text },
    text: { marginTop: spacing.md, gap: spacing.md },
    paragraph: {
      ...typography.h3,
      fontWeight: '400',
      lineHeight: 30,
      fontFamily: Platform.OS === 'ios' ? 'Palatino' : 'serif',
      color: t.text,
    },
    response: { fontWeight: '700', color: t.accentText },
    note: {
      ...typography.caption,
      lineHeight: 19,
      color: t.textSecondary,
      marginTop: spacing.lg,
    },
  });
