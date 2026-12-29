import {
  subcategoryChipLabels,
  type Subcategory,
} from '@/utils/songCategories';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { useTabBarPaddingBottom } from '@/hooks/useTabBarClearance';
import EmptyState from '@/components/ui/EmptyState';
import { useState, useMemo, useLayoutEffect, useCallback, useRef } from 'react';
import { useGestureHint } from '@/hooks/useGestureHint';
import {
  FlatList,
  Text,
  View,
  Platform,
  TouchableOpacity,
  TextInput,
  ScrollView,
} from 'react-native';
import { ObserveInteractiveMarker } from 'expo-observe';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColorScheme } from '@/hooks/useColorScheme';
import { useResponsiveLayout } from '@/hooks/useResponsiveLayout';
import ListSkeleton from '@/components/ListSkeleton';
import { useCatalogSongs } from '@/hooks/useCatalog';
import { useLocalSearchParams } from 'expo-router';
import FilterChip from '@/components/ui/FilterChip';
import { useNavigation } from 'expo-router/react-navigation';
import { openCantoral } from '@/utils/cantoralNavigation';
import { songRouteParams } from '@/utils/songNavList';
import { useSelectedSongs } from '@/contexts/SelectedSongsContext';
import { useListVocab } from '@/hooks/useListVocab';
import { displayListName } from '@/utils/vocab';
import SongListItem from '@/components/SongListItem';
import ContextMenuSheet, {
  type ContextMenuAction,
} from '@/components/ContextMenuSheet';
import { MaterialIcons } from '@/components/ui/icons';
import { extractSongMedia, mediaKinds } from '@/types/songMedia';
import { useSongTagIndex } from '@/hooks/useSongTags';
import { useHiddenTags } from '@/hooks/useHiddenTags';
import TagContextBar from '@/components/song-tags/TagContextBar';
import TagCloudSheet from '@/components/song-tags/TagCloudSheet';
import {
  coOccurringTags,
  parseTagCategoryId,
  resolveTag,
  tagsTitle,
  type ResolvedTag,
} from '@/utils/songTags';
import { useSongListTags } from '@/hooks/useSongListTags';
import HiddenSongsNote from '@/components/song-tags/HiddenSongsNote';
import { h } from '@/utils/haptics';
import { usePullToRefresh } from '@/hooks/usePullToRefresh';
import { shareText } from '@/utils/shareText';
import { useToast } from '@/contexts/AppToastContext';
import { extractTrailingEmoji, stripCategoryPrefix } from '@/utils/songUtils';
import { lyricSnippet } from '@/utils/lyricSearch';
import { themeColors } from '@/constants/colors';
import { cantoralHeaderTint } from '@/utils/cantoralHeader';
import {
  buildSongList,
  buildTagSongList,
  ERROR_COPY,
  getSongsData,
  LIST_INSET_WIDE,
  searchSongs,
  songCountLabel,
  SONG_ROW_HEIGHT,
  subcategoryLabel,
  TAG_LIST_INSET,
  toGroupedRows,
  toLyricRows,
  type ListRow,
  type Song,
  type SongCategory,
  type SongListError,
} from '@/screens/song-list/songListData';
import { createStyles } from '@/screens/song-list/styles';

/** También busca por etiqueta; aquí no se dice, para que quepa en el móvil. */
const SEARCH_PLACEHOLDER = 'Título, letra o autor';

