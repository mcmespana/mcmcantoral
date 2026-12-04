/**
 * «¿Para quién?» en la hoja de Tono y cejilla (`utils/songVoicing.ts`): lo
 * de **todos** (manda) o lo de un instrumento en esta canción («el piano, en
 * DO»). Un toque cambia a quién se le está cambiando; un punto marca los
 * instrumentos que ya tienen lo suyo.
 */
import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { PressableFeedback } from 'heroui-native';
import { useTheme } from '@/hooks/useTheme';
import {
  INSTRUMENTOS,
  INSTRUMENTO_LABEL,
  type Instrumento,
} from '@/services/live/protocol';
import { INSTRUMENTO_MARK } from '@/utils/songLeads';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { h } from '@/utils/haptics';

export type VoicingScopeValue = 'todos' | Instrumento;

export interface VoicingScopeProps {
  value: VoicingScopeValue;
  onChange: (v: VoicingScopeValue) => void;
  /** Los que ya tienen lo suyo en esta canción. */
  withParts: readonly Instrumento[];
  /** Los de este aparato: van primero. */
  mine?: readonly Instrumento[];
  /** «Suena DO, como todos» / «Para todos: SOL C/5». */
  note?: string;
  /** El tono de ese instrumento no cuadra con el de todos. */
  warn?: boolean;
  /** Quita lo suyo: vuelve a ir como todos. */
  onClear?: () => void;
  /**
   * Con un instrumento elegido, lo que la hoja enseña y cambia (el suyo); sin
   * él, lo de todos de siempre.
   */
  sheet?: {
    transpose: number;
    capoOverride: number | null;
    setTranspose: (n: number) => void;
    setCapo: (c: number | null) => void;
  } | null;
}

export default function VoicingScope({
  value,
  onChange,
  withParts,
  mine = [],
  note,
  warn,
  onClear,
}: VoicingScopeProps) {
  const t = useTheme();
  const styles = createStyles(t);
  const order: VoicingScopeValue[] = [
    'todos',
    ...mine,
    ...INSTRUMENTOS.filter((i) => !mine.includes(i)),
  ];
  return (
    <View style={styles.wrap}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chips}
        accessibilityRole="radiogroup"
        accessibilityLabel="¿Para quién?"
      >
        {order.map((v) => {
          const on = v === value;
          const has = v !== 'todos' && withParts.includes(v);
          const label = v === 'todos' ? 'Todos' : INSTRUMENTO_LABEL[v];
          const yours = v !== 'todos' && mine.includes(v);
          return (
            <PressableFeedback
              key={v}
              onPress={() => {
                h.select();
                onChange(v);
              }}
              style={[styles.chip, on && styles.chipOn]}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              accessibilityLabel={`${label}${yours ? ', el tuyo' : ''}${has ? ', tiene lo suyo' : ''}`}
            >
              <PressableFeedback.Highlight />
              <Text style={[styles.chipText, on && styles.chipTextOn]}>
                {v === 'todos'
                  ? 'Todos'
                  : `${INSTRUMENTO_MARK[v] === 'bajo' ? '' : `${INSTRUMENTO_MARK[v]} `}${label}`}
              </Text>
              {yours ? (
                <Text style={[styles.yours, on && styles.chipTextOn]}>tú</Text>
              ) : null}
              {has ? <View style={[styles.dot, on && styles.dotOn]} /> : null}
            </PressableFeedback>
          );
        })}
      </ScrollView>
      {note || onClear ? (
        <View style={styles.noteRow}>
          {note ? (
            <Text
              style={[styles.note, warn && styles.warn]}
              accessibilityLiveRegion="polite"
            >
              {warn ? '⚠ ' : ''}
              {note}
            </Text>
          ) : (
            <View style={styles.flex} />
          )}
          {onClear ? (
            <PressableFeedback
              onPress={() => {
                h.tap();
                onClear();
              }}
              style={styles.clear}
              accessibilityRole="button"
              accessibilityLabel="Que vaya como todos"
            >
              <PressableFeedback.Highlight />
              <Text style={styles.clearText}>Como todos</Text>
            </PressableFeedback>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    wrap: { gap: spacing.sm },
    flex: { flex: 1 },
    chips: { gap: spacing.sm, paddingRight: spacing.sm },
    chip: {
      minHeight: TouchTarget.min,
      paddingHorizontal: spacing.md,
      borderRadius: radii.pillFull,
      backgroundColor: t.cardRaised,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      overflow: 'hidden',
    },
    chipOn: { backgroundColor: t.accent },
    chipText: { ...typography.button, color: t.text, fontWeight: '600' },
    chipTextOn: { color: t.onAccent },
    yours: { ...typography.micro, color: t.textMuted, fontWeight: '700' },
    dot: {
      width: 7,
      height: 7,
      borderRadius: radii.pillFull,
      backgroundColor: t.accentText,
    },
    dotOn: { backgroundColor: t.onAccent },
    noteRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    note: { ...typography.caption, color: t.textSecondary, flex: 1 },
    warn: { color: t.danger, fontWeight: '600' },
    clear: {
      minHeight: TouchTarget.min,
      paddingHorizontal: spacing.md,
      justifyContent: 'center',
      borderRadius: radii.pillFull,
      overflow: 'hidden',
    },
    clearText: { ...typography.button, color: t.accentText, fontWeight: '600' },
  });
