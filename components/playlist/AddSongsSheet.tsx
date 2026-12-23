/**
 * «Añadir canciones» a una lista (`15-flujos-playlists-y-directo.md`, P2): se
 * busca, se tocan todas las que hagan falta y no se cierra hasta «Listo».
 * Tocar una que ya está la quita. Busca en el cantoral guardado, sin red.
 */
import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PressableFeedback } from 'heroui-native';
import BottomSheet from '@/components/BottomSheet';
import SheetScrollView from '@/components/sheet/sheetScroll';
import SungDots from '@/components/playlist/SungDots';
import AppPrimaryButton from '@/components/ui/AppPrimaryButton';
import AppTextField from '@/components/ui/AppTextField';
import { MaterialIcons } from '@/components/ui/icons';
import { useCatalogSongs } from '@/hooks/useCatalog';
import { useChoirHistory } from '@/hooks/useChoirHistory';
import { useTheme } from '@/hooks/useTheme';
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

const MAX_RESULTS = 40;

export default function AddSongsSheet({
  visible,
  onClose,
  listName,
  inList,
  onAdd,
  onRemove,
  onBrowse,
}: {
  visible: boolean;
  onClose: () => void;
  listName: string;
  inList: (filename: string) => boolean;
  onAdd: (song: IndexedSong) => void;
  onRemove: (filename: string) => void;
  /** Ver el cantoral por categorías (con la hoja ya cerrada). */
  onBrowse?: () => void;
}) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const { data } = useCatalogSongs();
  const index = useMemo(() => buildSongIndex(data), [data]);
  const sung = useChoirHistory();
  const [query, setQuery] = useState('');
  /** Las de esta vez, la última primero: se ven sin buscar nada. */
  const [added, setAdded] = useState<IndexedSong[]>([]);
  const [browse, setBrowse] = useState(false);
  const typed = query.trim().length >= MIN_SONG_QUERY;
  const results = useMemo(
    () => (typed ? searchSongIndex(index, query, MAX_RESULTS) : added),
    [typed, index, query, added],
  );

  const [wasVisible, setWasVisible] = useState(false);
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setQuery('');
      setAdded([]);
    }
  }

  const toggle = (song: IndexedSong) => {
    if (inList(song.filename)) {
      h.remove();
      onRemove(song.filename);
      return;
    }
    h.add();
    onAdd(song);
    setAdded((list) => [
      song,
      ...list.filter((s) => s.filename !== song.filename),
    ]);
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Añadir canciones"
      onCloseComplete={() => {
        if (!browse) return;
        setBrowse(false);
        onBrowse?.();
      }}
    >
      <View style={styles.body}>
        <AppTextField
          value={query}
          onChangeText={setQuery}
          placeholder="Título, autor…"
          autoFocus
          autoCorrect={false}
          returnKeyType="search"
          accessibilityLabel="Buscar canciones para añadir"
        />
        <SheetScrollView
          style={styles.list}
          keyboardShouldPersistTaps="handled"
        >
          {results.map((song) => {
            const on = inList(song.filename);
            return (
              <PressableFeedback
                key={song.filename}
                onPress={() => toggle(song)}
                style={styles.row}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                accessibilityLabel={`${song.title}, ${song.categoryName}`}
              >
                <PressableFeedback.Highlight />
                <View style={styles.flex}>
                  <Text style={styles.title} numberOfLines={2}>
                    {song.title}
                  </Text>
                  <Text style={styles.sub} numberOfLines={1}>
                    {[song.categoryName, song.entry.key, song.author]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                  {sung.enabled ? (
                    <SungDots history={sung.history?.get(song.filename)} />
                  ) : null}
                </View>
                <MaterialIcons
                  name={on ? 'check-circle' : 'add-circle-outline'}
                  size={28}
                  color={on ? t.accentText : t.textSecondary}
                />
              </PressableFeedback>
            );
          })}
          {results.length ? null : (
            <Text style={styles.empty}>
              {typed
                ? 'No hay ninguna con eso.'
                : `Búscalas y tócalas: van a «${listName}».`}
            </Text>
          )}
          {onBrowse && !typed ? (
            <PressableFeedback
              onPress={() => {
                h.tap();
                setBrowse(true);
                onClose();
              }}
              style={styles.browse}
              accessibilityRole="button"
            >
              <PressableFeedback.Highlight />
              <Text style={styles.browseText}>
                Ver el cantoral por categorías
              </Text>
            </PressableFeedback>
          ) : null}
        </SheetScrollView>
        <AppPrimaryButton label="Listo" onPress={onClose} />
      </View>
    </BottomSheet>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    body: { gap: spacing.sm, paddingBottom: spacing.sm },
    list: { maxHeight: 380 },
    flex: { flex: 1, minWidth: 0 },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      minHeight: TouchTarget.live,
      paddingHorizontal: spacing.sm,
      paddingVertical: spacing.xs,
      borderRadius: radii.md,
      overflow: 'hidden',
    },
    title: { ...typography.body, fontWeight: '600', color: t.text },
    sub: { ...typography.footnote, color: t.textSecondary },
    empty: {
      ...typography.subhead,
      color: t.textSecondary,
      textAlign: 'center',
      paddingVertical: spacing.lg,
    },
    browse: {
      alignSelf: 'center',
      minHeight: TouchTarget.min,
      justifyContent: 'center',
      paddingHorizontal: spacing.md,
      borderRadius: radii.pillFull,
      overflow: 'hidden',
    },
    browseText: { ...typography.button, color: t.accentText },
  });
