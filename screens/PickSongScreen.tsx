/**
 * Elegir la canción de una casilla de «Canciones para esta semana», con el
 * cantoral entero delante: se abre por la categoría de la casilla, se pasa a
 * cualquier otra sin salir de aquí y se busca en todas a la vez. Tocar una
 * canción la abre (y desde ella también se puede elegir); «Elegir» la pone en
 * la casilla y vuelve a la misa.
 * Doc viva: `docs/funcionalidades/CANTOS_DOMINGO.md`.
 */
import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ListSkeleton from '@/components/ListSkeleton';
import CategoryNav from '@/components/song-sunday/CategoryNav';
import PickRow from '@/components/song-sunday/PickRow';
import EmptyState from '@/components/ui/EmptyState';
import PressableScale from '@/components/ui/PressableScale';
import { MaterialIcons } from '@/components/ui/icons';
import spacing from '@/constants/spacing';
import { TouchTarget } from '@/constants/theme';
import typography from '@/constants/typography';
import { radii } from '@/constants/uiStyles';
import { useChoirHistory } from '@/hooks/useChoirHistory';
import { CHROME_MAX_FONT_SCALE } from '@/hooks/useLargeText';
import { useResponsiveLayout } from '@/hooks/useResponsiveLayout';
import { useSongTagIndex } from '@/hooks/useSongTags';
import { useSundaySongs } from '@/hooks/useSundaySongs';
import { useTheme } from '@/hooks/useTheme';
import {
  categoryRows,
  pickerCategories,
  searchRows,
  searchableSongs,
  type PickerRow,
} from '@/screens/song-list/pickerRows';
import { SONG_ROW_HEIGHT, type Song } from '@/screens/song-list/songListData';
import { openCantoral } from '@/utils/cantoralNavigation';
import { cantoralHref } from '@/utils/cantoralRoutes';
import { shortSongHistory } from '@/utils/choirHistory';
import type { SongEntry } from '@/utils/filterSongsData';
import { isIsoDate, isoDateLocal, targetSunday } from '@/utils/liturgicalDay';
import { massSlotOf, type MassSlotParams } from '@/utils/massSlot';
import { MIN_SONG_QUERY } from '@/utils/songIndex';
import { songNavItemFromEntry, songRouteParams } from '@/utils/songNavList';

/** La columna de categorías del iPad. */
const COLUMN_W = 260;

