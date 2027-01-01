/**
 * Elegir la canción de un momento de la misa: primero las que pegan, con su
 * razón y cuánto se han cantado (que informa, no ordena), y arriba un
 * buscador por si se quiere cualquier otra del cantoral.
 */
import React, { useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PressableFeedback } from 'heroui-native';
import BottomSheet from '@/components/BottomSheet';
import SheetScrollView from '@/components/sheet/sheetScroll';
import AppTextField from '@/components/ui/AppTextField';
import { MaterialIcons } from '@/components/ui/icons';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { useTheme } from '@/hooks/useTheme';
import type { SongsData } from '@/utils/filterSongsData';
import { h } from '@/utils/haptics';
import {
  buildSongIndex,
  MIN_SONG_QUERY,
  searchSongIndex,
} from '@/utils/songIndex';
import { cleanSongTitle } from '@/utils/songUtils';
import { candidateWhy, type MomentSuggestion } from '@/utils/sundaySongs';

const LIST_MAX_HEIGHT = 440;
const MAX_RESULTS = 40;

interface Props {
  moment: MomentSuggestion | null;
  songs: SongsData | null;
  /** Cuánto se ha cantado, en palabras (`null`: no se sabe). */
  sungText: (filename: string) => string | null;
  onClose: () => void;
  onPick: (moment: MomentSuggestion['moment'], filename: string) => void;
  onClear: (moment: MomentSuggestion['moment']) => void;
}

interface Row {
  filename: string;
  title: string;
  details: (string | null | undefined)[];
}

export default function CandidatesSheet(props: Props) {
  const { moment, onClose } = props;
  const pending = useRef<(() => void) | null>(null);
  return (
    <BottomSheet
      visible={!!moment}
      onClose={onClose}
      onCloseComplete={() => {
        const fn = pending.current;
        pending.current = null;
        fn?.();
      }}
      title={moment?.label}
    >
      {moment ? (
        <Content
          key={moment.moment}
          {...props}
          moment={moment}
          finish={(fn) => {
            pending.current = fn;
            onClose();
          }}
        />
      ) : null}
    </BottomSheet>
  );
}

function Content({
  moment,
  songs,
  sungText,
  onPick,
  onClear,
  finish,
}: Props & { moment: MomentSuggestion; finish: (fn: () => void) => void }) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const [query, setQuery] = useState('');
  const typed = query.trim().length >= MIN_SONG_QUERY;
  const index = useMemo(() => buildSongIndex(songs), [songs]);

  const rows: Row[] = typed
    ? searchSongIndex(index, query, MAX_RESULTS).map((s) => ({
        filename: s.filename,
        title: s.title,
        details: [s.categoryName, sungText(s.filename)],
      }))
    : moment.candidates.map((c) => ({
        filename: c.filename,
        title: c.title,
        details: [candidateWhy(c), sungText(c.filename)],
      }));

  return (
    <View style={styles.body}>
      <AppTextField
        value={query}
        onChangeText={setQuery}
        placeholder="Buscar en todo el cantoral"
        autoCorrect={false}
        returnKeyType="search"
        accessibilityLabel="Buscar en todo el cantoral"
      />
      <SheetScrollView
        style={styles.list}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {moment.chosen && !typed ? (
          <PressableFeedback
            onPress={() => {
              h.remove();
              finish(() => onClear(moment.moment));
            }}
            style={styles.row}
            accessibilityRole="button"
          >
            <PressableFeedback.Highlight />
            <Text style={styles.clear}>Dejar vacía</Text>
          </PressableFeedback>
        ) : null}
        {rows.map((r) => {
          const on = r.filename === moment.chosen?.filename;
          const title = cleanSongTitle(r.title);
          const details = r.details.filter(Boolean);
          return (
            <PressableFeedback
              key={r.filename}
              style={[styles.row, on && styles.rowOn]}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              accessibilityLabel={[title, ...details].join(', ')}
              onPress={() => {
                h.add();
                finish(() => onPick(moment.moment, r.filename));
              }}
            >
              <PressableFeedback.Highlight />
              <View style={styles.text}>
                <Text style={styles.title} numberOfLines={2}>
                  {title}
                </Text>
                {details.map((d) => (
                  <Text key={d} style={styles.detail} numberOfLines={1}>
                    {d}
                  </Text>
                ))}
              </View>
              {on ? (
                <MaterialIcons name="check" size={22} color={t.text} />
              ) : null}
            </PressableFeedback>
          );
        })}
        {rows.length ? null : (
          <Text style={styles.empty}>
            {typed
              ? 'No hay ninguna con eso.'
              : `${moment.emptyReason ?? 'No hay sugerencias'}. Puedes buscar cualquier otra.`}
          </Text>
        )}
      </SheetScrollView>
    </View>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    body: { gap: spacing.sm, paddingBottom: spacing.sm },
    list: { maxHeight: LIST_MAX_HEIGHT },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      minHeight: TouchTarget.live,
      paddingHorizontal: spacing.sm,
      paddingVertical: spacing.sm,
      borderRadius: radii.md,
      overflow: 'hidden',
    },
    rowOn: { backgroundColor: t.cardRaised },
    text: { flex: 1, minWidth: 0, gap: 2 },
    title: { ...typography.body, fontWeight: '600', color: t.text },
    detail: { ...typography.caption, color: t.textSecondary },
    clear: { ...typography.body, color: t.danger },
    empty: {
      ...typography.subhead,
      color: t.textSecondary,
      textAlign: 'center',
      paddingVertical: spacing.lg,
    },
  });
