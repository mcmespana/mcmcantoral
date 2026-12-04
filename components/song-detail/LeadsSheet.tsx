/**
 * «Empieza» y «Solo» de una canción (`utils/songLeads.ts`): lo que en la hoja
 * de papel era un 🎺 o un 🎸 al lado del título. Un toque pone o quita; se
 * guarda al momento (en la lista, en el repertorio y, si diriges, en el
 * directo).
 */
import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PressableFeedback } from 'heroui-native';
import BottomSheet from '@/components/BottomSheet';
import { useTheme } from '@/hooks/useTheme';
import { INSTRUMENTOS, INSTRUMENTO_LABEL } from '@/services/live/protocol';
import {
  INSTRUMENTO_MARK,
  LEAD_KIND_LABEL,
  LEAD_KINDS,
  leadsOf,
  toggleLead,
  type LeadKind,
  type SongLeads,
} from '@/utils/songLeads';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { h } from '@/utils/haptics';

const HELP: Record<LeadKind, string> = {
  intro: 'Quién toca la melodía del principio.',
  solo: 'Quién tiene un solo por en medio.',
};

export default function LeadsSheet({
  songTitle,
  leads,
  onChange,
  onClose,
  note,
}: {
  /** La canción (sin ella, la hoja está cerrada). */
  songTitle: string | null;
  leads: SongLeads | null | undefined;
  onChange: (next: SongLeads) => void;
  onClose: () => void;
  /** Una línea al pie (dónde se guarda). */
  note?: string;
}) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const cur = leadsOf(leads);

  return (
    <BottomSheet
      visible={!!songTitle}
      onClose={onClose}
      title="Empieza y solos"
    >
      <View style={styles.body}>
        <Text style={styles.song} numberOfLines={2}>
          {songTitle}
        </Text>
        {LEAD_KINDS.map((kind) => (
          <View key={kind} style={styles.section}>
            <Text style={styles.label}>{LEAD_KIND_LABEL[kind]}</Text>
            <Text style={styles.help}>{HELP[kind]}</Text>
            <View style={styles.chips}>
              {INSTRUMENTOS.map((i) => {
                const on = !!cur[kind]?.includes(i);
                const mark = INSTRUMENTO_MARK[i];
                return (
                  <PressableFeedback
                    key={i}
                    onPress={() => {
                      h.tap();
                      onChange(toggleLead(cur, kind, i));
                    }}
                    style={[styles.chip, on && styles.chipOn]}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: on }}
                    accessibilityLabel={`${LEAD_KIND_LABEL[kind]}: ${INSTRUMENTO_LABEL[i]}`}
                  >
                    <PressableFeedback.Highlight />
                    <Text style={[styles.chipText, on && styles.chipTextOn]}>
                      {mark === 'bajo'
                        ? INSTRUMENTO_LABEL[i]
                        : `${mark} ${INSTRUMENTO_LABEL[i]}`}
                    </Text>
                  </PressableFeedback>
                );
              })}
            </View>
          </View>
        ))}
        {note ? <Text style={styles.note}>{note}</Text> : null}
      </View>
    </BottomSheet>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    body: { gap: spacing.md, paddingBottom: spacing.lg },
    song: { ...typography.h3, color: t.text },
    section: { gap: spacing.xs },
    label: { ...typography.sectionLabel, color: t.accentText },
    help: { ...typography.footnote, color: t.textSecondary },
    chips: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
      marginTop: spacing.xs,
    },
    chip: {
      minHeight: TouchTarget.min,
      paddingHorizontal: spacing.md,
      borderRadius: radii.pillFull,
      backgroundColor: t.cardRaised,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    chipOn: { backgroundColor: t.accentSoft },
    chipText: { ...typography.subhead, color: t.text, fontWeight: '600' },
    chipTextOn: { color: t.accentText },
    note: { ...typography.footnote, color: t.textMuted },
  });