export default function PickSongScreen() {
  const params = useLocalSearchParams<MassSlotParams>();
  const [today] = useState(() => targetSunday(isoDateLocal()));
  const fecha = isIsoDate(params.fecha) ? params.fecha : today;
  const moment = massSlotOf(params.momento) ?? 'entrada';
  const { lista } = params;

  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const insets = useSafeAreaInsets();
  const layout = useResponsiveLayout();
  const headerHeight = useHeaderHeight();
  // En iOS la cabecera es de vidrio y va por encima: se le deja su sitio.
  const top = Platform.OS === 'ios' ? headerHeight : 0;

  const { mass, songs, loading, ready, choose } = useSundaySongs(fecha);
  const tagIndex = useSongTagIndex(songs);
  const slot = mass.find((m) => m.moment === moment)!;
  const { history } = useChoirHistory({ always: true });
  const [now] = useState(Date.now);

  /** La que se ha abierto a mano; si no, la de la casilla. */
  const [opened, setOpened] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [focused, setFocused] = useState(false);
  const category = opened ?? slot.categoryKey;
  const searching = query.trim().length >= MIN_SONG_QUERY;
  const list = useRef<React.ComponentRef<typeof FlatList<PickerRow>>>(null);

  const categories = useMemo(() => pickerCategories(songs), [songs]);
  const all = useMemo(
    () => (searching ? searchableSongs(songs, tagIndex) : []),
    [searching, songs, tagIndex],
  );
  const rows = useMemo(
    () =>
      searching
        ? searchRows(songs, all, query)
        : categoryRows(
            songs,
            category,
            tagIndex,
            category === slot.categoryKey ? slot : undefined,
          ),
    [searching, songs, all, query, tagIndex, category, slot],
  );

  const toTop = () =>
    list.current?.scrollToOffset({ offset: 0, animated: false });
  const openCategory = (key: string) => {
    setOpened(key);
    setQuery('');
    toTop();
  };

  const onPick = useCallback(
    (song: Song) => {
      choose(moment, song.filename);
      router.dismissTo(cantoralHref('SundaySongs', { fecha, lista }));
    },
    [choose, moment, fecha, lista],
  );
  const openFrom = useCallback(
    (song: Song, group: Song[]) =>
      openCantoral('SongDetail', {
        ...songRouteParams({
          filename: song.filename,
          // Se pasa de una a otra dentro de lo que se está mirando.
          list: group.map((s) =>
            songNavItemFromEntry(s as SongEntry & { filename: string }),
          ),
          currentIndex: group.findIndex((s) => s.filename === song.filename),
          source: 'category',
          firebaseCategory: song.homeCategory,
        }),
        fecha,
        momento: moment,
        lista,
      }),
    [fecha, moment, lista],
  );

  const renderItem = useCallback(
    ({ item }: { item: PickerRow }) => {
      if (item.kind === 'section') {
        return (
          <View style={styles.section}>
            <Text style={styles.sectionText} accessibilityRole="header">
              {item.title}
            </Text>
            {item.count ? (
              <Text style={styles.sectionCount}>{item.count}</Text>
            ) : null}
          </View>
        );
      }
      return (
        <PickRow
          song={item.song}
          number={item.number}
          category={item.category}
          note={item.note}
          sung={shortSongHistory(history?.get(item.song.filename), now)}
          selected={item.song.filename === slot.chosen?.filename}
          onOpen={(song) => openFrom(song, item.group)}
          onPick={onPick}
        />
      );
    },
    [styles, history, now, slot.chosen?.filename, openFrom, onPick],
  );

  const title = <Stack.Screen options={{ title: `Elegir: ${slot.label}` }} />;

  if (!ready || (loading && !categories.length)) {
    return (
      <>
        {title}
        <ListSkeleton
          isDark={t.isDark}
          rowHeight={SONG_ROW_HEIGHT}
          label="Cargando canciones"
        />
      </>
    );
  }

  const search = (
    <View style={[styles.search, focused && styles.searchOn]}>
      <MaterialIcons name="search" size={22} color={t.textMuted} />
      <TextInput
        value={query}
        onChangeText={(q) => {
          setQuery(q);
          toTop();
        }}
        placeholder="Buscar en todo el cantoral"
        placeholderTextColor={t.textMuted}
        maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
        style={styles.searchInput}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        autoCorrect={false}
        returnKeyType="search"
        accessibilityLabel="Buscar en todo el cantoral"
      />
      {query ? (
        <PressableScale
          onPress={() => setQuery('')}
          style={styles.erase}
          accessibilityRole="button"
          accessibilityLabel="Borrar la búsqueda"
        >
          <MaterialIcons name="cancel" size={20} color={t.textMuted} />
        </PressableScale>
      ) : null}
    </View>
  );
  const nav = (column: boolean) => (
    <CategoryNav
      categories={categories}
      selected={searching ? null : category}
      onSelect={openCategory}
      column={column}
      bottom={insets.bottom}
    />
  );

  return (
    <View
      style={[
        styles.container,
        layout.isWide && styles.columns,
        { paddingTop: top },
      ]}
    >
      {title}
      {layout.isWide ? <View style={styles.side}>{nav(true)}</View> : null}
      <View style={styles.main}>
        <View style={styles.searchWrap}>{search}</View>
        {layout.isWide ? null : <View style={styles.strip}>{nav(false)}</View>}
        <FlatList
          ref={list}
          data={rows}
          keyExtractor={(r) => r.key}
          renderItem={renderItem}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          automaticallyAdjustKeyboardInsets
          contentInsetAdjustmentBehavior="never"
          contentContainerStyle={{
            paddingBottom: insets.bottom + spacing.xl,
          }}
          initialNumToRender={14}
          ListEmptyComponent={
            <EmptyState
              icon="search-off"
              title={searching ? 'Sin resultados' : 'No hay canciones'}
              subtitle={
                searching
                  ? 'Prueba con otra palabra del título, de la letra o con el autor.'
                  : 'Esta categoría aún está vacía. Mira en otra.'
              }
            />
          }
        />
      </View>
    </View>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: t.background },
    columns: { flexDirection: 'row' },
    side: {
      width: COLUMN_W,
      borderRightWidth: StyleSheet.hairlineWidth,
      borderRightColor: t.separator,
    },
    main: { flex: 1, minWidth: 0 },
    searchWrap: { paddingHorizontal: spacing.md, paddingTop: spacing.sm },
    search: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      minHeight: TouchTarget.min,
      paddingHorizontal: spacing.sm + spacing.xs,
      borderRadius: radii.md,
      borderWidth: 1,
      borderColor: t.card,
      backgroundColor: t.card,
    },
    searchOn: { borderColor: t.accentText },
    searchInput: {
      ...typography.body,
      flex: 1,
      // Sin esto, en web no encoge y a 320 la ✕ se salía de la caja.
      minWidth: 0,
      minHeight: TouchTarget.min,
      color: t.text,
      // El anillo lo pinta la caja (`searchOn`).
      ...(Platform.OS === 'web' ? { outlineWidth: 0 } : null),
    },
    // 44 de toque, con la ✕ pegada al borde como la lupa.
    erase: {
      width: TouchTarget.min,
      height: TouchTarget.min,
      marginRight: -(spacing.sm + spacing.xs),
      alignItems: 'center',
      justifyContent: 'center',
    },
    strip: {
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: t.separator,
    },
    section: {
      flexDirection: 'row',
      alignItems: 'baseline',
      gap: spacing.sm,
      paddingHorizontal: spacing.md,
      paddingTop: spacing.lg,
      paddingBottom: spacing.xs,
    },
    sectionText: { ...typography.h3, color: t.text },
    sectionCount: {
      ...typography.subhead,
      fontVariant: ['tabular-nums'],
      color: t.textMuted,
    },
  });