export default function SongsListScreen() {
  const navigation = useNavigation();
  const params = useLocalSearchParams<{
    categoryId?: string;
    categoryName?: string;
    /** Entrar ya filtrado por una subcategoría (chips de Inicio). */
    sub?: string;
  }>();
  const categoryId = params.categoryId ?? '__ALL__';
  const categoryName = params.categoryName ?? '';
  const {
    data: firebaseSongs,
    loading: loadingSongs,
    offline,
    refresh,
  } = useCatalogSongs() as {
    data: Record<string, SongCategory> | null;
    loading: boolean;
    offline: boolean;
    refresh: () => Promise<void>;
  };
  const songsData = useMemo(() => getSongsData(firebaseSongs), [firebaseSongs]);
  const scheme = useColorScheme();
  const insets = useSafeAreaInsets();
  const layout = useResponsiveLayout();
  // Se registra con la clave del tab igual que CategoriesScreen: gana el
  // último montado, así el re-tap sube ESTA lista mientras se está viendo.
  const listRef = useRef<FlatList>(null);
  const contentPaddingBottom = useTabBarPaddingBottom();
  const styles = useMemo(
    () =>
      createStyles(
        scheme || 'light',
        insets.bottom,
        layout.isWide,
        layout.readableMaxWidth,
      ),
    [scheme, insets.bottom, layout.isWide, layout.readableMaxWidth],
  );
  const isDark = scheme === 'dark';
  const { refreshControl } = usePullToRefresh(
    refresh,
    cantoralHeaderTint(isDark),
  );
  // El margen lateral de la columna: lo que sale de borde a borde (los
  // carruseles de chips) lo anula y lo devuelve como padding.
  const listInset = layout.isWide ? LIST_INSET_WIDE : TAG_LIST_INSET;
  // El «+» va SIEMPRE a una playlist (la destino), nunca a la copia de un
  // repertorio de evento que se esté tocando (`12-playlists-y-eventos.md` §4).
  const {
    addToPlaylist,
    removeFromPlaylist: removeSong,
    isInPlaylist: isSongSelected,
    getPlaylistSong: getSelectedSong,
  } = useSelectedSongs();
  const v = useListVocab();
  const addSong = useCallback(
    (filename: string) => {
      addToPlaylist(filename);
    },
    [addToPlaylist],
  );
  const [search, setSearch] = useState('');
  // Web: el campo pinta su propio anillo al enfocarlo (el del navegador era
  // un rectángulo dentro de la caja redondeada).
  const [searchFocused, setSearchFocused] = useState(false);
  const { toast } = useToast();

  // ── Modo etiqueta ────────────────────────────────────────────────────────
  // La categoría virtual `__TAG__:<slug>` (hermana de `__ALL__`) hereda gratis
  // la lista, el buscador, el swipe para añadir a la playlist y el estado
  // vacío. El cruce de etiquetas vive en estado LOCAL: cada refinamiento es un
  // cambio dentro de la misma pantalla, no una pantalla nueva, así que "atrás"
  // siempre devuelve al cantoral y no a un cruce intermedio.
  const isTagMode = useMemo(
    () => parseTagCategoryId(categoryId) !== null,
    [categoryId],
  );
  const [activeSlugs, setActiveSlugs] = useState<string[]>(
    () => parseTagCategoryId(categoryId) ?? [],
  );
  // Ajuste de estado al cambiar de prop, no `useEffect`: si algún día se llega
  // a esta misma pantalla con otra etiqueta sin remontarla, el cruce se
  // reinicia en el MISMO render, sin un fotograma con la lista anterior.
  const [prevCategoryId, setPrevCategoryId] = useState(categoryId);
  if (prevCategoryId !== categoryId) {
    setPrevCategoryId(categoryId);
    setActiveSlugs(parseTagCategoryId(categoryId) ?? []);
  }
  const tagIndex = useSongTagIndex(songsData);
  const [showTagSheet, setShowTagSheet] = useState(false);
  const pendingTagRef = useRef<ResolvedTag | null>(null);

  const { songs, error, subcategories } = useMemo<{
    songs: Song[];
    error: SongListError | null;
    subcategories?: Subcategory[];
  }>(
    () =>
      isTagMode
        ? buildTagSongList(songsData, activeSlugs, tagIndex)
        : buildSongList(songsData, categoryId, tagIndex),
    [songsData, categoryId, isTagMode, activeSlugs, tagIndex],
  );

  const activeTags = useMemo(
    () => activeSlugs.map((slug) => resolveTag(slug, tagIndex)),
    [activeSlugs, tagIndex],
  );
  // Candidatas de refinamiento sobre el resultado SIN filtrar por el buscador:
  // así la barra no baila mientras se escribe.
  // Las etiquetas que la persona ha ocultado no se ofrecen para combinar.
  const { hiddenSlugs } = useHiddenTags();
  const candidateTags = useMemo(
    () =>
      isTagMode
        ? coOccurringTags(songs, activeSlugs, tagIndex).filter(
            (t) => !hiddenSlugs.has(t.slug),
          )
        : [],
    [isTagMode, songs, activeSlugs, tagIndex, hiddenSlugs],
  );

  const { visibleSongs, hiddenCount, revealHidden, featuredFor } =
    useSongListTags(songs, {
      tagIndex,
      hiddenSlugs,
      inCategory: !isTagMode && categoryId !== '__ALL__',
    });

  const handleAddTag = useCallback((tag: ResolvedTag) => {
    setActiveSlugs((prev) =>
      prev.includes(tag.slug) ? prev : [...prev, tag.slug],
    );
  }, []);

  // Soltar la última etiqueta activa es salir de la pantalla: una lista de
  // etiqueta sin etiqueta no es nada.
  const handleRemoveTag = useCallback(
    (tag: ResolvedTag) => {
      if (activeSlugs.length <= 1) {
        navigation.goBack();
        return;
      }
      setActiveSlugs((prev) => prev.filter((slug) => slug !== tag.slug));
    },
    [activeSlugs.length, navigation],
  );

  const handleTagSheetCloseComplete = useCallback(() => {
    const tag = pendingTagRef.current;
    if (!tag) return;
    pendingTagRef.current = null;
    setActiveSlugs([tag.slug]);
    setSearch('');
  }, []);
  // La canción del menú se queda al cerrarlo: así el título no desaparece
  // mientras la hoja se va.
  const [menuSong, setMenuSong] = useState<Song | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const isSearchAll = categoryId === '__ALL__';
  // Búsqueda NATIVA de iOS/Android (headerSearchBarOptions) en TODAS las
  // categorías —no solo en "Buscar general"— para que sea el mismo buscador en
  // todas partes. En web native-stack no la soporta, así que ahí va un input
  // propio, también SIEMPRE visible: antes se escondía tras una lupa sin
  // etiqueta en cada categoría, un paso de más para quien prepara canciones
  // con teclado y ratón (y distinto de iOS/Android).
  const nativeSearch = Platform.OS !== 'web';

  // Header: title + optional search toggle button
  useLayoutEffect(() => {
    // El nombre llega crudo de Firebase («A. Canciones Entrada 🎉»): la letra
    // es un truco de ordenación y el emoji ya se ve en la portada. Se limpia
    // igual que allí, para que la cabecera diga lo mismo que la fila que se
    // ha tocado.
    const cleanCategoryName = stripCategoryPrefix(
      extractTrailingEmoji(categoryName.replace(/^🔎\s*/, '')).cleanText,
    );
    // En modo etiqueta el título lo manda el estado, no el parámetro: al
    // cruzar o soltar etiquetas cambia sin salir de la pantalla.
    const tagTitle = isTagMode
      ? [
          activeTags.length === 1 ? activeTags[0]?.emoji : undefined,
          tagsTitle(activeSlugs, tagIndex),
        ]
          .filter(Boolean)
          .join(' ')
      : '';
    navigation.setOptions({
      title: isTagMode ? tagTitle : isSearchAll ? 'Buscar' : cleanCategoryName,
      headerSearchBarOptions: nativeSearch
        ? {
            placeholder: SEARCH_PLACEHOLDER,
            // En "Buscar general" la barra está siempre visible y con foco; en
            // una categoría se oculta al hacer scroll (estándar iOS) y no roba
            // el foco al entrar.
            hideWhenScrolling: !isSearchAll,
            autoFocus: isSearchAll,
            // Android: la cabecera es amarilla sólida en los dos modos, así que
            // texto e icono van oscuros siempre (blancos daban ~1,6:1).
            textColor:
              Platform.OS === 'android'
                ? '#000000'
                : isDark
                  ? '#FFFFFF'
                  : '#000000',
            ...(Platform.OS === 'android'
              ? { headerIconColor: '#000000' }
              : null),
            onChangeText: (e: { nativeEvent: { text: string } }) =>
              setSearch(e.nativeEvent.text),
          }
        : undefined,
      // En modo etiqueta el header lleva además el botón de etiquetas, para
      // saltar a otra sin volver al cantoral.
      headerRight: isTagMode
        ? () => (
            <TouchableOpacity
              onPress={() => {
                h.tap();
                setShowTagSheet(true);
              }}
              style={styles.headerButton}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              accessibilityLabel="Cambiar de etiqueta"
            >
              <MaterialIcons
                name="sell"
                size={22}
                color={cantoralHeaderTint(isDark)}
              />
            </TouchableOpacity>
          )
        : undefined,
    });
  }, [
    navigation,
    categoryName,
    isSearchAll,
    styles.headerButton,
    nativeSearch,
    isDark,
    isTagMode,
    activeSlugs,
    activeTags,
    tagIndex,
  ]);

  // Filtro por subcategoría (chips): `null` = todas. Desde los chips de
  // Inicio se entra ya con uno puesto (`sub`).
  const [subFilter, setSubFilter] = useState<string | null>(params.sub ?? null);
  const hasSubcategories = !isTagMode && (subcategories?.length ?? 0) > 0;
  // El nombre corto de cada una en su chip («Clásicos»): el título de la
  // pantalla ya dice «Navidad».
  const subLabels = useMemo(
    () => subcategoryChipLabels(subcategories ?? []),
    [subcategories],
  );
  // Un `sub` que ya no existe (enlace viejo) no deja la lista vacía.
  const activeSub =
    subFilter && subcategories?.some((x) => x.slug === subFilter)
      ? subFilter
      : null;
  const { byName: filteredSongs, byLyrics } = useMemo(() => {
    const bySub =
      hasSubcategories && activeSub
        ? visibleSongs.filter((s) => s.groupKey === activeSub)
        : visibleSongs;
    return searchSongs(bySub, search);
  }, [visibleSongs, search, hasSubcategories, activeSub]);

  // En modo etiqueta la lista lleva cabeceras de categoría intercaladas; en el
  // resto es UN solo grupo. Las dos se pintan igual —tarjeta con las esquinas
  // redondeadas sobre el fondo—, que es también como se ve la portada del
  // cantoral: antes la lista normal era un bloque de esquinas rectas.
  const listRows = useMemo<ListRow[]>(
    () => [
      ...(isTagMode || hasSubcategories
        ? toGroupedRows(filteredSongs)
        : filteredSongs.map((song, i) => ({
            kind: 'song' as const,
            key: song.filename,
            song,
            first: i === 0,
            last: i === filteredSongs.length - 1,
          }))),
      ...toLyricRows(byLyrics),
    ],
    [isTagMode, hasSubcategories, filteredSongs, byLyrics],
  );
  const foundCount = filteredSongs.length + byLyrics.length;

  // ── Pista de gesto: «desliza para añadir» ────────────────────────────────
  // Mucha gente no sabe que una fila se desliza para añadirla a «Tu
  // selección». Las primeras veces (`useGestureHint`), la PRIMERA canción sin
  // seleccionar se entreabre sola y enseña su «Añadir». En cuanto el usuario
  // añade deslizando, no vuelve a salir. Ni en web (allí hay botón) ni con
  // «reducir movimiento».
  const swipeAddHint = useGestureHint('cantoral.swipeAdd');
  const reducedMotion = useReducedMotion();
  // La fila que hizo la demo queda fijada (si no, al añadir la primera la
  // pista saltaría a la siguiente y se repetiría).
  const [hintRow, setHintRow] = useState<string | null>(null);
  const { due: hintDue, consume: consumeHint } = swipeAddHint;
  const hintCandidate = useMemo(() => {
    if (!hintDue || Platform.OS === 'web' || reducedMotion) return null;
    const first = listRows.find(
      (row) => row.kind === 'song' && !isSongSelected(row.song.filename),
    );
    return first && first.kind === 'song' ? first.song.filename : null;
  }, [hintDue, reducedMotion, listRows, isSongSelected]);
  const hintFilename = hintRow ?? hintCandidate;
  const onHintShown = useCallback(
    (filename: string) => {
      setHintRow(filename);
      consumeHint();
    },
    [consumeHint],
  );
  const onSwipeAdd = swipeAddHint.markLearned;

  // ¿Alguna canción de la lista tiene vídeo o audio? La leyenda explica esos
  // dos puntitos, así que se mira eso y no la ficha entera (que ahora también
  // incluye las etiquetas).
  const hasAnyMedia = useMemo(
    () =>
      songs.some((s) => {
        const kinds = mediaKinds(extractSongMedia(s));
        return kinds.video || kinds.audio || kinds.links;
      }),
    [songs],
  );

  const handleSongLongPress = useCallback((song: Song) => {
    setMenuSong(song);
    setMenuOpen(true);
  }, []);

  // El menú (mantener pulsado / clic derecho) es el `ContextMenuSheet` de
  // toda la app: la acción corre cuando la hoja ya se ha ido, así compartir
  // (que abre la hoja del sistema) no choca con ella en iOS.
  const menuActions = useMemo<ContextMenuAction[]>(() => {
    if (!menuSong) return [];
    const song = menuSong;
    const inList = isSongSelected(song.filename);
    const cleanTitle = song.title.replace(/^\d+\.\s*/, '');
    return [
      {
        key: 'toggle',
        label: inList ? `Quitar de tu ${v.one}` : `Añadir a tu ${v.one}`,
        icon: inList ? 'playlist-remove' : 'playlist-add',
        onPress: () => {
          if (inList) {
            h.remove();
            removeSong(song.filename);
            return;
          }
          h.add();
          const into = addToPlaylist(song.filename);
          // Desde el menú no se ve el puntito verde de la fila (la hoja lo
          // tapa): se confirma dónde ha ido y cómo llegar.
          toast.show({
            label: `Añadida a «${displayListName(into.name, v)}»`,
            actionLabel: 'Ver',
            onActionPress: ({ hide }) => {
              hide();
              openCantoral('Repertorio', { id: into.id });
            },
          });
        },
      },
      {
        key: 'share',
        label: 'Compartir',
        icon: 'share',
        onPress: () =>
          // En un navegador sin Web Share copia y avisa, en vez de fallar
          // mudo.
          shareText(
            song.author ? `${cleanTitle}, ${song.author}` : cleanTitle,
            { notify: (label) => toast.show({ label }) },
          ),
      },
    ];
  }, [menuSong, isSongSelected, addToPlaylist, removeSong, toast, v]);

  const handleSongPress = useCallback(
    (song: Song) => {
      const index = songs.findIndex((s) => s.filename === song.filename);

      openCantoral(
        'SongDetail',
        songRouteParams({
          filename: song.filename,
          // En modo etiqueta la lista de navegación es la de la etiqueta: el
          // swipe entre canciones se mueve dentro de la etiqueta, no de la
          // categoría de la que salga cada canción.
          list:
            categoryId === '__ALL__'
              ? undefined
              : songs.map((s) => ({
                  title: s.title,
                  filename: s.filename,
                  author: s.author,
                  key: s.key,
                  capo: s.capo,
                  content: s.content,
                  media: extractSongMedia(s) ?? undefined,
                })),
          currentIndex: categoryId === '__ALL__' ? undefined : index,
          source: categoryId === '__ALL__' ? undefined : 'category',
          // Siempre la categoría de CASA: una canción prestada (`alsoIn`) se
          // edita, se guarda y se comparte desde la suya.
          firebaseCategory:
            song.homeCategory ??
            (categoryId === '__ALL__' || isTagMode
              ? song.originalCategoryKey
              : categoryId),
        }),
      );
    },
    [songs, categoryId, isTagMode],
  );

  // ListHeaderComponent: search bar + song count
  // Goes inside the FlatList so it scrolls with content on iOS
  // (avoids getting hidden behind transparent header)
  const listHeaderComponent = useMemo(
    () => (
      <View>
        {!nativeSearch && (
          <View style={styles.searchContainer}>
            <View
              style={[styles.searchBox, searchFocused && styles.searchFocused]}
            >
              <MaterialIcons
                name="search"
                size={18}
                color={themeColors(isDark).textMuted}
              />
              <TextInput
                style={styles.searchInput}
                placeholder={SEARCH_PLACEHOLDER}
                placeholderTextColor={themeColors(isDark).textMuted}
                value={search}
                onChangeText={setSearch}
                onFocus={() => setSearchFocused(true)}
                onBlur={() => setSearchFocused(false)}
                accessibilityLabel="Buscar canciones"
                autoFocus={isSearchAll}
                returnKeyType="search"
                clearButtonMode="while-editing"
              />
              {Platform.OS !== 'ios' && search.length > 0 && (
                <TouchableOpacity
                  onPress={() => setSearch('')}
                  style={styles.clearButton}
                  accessibilityRole="button"
                  accessibilityLabel="Borrar la búsqueda"
                >
                  <MaterialIcons
                    name="cancel"
                    size={16}
                    color={themeColors(isDark).textMuted}
                  />
                </TouchableOpacity>
              )}
            </View>
          </View>
        )}
        {isTagMode && (
          <TagContextBar
            activeTags={activeTags}
            candidates={candidateTags}
            isDark={isDark}
            onAddTag={handleAddTag}
            onRemoveTag={handleRemoveTag}
            edgeInset={listInset}
          />
        )}
        {hasSubcategories && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.subChipsBleed}
            contentContainerStyle={styles.subChips}
            accessibilityRole="tablist"
          >
            {[
              { slug: null, title: 'Todas', emoji: undefined },
              ...subcategories!,
            ].map((sub) => (
              <FilterChip
                key={sub.slug ?? '__todas__'}
                label={
                  sub.slug ? (subLabels[sub.slug] ?? sub.title) : sub.title
                }
                accessibilityLabel={sub.title}
                emoji={sub.emoji}
                selected={activeSub === sub.slug}
                accessibilityRole="tab"
                onPress={() => {
                  h.select();
                  setSubFilter(sub.slug);
                }}
              />
            ))}
          </ScrollView>
        )}
        {/* Conteo de canciones, muy sutil. Con cero lo dice el vacío de
            abajo: «0 canciones encontradas» encima de «Sin resultados» era
            decirlo dos veces. */}
        {(foundCount > 0 || hiddenCount > 0) && (
          <View style={styles.countRow}>
            <Text style={styles.songCount}>
              {songCountLabel(foundCount, search.trim().length > 0)}
            </Text>
            <HiddenSongsNote count={hiddenCount} onReveal={revealHidden} />
            {hasAnyMedia && (
              <View style={styles.legend}>
                <MaterialIcons
                  name="play-arrow"
                  size={13}
                  color={themeColors(isDark).textMuted}
                />
                <Text style={[styles.legendText, styles.legendGroupEnd]}>
                  vídeo
                </Text>
                <MaterialIcons
                  name="headphones"
                  size={12}
                  color={themeColors(isDark).textMuted}
                />
                <Text style={styles.legendText}>audio</Text>
              </View>
            )}
          </View>
        )}
      </View>
    ),
    [
      search,
      isSearchAll,
      nativeSearch,
      foundCount,
      hiddenCount,
      revealHidden,
      hasAnyMedia,
      styles,
      setSearch,
      isDark,
      isTagMode,
      activeTags,
      candidateTags,
      handleAddTag,
      handleRemoveTag,
      hasSubcategories,
      subcategories,
      activeSub,
      subLabels,
      searchFocused,
      listInset,
    ],
  );

  const renderItem = useCallback(
    ({ item: row }: { item: ListRow }) => {
      if (row.kind === 'section') {
        return (
          <View
            style={styles.sectionHeader}
            accessibilityRole="header"
            accessibilityLabel={`${row.title}, ${row.count} ${
              row.count === 1 ? 'canción' : 'canciones'
            }`}
          >
            {row.emoji ? (
              <Text style={styles.sectionHeaderEmoji}>{row.emoji}</Text>
            ) : null}
            <Text style={styles.sectionHeaderText} numberOfLines={1}>
              {row.title}
            </Text>
            <Text style={styles.sectionHeaderCount}>{row.count}</Text>
          </View>
        );
      }
      const item = row.song;
      // `isSongSelected` primero: si no está, ni se busca su ficha en la
      // playlist (la gran mayoría de filas).
      const isSelected = isSongSelected(item.filename);
      const listItem = (
        <SongListItem
          song={item}
          onPress={handleSongPress}
          onLongPress={handleSongLongPress}
          isSearchAllMode={isSearchAll}
          isSelected={isSelected}
          selectedTranspose={
            isSelected ? (getSelectedSong(item.filename)?.transpose ?? 0) : 0
          }
          onAddSong={addSong}
          onRemoveSong={removeSong}
          hideSeparator={row.last}
          lyric={row.byLyrics ? lyricSnippet(item.content, search) : undefined}
          featuredTags={featuredFor(item)}
          badge={
            item.borrowed && item.homeCategory
              ? `↪ ${stripCategoryPrefix(
                  extractTrailingEmoji(
                    songsData[item.homeCategory]?.categoryTitle ??
                      item.homeCategory,
                  ).cleanText,
                )}`
              : isSearchAll && item.subcategory
                ? subcategoryLabel(songsData, item)
                : undefined
          }
          hintSwipe={item.filename === hintFilename}
          onHintShown={onHintShown}
          onSwipeAdd={onSwipeAdd}
          listWord={v.one}
        />
      );
      // En una etiqueta cada categoría es una tarjeta: las filas de los
      // extremos redondean sus esquinas y la última no lleva separador.
      if (row.first === undefined) return listItem;
      return (
        <View
          style={[
            styles.groupRow,
            row.first && styles.groupRowFirst,
            row.last && styles.groupRowLast,
          ]}
        >
          {listItem}
        </View>
      );
    },
    [
      handleSongPress,
      handleSongLongPress,
      search,
      songsData,
      featuredFor,
      isSearchAll,
      isSongSelected,
      getSelectedSong,
      addSong,
      removeSong,
      hintFilename,
      onHintShown,
      onSwipeAdd,
      v.one,
      styles.sectionHeader,
      styles.sectionHeaderEmoji,
      styles.sectionHeaderText,
      styles.sectionHeaderCount,
      styles.groupRow,
      styles.groupRowFirst,
      styles.groupRowLast,
    ],
  );

  if (loadingSongs && songs.length === 0) {
    return (
      <ListSkeleton
        isDark={isDark}
        rowHeight={SONG_ROW_HEIGHT}
        label="Cargando canciones"
        maxWidth={layout.isWide ? layout.readableMaxWidth : undefined}
      />
    );
  }

  if (error) {
    const kind = firebaseSongs ? error : offline ? 'offline' : 'failed';
    return (
      <View style={[styles.container, styles.centered]}>
        <EmptyState
          icon={kind === 'offline' ? 'cloud-off' : 'error-outline'}
          title={ERROR_COPY[kind][0]}
          subtitle={ERROR_COPY[kind][1]}
          actionLabel="Volver al cantoral"
          onAction={() => navigation.goBack()}
        />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <ContextMenuSheet
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        title={menuSong?.title.replace(/^\d+\.\s*/, '')}
        actions={menuActions}
      />
      {isTagMode && (
        <TagCloudSheet
          visible={showTagSheet}
          onClose={() => setShowTagSheet(false)}
          tags={tagIndex.tags}
          activeSlugs={activeSlugs}
          onSelectTag={(tag) => {
            pendingTagRef.current = tag;
            setShowTagSheet(false);
          }}
          onCloseComplete={handleTagSheetCloseComplete}
        />
      )}

      <Animated.FlatList
        ref={listRef}
        scrollEventThrottle={16}
        data={listRows}
        keyExtractor={(item: ListRow) => item.key}
        initialNumToRender={15}
        maxToRenderPerBatch={20}
        windowSize={5}
        renderItem={renderItem}
        ListHeaderComponent={listHeaderComponent}
        refreshControl={refreshControl}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: contentPaddingBottom },
        ]}
        contentInsetAdjustmentBehavior="automatic"
        showsVerticalScrollIndicator={false}
        ListEmptyComponent={
          // El mismo molde que Grupos y Contactos: icono, «Sin resultados»
          // y una pista concreta. Nada de emoji como icono (design.md §8).
          isTagMode && search.trim().length === 0 ? (
            <EmptyState
              icon="label-off"
              title="Ninguna canción con estas etiquetas"
              subtitle="Suelta alguna de las etiquetas de arriba para ver más."
            />
          ) : search.trim().length > 0 ? (
            <EmptyState
              icon="search-off"
              title="Sin resultados"
              subtitle="Prueba con otro título, autor o trozo de la letra."
            />
          ) : (
            // Una categoría (o subcategoría) sin canciones todavía: no es que
            // la búsqueda no haya encontrado nada.
            <EmptyState
              icon="library-music"
              title="Aún no hay canciones aquí"
            />
          )
        }
      />
      <ObserveInteractiveMarker />
    </View>
  );
}
