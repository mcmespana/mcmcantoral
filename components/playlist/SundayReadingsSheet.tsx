/**
 * Las lecturas del próximo domingo, para leerlas antes de elegir los cantos,
 * y debajo las canciones que pegan con ellas, con su motivo en una o dos
 * palabras (`utils/sundaySongs.ts`, sin IA). Se añaden con un toque.
 */
import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PressableFeedback } from 'heroui-native';
import BottomSheet from '@/components/BottomSheet';
import ReadingBody from '@/components/song-sunday/ReadingBody';
import { MaterialIcons } from '@/components/ui/icons';
import { SelectedTick, themeColors } from '@/constants/colors';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { radii } from '@/constants/uiStyles';
import { useColorScheme } from '@/hooks/useColorScheme';
import { useDailyReadings } from '@/hooks/useDailyReadings';
import { h } from '@/utils/haptics';
import { cleanSongTitle } from '@/utils/songUtils';
import {
  isoDateLocal,
  liturgicalDayOf,
  longDateEs,
  targetSunday,
} from '@/utils/liturgicalDay';
import { candidateWhy, suggestMass } from '@/utils/sundaySongs';
import SheetScrollView from '@/components/sheet/sheetScroll';

interface SongLite {
  title: string;
  filename: string;
  author?: string;
  content?: string;
}

interface Props {
  visible: boolean;
  onClose: () => void;
  songsData: Record<
    string,
    { categoryTitle: string; songs: SongLite[] }
  > | null;
  isSelected: (filename: string) => boolean;
  onAdd: (filename: string) => void;
  onRemove: (filename: string) => void;
  /** Domingo a leer (`YYYY-MM-DD`); por defecto, el próximo. */
  date?: string;
  /** Sin la lista de cantos: solo las lecturas (desde «Este domingo»). */
  readingsOnly?: boolean;
}

/** Cuántas se proponen de cada parte de la misa. */
const PER_MOMENT = 2;

export default function SundayReadingsSheet(props: Props) {
  return (
    <BottomSheet
      visible={props.visible}
      onClose={props.onClose}
      title="Lecturas del domingo"
      paddingHorizontal={0}
    >
      {props.visible ? <Content {...props} /> : null}
    </BottomSheet>
  );
}

function Content({
  songsData,
  isSelected,
  onAdd,
  onRemove,
  date: dateProp,
  readingsOnly,
}: Props) {
  const isDark = useColorScheme() === 'dark';
  const theme = themeColors(isDark);
  const date = useMemo(
    () => dateProp ?? targetSunday(isoDateLocal()),
    [dateProp],
  );
  const { readings, isLoading } = useDailyReadings(date);
  const parts = useMemo(
    () =>
      [
        { id: 'lectura1', r: readings?.lectura1 },
        { id: 'salmo', r: readings?.salmo },
        { id: 'lectura2', r: readings?.lectura2 },
        { id: 'evangelio', r: readings?.evangelio },
      ].filter((p) => !!p.r?.texto),
    [readings],
  );

  // Las mismas reglas que «Canciones para esta semana»: las dos que mejor
  // pegan de cada parte de la misa, en su orden.
  const matches = useMemo(() => {
    if (!parts.length || readingsOnly) return [];
    const seen = new Set<string>();
    return suggestMass(liturgicalDayOf(date), songsData, { readings }).flatMap(
      (m) =>
        m.candidates
          .filter((c) => candidateWhy(c) && !seen.has(c.filename))
          .slice(0, PER_MOMENT)
          .map((c) => {
            seen.add(c.filename);
            return {
              filename: c.filename,
              title: cleanSongTitle(c.title),
              details: `${m.label}, ${candidateWhy(c)}`,
            };
          }),
    );
  }, [parts, date, songsData, readings, readingsOnly]);

  return (
    <SheetScrollView
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <Text style={[styles.date, { color: theme.textSecondary }]}>
        {[longDateEs(date), readings?.info?.titulo].filter(Boolean).join('\n')}
      </Text>

      {isLoading && !readings ? (
        <Text style={[styles.empty, { color: theme.textSecondary }]}>
          Cargando las lecturas…
        </Text>
      ) : !parts.length ? (
        <Text style={[styles.empty, { color: theme.textSecondary }]}>
          Las lecturas de ese domingo aún no están disponibles.
        </Text>
      ) : (
        <ReadingBody readings={readings!} />
      )}

      {parts.length > 0 && !readingsOnly && (
        <>
          <Text
            style={[styles.section, { color: theme.text }]}
            accessibilityRole="header"
          >
            Pegan con este domingo
          </Text>
          {matches.length === 0 ? (
            <Text style={[styles.empty, { color: theme.textSecondary }]}>
              Ninguna canción del cantoral va de lo mismo.
            </Text>
          ) : (
            <View
              style={[
                styles.group,
                { backgroundColor: theme.backgroundSunken },
              ]}
            >
              {matches.map((m, i) => {
                const selected = isSelected(m.filename);
                return (
                  <View
                    key={m.filename}
                    style={[
                      styles.match,
                      i > 0 && {
                        borderTopWidth: StyleSheet.hairlineWidth,
                        borderTopColor: theme.separator,
                      },
                    ]}
                  >
                    <View style={styles.matchInfo}>
                      <Text
                        style={[styles.matchTitle, { color: theme.text }]}
                        numberOfLines={3}
                      >
                        {m.title}
                      </Text>
                      <Text
                        style={[
                          styles.matchWords,
                          { color: theme.textSecondary },
                        ]}
                        numberOfLines={2}
                      >
                        {m.details}
                      </Text>
                    </View>
                    <PressableFeedback
                      onPress={() => {
                        if (selected) {
                          h.remove();
                          onRemove(m.filename);
                        } else {
                          h.add();
                          onAdd(m.filename);
                        }
                      }}
                      style={styles.add}
                      hitSlop={6}
                      accessibilityRole="button"
                      accessibilityLabel={
                        selected
                          ? `Quitar ${m.title} de la playlist`
                          : `Añadir ${m.title} a la playlist`
                      }
                    >
                      <MaterialIcons
                        name={selected ? 'check-circle' : 'add-circle-outline'}
                        size={26}
                        color={
                          selected
                            ? SelectedTick[isDark ? 'dark' : 'light']
                            : theme.link
                        }
                      />
                    </PressableFeedback>
                  </View>
                );
              })}
            </View>
          )}
        </>
      )}
    </SheetScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.lg,
    gap: spacing.md,
  },
  date: { ...typography.subhead },
  empty: { ...typography.body, paddingVertical: spacing.md },
  group: { borderRadius: radii.lg, overflow: 'hidden' },
  section: { ...typography.h3, marginTop: spacing.sm },
  match: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: spacing.md,
    paddingRight: spacing.sm,
    minHeight: 56,
    gap: spacing.sm,
  },
  matchInfo: { flex: 1, paddingVertical: spacing.sm },
  matchTitle: { ...typography.title },
  matchWords: { ...typography.caption, marginTop: 2 },
  add: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
