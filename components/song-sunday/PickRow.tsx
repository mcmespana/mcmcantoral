/**
 * Una canción del cantoral al elegir para una casilla. Como en una tienda de
 * aplicaciones: la fila abre la canción y el botón de la derecha la elige.
 */
import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PressableFeedback } from 'heroui-native';
import KeyTag from '@/components/song-sunday/KeyTag';
import PressableScale from '@/components/ui/PressableScale';
import { MaterialIcons } from '@/components/ui/icons';
import spacing from '@/constants/spacing';
import { TouchTarget } from '@/constants/theme';
import typography from '@/constants/typography';
import { radii } from '@/constants/uiStyles';
import { useTheme } from '@/hooks/useTheme';
import type { Song } from '@/screens/song-list/songListData';
import { h } from '@/utils/haptics';
import { cleanSongTitle } from '@/utils/songUtils';

const NUMBER_COL = 28;
const PILL_H = 34;

interface Props {
  song: Song;
  /** Su número en la categoría; sin él, no se guarda la columna. */
  number?: string;
  /** De qué categoría es, si no se está en ella. */
  category?: string;
  /** Por qué pega, cuánto se ha cantado o la línea de la letra que casa. */
  notes: string[];
  selected: boolean;
  onOpen: (song: Song) => void;
  onPick: (song: Song) => void;
}

function PickRow({
  song,
  number,
  category,
  notes,
  selected,
  onOpen,
  onPick,
}: Props) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const title = cleanSongTitle(song.title);
  return (
    <View style={[styles.row, selected && styles.rowOn]}>
      <PressableFeedback
        onPress={() => {
          h.tap();
          onOpen(song);
        }}
        style={styles.song}
        accessibilityRole="button"
        accessibilityLabel={`Ver ${[
          number,
          title,
          category,
          song.author,
          ...notes,
        ]
          .filter(Boolean)
          .join(', ')}`}
      >
        <PressableFeedback.Highlight />
        {number !== undefined ? (
          <Text style={styles.number} numberOfLines={1}>
            {number}
          </Text>
        ) : null}
        <View style={styles.text}>
          <Text style={styles.title} numberOfLines={2}>
            {title}
          </Text>
          {category || song.author ? (
            <Text style={styles.author} numberOfLines={1}>
              {category ? (
                <Text style={styles.category}>{category}</Text>
              ) : null}
              {category && song.author ? '  ' : null}
              {song.author}
            </Text>
          ) : null}
          {notes.map((n) => (
            <Text key={n} style={styles.note} numberOfLines={1}>
              {n}
            </Text>
          ))}
        </View>
        <KeyTag songKey={song.key} />
      </PressableFeedback>
      <PressableScale
        onPress={() => {
          h.add();
          onPick(song);
        }}
        style={styles.pickTouch}
        accessibilityRole="button"
        accessibilityState={{ selected }}
        accessibilityLabel={`${selected ? 'Elegida' : 'Elegir'}: ${title}`}
      >
        <View style={[styles.pick, selected && styles.pickOn]}>
          {selected ? (
            <MaterialIcons name="check" size={18} color={t.background} />
          ) : null}
          <Text style={[styles.pickText, selected && styles.pickTextOn]}>
            {selected ? 'Elegida' : 'Elegir'}
          </Text>
        </View>
      </PressableScale>
    </View>
  );
}

export default React.memo(PickRow);

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: t.separator,
    },
    rowOn: { backgroundColor: t.card },
    song: {
      flex: 1,
      minWidth: 0,
      minHeight: TouchTarget.live,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm + spacing.xs,
      paddingVertical: spacing.sm + spacing.xs,
      paddingLeft: spacing.md,
      overflow: 'hidden',
    },
    number: {
      ...typography.subhead,
      fontWeight: '600',
      minWidth: NUMBER_COL,
      textAlign: 'right',
      fontVariant: ['tabular-nums'],
      color: t.textSecondary,
    },
    text: { flex: 1, minWidth: 0, gap: 2 },
    title: {
      ...typography.body,
      lineHeight: 21,
      fontWeight: '500',
      color: t.text,
    },
    author: {
      ...typography.caption,
      fontStyle: 'italic',
      color: t.textSecondary,
    },
    category: { fontStyle: 'normal', fontWeight: '600' },
    note: { ...typography.caption, color: t.textMuted },
    pickTouch: {
      alignSelf: 'stretch',
      minHeight: TouchTarget.min,
      justifyContent: 'center',
      paddingLeft: spacing.sm + spacing.xs,
      paddingRight: spacing.md,
    },
    pick: {
      minHeight: PILL_H,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.xs,
      paddingHorizontal: spacing.md - 2,
      borderRadius: radii.pillFull,
      backgroundColor: t.cardRaised,
    },
    pickOn: { backgroundColor: t.text },
    pickText: {
      ...typography.subhead,
      fontWeight: '600',
      color: t.accentText,
    },
    pickTextOn: { color: t.background },
  });
