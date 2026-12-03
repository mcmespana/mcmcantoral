/**
 * «Otra canción» desde el Atril, sin salir de la lista que se toca
 * (`utils/atrilList.ts`). Lo que pasa en un ensayo o en directo:
 *
 *  - **Tocarla ya, sin meterla** (tocar la fila): se abre **suelta**; la
 *    lista no se pierde y «Siguiente» sigue por donde se iba.
 *  - **Siguiente**: entra en la lista justo detrás de la de ahora.
 *  - **Al final**: entra la última.
 *
 * Si diriges y la lista es la del directo, lo que se añade lo ven todos.
 * Busca sin tildes en todo el cantoral (`utils/songIndex.ts`), sin red.
 */
import React, { useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { PressableFeedback } from 'heroui-native';
import BottomSheet from '@/components/BottomSheet';
import AppTextField from '@/components/ui/AppTextField';
import { MaterialIcons } from '@/components/ui/icons';
import { useTheme } from '@/hooks/useTheme';
import { useCatalogSongs } from '@/hooks/useCatalog';
import {
  buildSongIndex,
  MIN_SONG_QUERY,
  searchSongIndex,
  type IndexedSong,
} from '@/utils/songIndex';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { h } from '@/utils/haptics';

const MAX_RESULTS = 30;

export type AddWhere = 'next' | 'end';

export default function SongPickerSheet({
  visible,
  onClose,
  onPlay,
  onAdd,
  inList,
}: {
  visible: boolean;
  onClose: () => void;
  /** Tocarla ya (suelta, o ir a ella si ya está en la lista). */
  onPlay: (song: IndexedSong) => void;
  /** Meterla en la lista. Sin él (sigues un directo), solo se toca. */
  onAdd?: (song: IndexedSong, where: AddWhere) => void;
  /** Ya está en la lista (se dice, y tocarla lleva a ella). */
  inList: (filename: string) => boolean;
}) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const { data } = useCatalogSongs();
  const index = useMemo(() => buildSongIndex(data), [data]);
  const [query, setQuery] = useState('');
  const results = useMemo(
    () => searchSongIndex(index, query, MAX_RESULTS),
    [index, query],
  );

  const close = () => {
    setQuery('');
    onClose();
  };

  return (
    <BottomSheet visible={visible} onClose={close} title="Otra canción">
      <View style={styles.body}>
        <AppTextField
          value={query}
          onChangeText={setQuery}
          placeholder="Título, autor…"
          autoFocus
          autoCorrect={false}
          returnKeyType="search"
          accessibilityLabel="Buscar una canción"
        />
        <Text style={styles.hint}>
          {onAdd
            ? 'Toca una para tocarla ya, sin meterla en la lista. «Siguiente» o «Al final» la añaden.'
            : 'Toca una para abrirla. La lista la lleva quien dirige.'}
        </Text>
        <FlatList
          data={results}
          keyExtractor={(s) => s.filename}
          keyboardShouldPersistTaps="handled"
          style={styles.list}
          ListEmptyComponent={
            <Text style={styles.empty}>
              {query.trim().length < MIN_SONG_QUERY
                ? 'Escribe al menos dos letras.'
                : 'No hay ninguna con eso.'}
            </Text>
          }
          renderItem={({ item }) => {
            const already = inList(item.filename);
            const sub = [
              item.categoryName,
              item.entry.key,
              already ? 'ya está en la lista' : null,
            ]
              .filter(Boolean)
              .join(' · ');
            return (
              <View style={styles.row}>
                <PressableFeedback
                  onPress={() => {
                    h.navigate();
                    onPlay(item);
                    close();
                  }}
                  style={styles.main}
                  accessibilityRole="button"
                  accessibilityLabel={
                    already
                      ? `Ir a ${item.title}, que ya está en la lista`
                      : `Tocar ya ${item.title}, sin añadirla`
                  }
                >
                  <PressableFeedback.Highlight />
                  <MaterialIcons
                    name={already ? 'playlist-play' : 'play-arrow'}
                    size={22}
                    color={t.accentText}
                  />
                  <View style={styles.flex}>
                    <Text style={styles.title} numberOfLines={1}>
                      {item.title}
                    </Text>
                    <Text style={styles.sub} numberOfLines={1}>
                      {sub}
                    </Text>
                  </View>
                </PressableFeedback>
                {onAdd && !already ? (
                  <>
                    <Chip
                      label="Siguiente"
                      a11y={`Añadir ${item.title} como la siguiente`}
                      onPress={() => {
                        onAdd(item, 'next');
                        close();
                      }}
                      styles={styles}
                    />
                    <Chip
                      label="Al final"
                      a11y={`Añadir ${item.title} al final de la lista`}
                      onPress={() => {
                        onAdd(item, 'end');
                        close();
                      }}
                      styles={styles}
                    />
                  </>
                ) : null}
              </View>
            );
          }}
        />
      </View>
    </BottomSheet>
  );
}

function Chip({
  label,
  a11y,
  onPress,
  styles,
}: {
  label: string;
  a11y: string;
  onPress: () => void;
  styles: ReturnType<typeof createStyles>;
}) {
  return (
    <PressableFeedback
      onPress={() => {
        h.tap();
        onPress();
      }}
      style={styles.chip}
      accessibilityRole="button"
      accessibilityLabel={a11y}
    >
      <PressableFeedback.Highlight />
      <Text style={styles.chipText} numberOfLines={1}>
        {label}
      </Text>
    </PressableFeedback>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    body: { gap: spacing.sm, paddingBottom: spacing.md },
    hint: { ...typography.footnote, color: t.textSecondary },
    list: { maxHeight: 420 },
    empty: {
      ...typography.subhead,
      color: t.textMuted,
      textAlign: 'center',
      paddingVertical: spacing.lg,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      minHeight: TouchTarget.live,
    },
    main: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      minHeight: TouchTarget.live,
      paddingHorizontal: spacing.sm,
      borderRadius: radii.md,
      overflow: 'hidden',
    },
    flex: { flex: 1, minWidth: 0 },
    title: { ...typography.body, fontWeight: '600', color: t.text },
    sub: { ...typography.footnote, color: t.textSecondary },
    chip: {
      minHeight: TouchTarget.min,
      paddingHorizontal: spacing.md,
      borderRadius: radii.pillFull,
      backgroundColor: t.cardRaised,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    chipText: { ...typography.subhead, fontWeight: '600', color: t.text },
  });
