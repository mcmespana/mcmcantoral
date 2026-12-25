import LiveJoinSheet from '@/components/live/LiveJoinSheet';
import AjustesSheet from '@/components/AjustesSheet';
import AlphaBadge from '@/components/AlphaBadge';
import BottomBar, { BOTTOM_BAR_SPACE } from '@/components/ui/BottomBar';
import ImportSheet from '@/components/playlist/ImportSheet';
import NewPlaylistSheet from '@/components/playlist/NewPlaylistSheet';
import HomeSections from '@/components/home/HomeSections';
import {
  readSubcategories,
  songsForCategory,
  sortCategoryKeys,
  subcategoryChipLabels,
} from '@/utils/songCategories';
import FilterChip from '@/components/ui/FilterChip';
import { eventIsPast } from '@/utils/eventBlocks';
import { useCantoralConfig } from '@/hooks/useCantoralConfig';
import { useListVocab } from '@/hooks/useListVocab';
import { useAdminStatus } from '@/hooks/useAdminStatus';
import {
  FlatList,
  ScrollView,
  Text,
  StyleSheet,
  View,
  Platform,
  RefreshControl,
} from 'react-native';
import { Stack } from 'expo-router';
import { useIsFocused, useNavigation } from 'expo-router/react-navigation';
import { openCantoral } from '@/utils/cantoralNavigation';
import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useCallback,
  useEffect,
} from 'react';
import Animated from 'react-native-reanimated';
import { useTabBarPaddingBottom } from '@/hooks/useTabBarClearance';
import ListSkeleton from '@/components/ListSkeleton';
import EmptyState from '@/components/ui/EmptyState';
import { useCatalogSongs } from '@/hooks/useCatalog';
import { useColorScheme } from '@/hooks/useColorScheme';
import useLargeText, { CHROME_MAX_FONT_SCALE } from '@/hooks/useLargeText';
import { useResponsiveLayout } from '@/hooks/useResponsiveLayout';
import { SystemGray, themeColors } from '@/constants/colors';
import { cantoralHeaderTint } from '@/utils/cantoralHeader';
import { radii, shadows } from '@/constants/uiStyles';
import { MaterialIcons } from '@/components/ui/icons';
import { PressableFeedback } from 'heroui-native';
import { useToast } from '@/contexts/AppToastContext';
import SuggestSongModal from '@/components/SuggestSongModal';
import ContextMenuSheet, {
  type ContextMenuAction,
} from '@/components/ContextMenuSheet';
import { useMyChoir } from '@/hooks/useMyChoir';
import { extractTrailingEmoji, stripCategoryPrefix } from '@/utils/songUtils';
import { useSongTagIndex } from '@/hooks/useSongTags';
import TagCloudSheet from '@/components/song-tags/TagCloudSheet';
import TagChip from '@/components/song-tags/TagChip';
import CantoralOnboarding from '@/components/song-onboarding/CantoralOnboarding';
import { useSettings } from '@/contexts/SettingsContext';
import {
  CANTORAL_ONBOARDING_VERSION,
  shouldAutoOpenOnboarding,
} from '@/utils/cantoralOnboarding';
import { tagCategoryId, type ResolvedTag } from '@/utils/songTags';
import { h } from '@/utils/haptics';
import {
  consumePendingCloudPlaylistCode,
  consumePendingChoirCode,
  consumePendingOfflinePlaylist,
  consumePendingChoirImport,
} from '@/utils/pendingCloudPlaylist';
import typography from '@/constants/typography';
import spacing from '@/constants/spacing';

const ALL_SONGS_CATEGORY_ID = '__ALL__';
const ALL_SONGS_CATEGORY_NAME = 'Buscar una canción';

const isIOS = Platform.OS === 'ios';
const isWeb = Platform.OS === 'web';
/** Respiro tras elegir en el menú nativo, antes de abrir una hoja. */
const NATIVE_MENU_SETTLE_MS = 300;

/**
 * Margen interior de las filas y de las etiquetas de sección: el MISMO que el
 * de las tarjetas de playlists (`spacing.md`), para que «Tus playlists»,
 * «Categorías» y el contenido de las tarjetas arranquen en la misma columna.
 */
const ROW_INSET = spacing.md;
/** Donde empieza el título de una fila: margen + 36 del icono + 12. */
const FEATURED_INSET = ROW_INSET + 36 + 12;
/** Margen lateral de la lista (móvil / iPad). */
const GUTTER = spacing.md;
const GUTTER_WIDE = spacing.lg;

type CategoryItem = {
  id: string;
  name: string;
  songCount: number;
  /** Hueco invisible para completar la última fila de la rejilla del iPad. */
  filler?: boolean;
};

export default function CategoriesScreen() {
  const navigation = useNavigation();
  const scheme = useColorScheme();
  const layout = useResponsiveLayout();
  // Pantalla raíz del tab Cantoral: colapsa la barra flotante al scrollear y
  // reserva su hueco al final de la lista.
  const listRef = useRef<FlatList>(null);
  // La barra inferior flota: la lista deja su hueco.
  const contentPaddingBottom = useTabBarPaddingBottom(BOTTOM_BAR_SPACE);
  const styles = useMemo(
    () => createStyles(scheme, layout.isWide, layout.contentMaxWidth),
    [scheme, layout.isWide, layout.contentMaxWidth],
  );
  const isDark = scheme === 'dark';
  // Letra del sistema grande: nombres de categoría en más de una línea.
  const large = useLargeText();
  const { data: songsData, loading, offline, refresh } = useCatalogSongs();

  // Pull-to-refresh: la canción que se subió justo antes de misa, sin salir y
  // volver a entrar. Revalida por `updatedAt`: si nada cambió no se descarga
  // el cantoral entero.
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refresh();
    h.tap();
    setRefreshing(false);
  }, [refresh]);
  const config = useCantoralConfig();
  // La tarjeta del evento lleva su propio botón ámbar (`HomeSections`).
  const eventJoinShown =
    config.effectiveMode === 'navidad' &&
    !!config.event?.liveKey &&
    !eventIsPast(config.event.date, new Date());
  const v = useListVocab();
  const { sortedCategories, baseCategoryItems, featuredSubs } = useMemo(() => {
    // Orden: `order` del generador si lo trae, si no la letra del título; en
    // modo Navidad la categoría destacada va la primera (`02` §7).
    const ordered = sortCategoryKeys(songsData);
    const featured =
      config.effectiveMode === 'navidad' && config.featuredCategory
        ? ordered.find(
            (k) => k.toLowerCase() === config.featuredCategory!.toLowerCase(),
          )
        : undefined;
    const sortedCats = featured
      ? [featured, ...ordered.filter((k) => k !== featured)]
      : ordered;

    const mappedCats = sortedCats.map((cat) => ({
      id: cat,
      name: songsData?.[cat]?.categoryTitle ?? cat,
      // Con las prestadas (`alsoIn`): es lo que se ve al entrar.
      songCount: songsForCategory(songsData, cat).length,
    }));

    // Sus subcategorías, como chips bajo su fila (maqueta del 21/11:
    // «Clásicos · Actuales · Versiones»): un toque y entras ya filtrado.
    const subs = featured ? readSubcategories(songsData?.[featured]) : [];
    const labels = subcategoryChipLabels(subs);
    return {
      sortedCategories: sortedCats,
      baseCategoryItems: mappedCats,
      featuredSubs: featured
        ? {
            id: featured,
            chips: subs.map((sub) => ({
              slug: sub.slug,
              emoji: sub.emoji,
              label: labels[sub.slug],
              title: sub.title,
            })),
          }
        : null,
    };
  }, [songsData, config.effectiveMode, config.featuredCategory]);

  // «Tu selección» ya no es una fila: los repertorios van arriba, en Inicio
  // (`components/home/HomeSections.tsx`).
  const displayCategories = baseCategoryItems;

  const [showForm, setShowForm] = useState(false);
  const [showJoin, setShowJoin] = useState(false);
  const { toast } = useToast();

  // ── Etiquetas ────────────────────────────────────────────────────────────
  // El índice se construye sobre los datos ya descargados; el catálogo de
  // metadatos (`songs/tags`) es opcional. Si NO hay ninguna canción etiquetada
  // el botón del header ni siquiera se pinta: nada de un botón que abre una
  // hoja vacía.
  const tagIndex = useSongTagIndex(songsData);
  const hasTags = tagIndex.tags.length > 0;
  const [showTags, setShowTags] = useState(false);
  // La navegación espera a que la hoja esté DESMONTADA: en iOS es un Modal de
  // verdad y empujar una pantalla con él vivo deja la transición a medias.
  const pendingTagRef = useRef<ResolvedTag | null>(null);

  const handleTagsCloseComplete = useCallback(() => {
    const tag = pendingTagRef.current;
    if (!tag) return;
    pendingTagRef.current = null;
    openCantoral('SongsList', {
      categoryId: tagCategoryId([tag.slug]),
      categoryName: tag.label,
    });
  }, []);

  // ── Onboarding («?» del header) ──────────────────────────────────────────
  // Se abre solo la primera vez (por versión) y se vuelve a abrir con el «?».
  // Solo con esta pantalla delante: si un enlace a una playlist o un coro nos
  // ha llevado a otra, espera a la vuelta. Se da por visto al cerrarlo.
  const { settings, setSettings, isLoadingSettings } = useSettings();
  const isFocused = useIsFocused();
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [autoDismissed, setAutoDismissed] = useState(false);
  const autoOpen =
    !autoDismissed &&
    isFocused &&
    !!songsData &&
    shouldAutoOpenOnboarding(settings.cantoralOnboarding, isLoadingSettings);
  const onboardingVisible = showOnboarding || autoOpen;
  const openOnboarding = useCallback(() => setShowOnboarding(true), []);
  const closeOnboarding = () => {
    setShowOnboarding(false);
    setAutoDismissed(true);
    if (settings.cantoralOnboarding < CANTORAL_ONBOARDING_VERSION) {
      setSettings({ cantoralOnboarding: CANTORAL_ONBOARDING_VERSION });
    }
  };

  // Etiquetas destacadas (★) en el onboarding o en Etiquetas → Editar:
  // atajos arriba de la lista.
  const featuredTags = useMemo(() => {
    const wanted = new Set(settings.featuredTags);
    return tagIndex.tags.filter((t) => wanted.has(t.slug));
  }, [settings.featuredTags, tagIndex.tags]);
  const openTag = useCallback(
    (tag: ResolvedTag) =>
      openCantoral('SongsList', {
        categoryId: tagCategoryId([tag.slug]),
        categoryName: tag.label,
      }),
    [],
  );

  const handleSuccessSubmit = () => {
    toast.show({ variant: 'success', label: 'Sugerencia enviada' });
  };

  // Deep link: si llegamos con algo pendiente (de /playlist?p=1234,
  // /playlist?coro=<id> o /coro?coro=<id>), lo recoge `PlaylistLinkScreen`,
  // que lo trae y deja abierta la playlist (o el directo).
  useEffect(() => {
    const pendingPlaylist = consumePendingCloudPlaylistCode();
    const pendingChoir = consumePendingChoirCode();
    const pendingOffline = consumePendingOfflinePlaylist();
    const pendingChoirImport = consumePendingChoirImport();

    if (pendingOffline) {
      // setParams no funciona para una nueva pantalla; usamos navigate.
      openCantoral('SelectedSongs', { d: pendingOffline });
    } else if (pendingChoirImport) {
      openCantoral('SelectedSongs', { coro: pendingChoirImport });
    } else if (pendingPlaylist) {
      openCantoral('SelectedSongs', { p: pendingPlaylist });
    } else if (pendingChoir) {
      openCantoral('SelectedSongs', { c: pendingChoir });
    }
  }, []);

  // ── Cabecera ─────────────────────────────────────────────────────────────
  // Fuera, solo lo que se usa de verdad: el CORO a la izquierda (un toque y
  // te traes la última playlist de tu coro, sin pasar por «Tu selección») y
  // BUSCAR a la derecha del todo. Lo demás —afinador, etiquetas, sugerir una
  // canción, la ayuda— va al «⋯»: se usan menos y cuatro iconos sueltos
  // obligaban a adivinar qué era cada uno. Son bar items del header NATIVO
  // para que iOS 26 les ponga su cápsula liquid-glass (una por lado).
  const { choir: myChoir } = useMyChoir();
  const [showMenu, setShowMenu] = useState(false);
  const [showAdd, setShowAdd] = useState(false);
  const [showNewPlaylist, setShowNewPlaylist] = useState(false);
  const [importing, setImporting] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const { isAdmin } = useAdminStatus();
  const hasSongs = sortedCategories.length > 0;
  const headerIconColor = cantoralHeaderTint(isDark);

  // Enseña lo del coro y se elige: antes traía la última sin preguntar y la
  // ponía en el sitio de la que tenías.
  const onChoirPress = useCallback(() => {
    h.tap();
    setImporting(true);
  }, []);

  const menuActions = useMemo<(ContextMenuAction & { sfSymbol: string })[]>(
    () => [
      {
        key: 'settings',
        label: 'Ajustes',
        icon: 'settings',
        sfSymbol: 'gearshape',
        onPress: () => setShowSettings(true),
      },
      {
        key: 'tuner',
        label: 'Afinador',
        icon: 'graphic-eq',
        sfSymbol: 'waveform',
        onPress: () => openCantoral('Tuner'),
      },
      // El área del equipo técnico (`10`, `13`): discreta, con su contraseña.
      {
        key: 'technical',
        label: 'Equipo técnico',
        icon: 'engineering',
        sfSymbol: 'wrench.and.screwdriver',
        onPress: () => openCantoral('Tecnica'),
      },
      ...(hasTags
        ? [
            {
              key: 'tags',
              label: 'Etiquetas',
              icon: 'sell' as const,
              sfSymbol: 'tag',
              onPress: () => setShowTags(true),
            },
          ]
        : []),
      ...(myChoir
        ? [
            {
              key: 'choir',
              label: `${v.Many} de ${myChoir.name}`,
              icon: 'groups' as const,
              sfSymbol: 'person.3',
              onPress: () => setImporting(true),
            },
          ]
        : []),
      // Sugerir y la ayuda necesitan el cantoral descargado (sus hojas solo
      // se montan con la lista). El afinador funciona siempre, también sin
      // conexión y sin canciones.
      ...(hasSongs
        ? [
            {
              key: 'suggest',
              label: 'Sugerir una canción',
              icon: 'add-circle-outline' as const,
              sfSymbol: 'plus.bubble',
              onPress: () => setShowForm(true),
            },
            {
              key: 'help',
              label: 'Cómo ver las canciones',
              icon: 'help-outline' as const,
              sfSymbol: 'questionmark.circle',
              onPress: openOnboarding,
            },
          ]
        : []),
      ...(isAdmin
        ? [
            {
              key: 'new-song',
              label: 'Nueva canción',
              icon: 'post-add' as const,
              sfSymbol: 'doc.badge.plus',
              onPress: () => openCantoral('SongEditor', { nueva: '1' }),
            },
            {
              key: 'reorder-songs',
              label: 'Ordenar canciones',
              icon: 'swap-vert' as const,
              sfSymbol: 'arrow.up.arrow.down',
              onPress: () => openCantoral('SongReorder'),
            },
          ]
        : []),
    ],
    [hasTags, hasSongs, myChoir, openOnboarding, isAdmin, v],
  );
  // iOS: el «⋯» es el menú NATIVO del sistema (UIMenu). Con la hoja propia,
  // cada opción que abre OTRA hoja (etiquetas, sugerir, la ayuda) tenía que
  // esperar a que la primera terminara de irse, y en iOS a veces no llegaba
  // a abrirse nunca: un Modal no se presenta mientras otro se está quitando.
  // El menú del sistema no es un Modal, así que no hay nada que esperar.
  const nativeMenu = isIOS ? (
    <Stack.Toolbar placement="right">
      <Stack.Toolbar.Menu
        icon="ellipsis"
        tintColor={headerIconColor}
        accessibilityLabel="Más opciones del cantoral"
      >
        {menuActions.map((a) => (
          <Stack.Toolbar.MenuAction
            key={a.key}
            icon={a.sfSymbol as never}
            onPress={() => {
              h.tap();
              // Que el menú termine de cerrarse antes de presentar una hoja.
              setTimeout(a.onPress, NATIVE_MENU_SETTLE_MS);
            }}
          >
            {a.label}
          </Stack.Toolbar.MenuAction>
        ))}
      </Stack.Toolbar.Menu>
    </Stack.Toolbar>
  ) : null;

  const menuSheet = (
    <ContextMenuSheet
      visible={showMenu}
      onClose={() => setShowMenu(false)}
      title="Cantoral"
      actions={menuActions}
    />
  );

  useLayoutEffect(() => {
    navigation.setOptions({
      headerLeft: () => (
        <PressableFeedback
          onPress={onChoirPress}
          style={styles.headerNativeButton}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={
            myChoir ? `Traer ${v.theLast} de ${myChoir.name}` : 'Elegir tu coro'
          }
        >
          <MaterialIcons name="groups" size={24} color={headerIconColor} />
        </PressableFeedback>
      ),
      // En iOS la derecha la pone `Stack.Toolbar` (más abajo), con el menú del
      // sistema.
      headerRight: isIOS
        ? undefined
        : () => (
            <View style={styles.headerActions}>
              <PressableFeedback
                onPress={() => {
                  h.tap();
                  setShowMenu(true);
                }}
                style={styles.headerNativeButton}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel="Más opciones del cantoral"
              >
                <MaterialIcons
                  name="more-horiz"
                  size={24}
                  color={headerIconColor}
                />
              </PressableFeedback>
            </View>
          ),
    });
  }, [navigation, styles, headerIconColor, onChoirPress, myChoir, v]);

  // En iPad/web amplio rendiriamos la "Tu selección" en una card destacada
  // de ancho completo arriba, y las categorías reales en un grid de 2-3 cols
  // según ancho (3 cols en iPad landscape / desktop, 2 cols en iPad portrait).
  const isWideLayout = layout.isWide;
  const numColumns = layout.gridColumns;
  // La última fila de la rejilla se completa con huecos invisibles: con
  // `flex: 1`, dos tarjetas en una fila de tres se estiraban a media pantalla
  // cada una y no casaban con las de arriba.
  const gridData = useMemo<CategoryItem[]>(() => {
    if (!isWideLayout || numColumns < 2) return displayCategories;
    const missing =
      (numColumns - (displayCategories.length % numColumns)) % numColumns;
    return [
      ...displayCategories,
      ...Array.from({ length: missing }, (_, i) => ({
        id: `__filler-${i}`,
        name: '',
        songCount: 0,
        filler: true,
      })),
    ];
  }, [displayCategories, isWideLayout, numColumns]);

  const lastIndex = gridData.length - 1;
  const renderItem = useCallback(
    ({ item, index }: { item: CategoryItem; index: number }) => {
      if (item.filler) return <View style={styles.gridFiller} />;
      const { emoji, cleanText } = extractTrailingEmoji(item.name);
      const displayName = stripCategoryPrefix(cleanText);
      const songsLabel = `${item.songCount} ${
        item.songCount === 1 ? 'canción' : 'canciones'
      }`;
      const onPress = () =>
        openCantoral('SongsList', {
          categoryId: item.id,
          categoryName: item.name,
        });

      // ── Layout iPad: tarjeta baja, icono y nombre ────────────────
      if (isWideLayout) {
        return (
          <PressableFeedback
            onPress={onPress}
            style={styles.gridCard}
            accessibilityRole="button"
            accessibilityLabel={`${displayName}, ${songsLabel}`}
          >
            <PressableFeedback.Highlight />
            {emoji ? (
              <View style={styles.gridCardEmojiWrap}>
                <Text
                  style={styles.gridCardEmoji}
                  maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
                >
                  {emoji}
                </Text>
              </View>
            ) : null}
            <View style={styles.gridCardBody}>
              <Text style={styles.gridCardTitle} numberOfLines={large ? 3 : 2}>
                {displayName}
              </Text>
              <Text style={styles.gridCardCount}>{songsLabel}</Text>
            </View>
          </PressableFeedback>
        );
      }

      // ── Layout móvil: UNA lista agrupada con separadores finos ─────────
      const isFirst = index === 0;
      const isLast = index === lastIndex;
      const hasChips =
        featuredSubs?.id === item.id && featuredSubs.chips.length > 0;
      const row = (
        <PressableFeedback
          onPress={onPress}
          style={[
            styles.row,
            isFirst && styles.groupFirst,
            isLast && !hasChips && styles.groupLast,
          ]}
          accessibilityRole="button"
          accessibilityLabel={`${displayName}, ${songsLabel}`}
        >
          <PressableFeedback.Highlight />
          {emoji ? (
            <View style={styles.rowIcon}>
              {/* Emoji en un recuadro de 36 px: techo de cromo. */}
              <Text
                style={styles.emojiText}
                maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
              >
                {emoji}
              </Text>
            </View>
          ) : null}
          <View
            style={[
              styles.rowContent,
              !isLast && !hasChips && styles.rowDivider,
            ]}
          >
            {/* Dos líneas: el nombre identifica la categoría y cortado a
                una («Canciones de entrada y…») no siempre se distinguía. */}
            <Text style={styles.rowTitle} numberOfLines={large ? 3 : 2}>
              {displayName}
            </Text>
            <Text style={styles.rowCount}>{item.songCount}</Text>
            <MaterialIcons
              name="chevron-right"
              size={20}
              color={isDark ? SystemGray.dark.gray : SystemGray.light.gray3}
            />
          </View>
        </PressableFeedback>
      );
      const chips =
        featuredSubs?.id === item.id && featuredSubs.chips.length > 0
          ? featuredSubs.chips
          : null;
      const block = chips ? (
        <View style={[styles.featuredChipsWrap, isLast && styles.groupLast]}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.featuredChips}
          >
            {chips.map((chip) => (
              <FilterChip
                key={chip.slug}
                label={chip.label}
                emoji={chip.emoji}
                onCard
                accessibilityLabel={`${displayName}: ${chip.title}`}
                onPress={() => {
                  h.tap();
                  openCantoral('SongsList', {
                    categoryId: item.id,
                    categoryName: item.name,
                    sub: chip.slug,
                  });
                }}
              />
            ))}
          </ScrollView>
          {!isLast ? <View style={styles.featuredDivider} /> : null}
        </View>
      ) : null;
      if (!isFirst && !block) return row;
      return (
        <View>
          {isFirst ? (
            <Text style={styles.groupLabel} accessibilityRole="header">
              Categorías
            </Text>
          ) : null}
          {row}
          {block}
        </View>
      );
    },
    [isDark, isWideLayout, styles, lastIndex, large, featuredSubs],
  );

  const sectionLabel = useCallback(() => {
    if (!isWideLayout) return null;
    return <Text style={styles.sectionLabel}>Categorías</Text>;
  }, [isWideLayout, styles]);

  const listHeader = useMemo(
    () => (
      <View>
        {featuredTags.length > 0 && (
          <View style={styles.featuredTags}>
            {featuredTags.map((tag) => (
              <TagChip
                key={tag.slug}
                tag={tag}
                isDark={isDark}
                onPress={openTag}
              />
            ))}
          </View>
        )}
        <AlphaBadge />
        <HomeSections gutter={isWideLayout ? GUTTER_WIDE : GUTTER} />
        {sectionLabel()}
      </View>
    ),
    [sectionLabel, featuredTags, isDark, openTag, styles, isWideLayout],
  );

  if (loading && sortedCategories.length === 0) {
    return (
      <>
        <ListSkeleton
          isDark={isDark}
          label="Cargando el cantoral"
          maxWidth={isWideLayout ? layout.contentMaxWidth : undefined}
        />
        {menuSheet}
      </>
    );
  }

  // Sin caché y sin haber podido descargar (primer arranque sin red): antes
  // quedaba una única fila, «Tu selección», sin ninguna explicación, y parecía
  // que el cantoral estaba roto. El reintento lo hace el hook solo al volver
  // la red; si hay red y aun así falló, se puede reintentar a mano.
  if (!loading && sortedCategories.length === 0) {
    return (
      <View style={[styles.container, styles.centered]}>
        <EmptyState
          icon={offline ? 'cloud-off' : 'library-music'}
          title={offline ? 'Sin conexión' : 'No hay canciones'}
          subtitle="El cantoral se descarga la primera vez que hay internet y luego funciona sin conexión."
          actionLabel={offline ? undefined : 'Reintentar'}
          onAction={offline ? undefined : onRefresh}
        />
        {menuSheet}
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Animated.FlatList
        ref={listRef}
        scrollEventThrottle={16}
        data={gridData}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: contentPaddingBottom },
        ]}
        contentInsetAdjustmentBehavior="automatic"
        initialNumToRender={10}
        maxToRenderPerBatch={15}
        windowSize={5}
        renderItem={renderItem}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={listHeader}
        numColumns={numColumns}
        columnWrapperStyle={numColumns > 1 ? styles.gridRow : undefined}
        // Cambiar numColumns en runtime requiere remontar la lista.
        key={`cats-${numColumns}`}
        refreshControl={
          Platform.OS === 'web' ? undefined : (
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={headerIconColor}
            />
          )
        }
      />

      <TagCloudSheet
        visible={showTags}
        onClose={() => setShowTags(false)}
        tags={tagIndex.tags}
        onSelectTag={(tag) => {
          pendingTagRef.current = tag;
          setShowTags(false);
        }}
        onCloseComplete={handleTagsCloseComplete}
      />

      <CantoralOnboarding
        visible={onboardingVisible}
        onClose={closeOnboarding}
        songsData={songsData}
        tags={tagIndex.tags}
        // La primera vez (se abre solo) saluda y pregunta si personalizar;
        // desde el menú va directo a las preguntas.
        welcome={autoOpen}
        mode={config.effectiveMode}
      />

      {nativeMenu}
      {menuSheet}

      <BottomBar
        items={[
          {
            key: 'search',
            icon: 'search',
            // Corto: en el móvil «Buscar canción, letra o autor…» se cortaba
            // en «aut…». Buscar por autor sigue funcionando igual.
            label: 'Buscar canción o letra',
            grow: true,
            onPress: () =>
              openCantoral('SongsList', {
                categoryId: ALL_SONGS_CATEGORY_ID,
                categoryName: ALL_SONGS_CATEGORY_NAME,
              }),
          },
          {
            key: 'tuner',
            icon: 'graphic-eq',
            label: 'Afinador y metrónomo',
            onPress: () => openCantoral('Tuner'),
          },
          {
            key: 'add',
            icon: 'add',
            label: `${v.newOne}, unirse a un directo o escanear`,
            // En Navidad, con evento en directo, la acción principal es
            // «Unirme al directo» (su tarjeta): un solo relleno ámbar.
            primary: !eventJoinShown,
            onPress: () => setShowAdd(true),
          },
        ]}
      />
      <ContextMenuSheet
        visible={showAdd}
        onClose={() => setShowAdd(false)}
        title="Añadir"
        actions={[
          {
            key: 'new',
            label: v.newOne,
            icon: 'queue-music',
            // Crea de verdad (un toque y el nombre), no lleva a la lista.
            onPress: () => setShowNewPlaylist(true),
          },
          {
            key: 'join',
            label: 'Unirme a un directo',
            icon: 'sensors',
            onPress: () => setShowJoin(true),
          },
          {
            key: 'scan',
            label: `Traer ${v.aOne} (coro, código o QR)`,
            icon: 'file-download',
            onPress: () => setImporting(true),
          },
        ]}
      />

      <LiveJoinSheet visible={showJoin} onClose={() => setShowJoin(false)} />
      <NewPlaylistSheet
        visible={showNewPlaylist}
        onClose={() => setShowNewPlaylist(false)}
      />
      <ImportSheet visible={importing} onClose={() => setImporting(false)} />
      <AjustesSheet
        visible={showSettings}
        onClose={() => setShowSettings(false)}
      />

      <SuggestSongModal
        visible={showForm}
        onClose={() => setShowForm(false)}
        availableCategories={sortedCategories}
        songsData={songsData}
        onSuccess={handleSuccessSubmit}
      />
    </View>
  );
}

const createStyles = (
  scheme: 'light' | 'dark' | null,
  isWide: boolean,
  contentMaxWidth: number,
) => {
  const isDark = scheme === 'dark';

  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: themeColors(isDark).backgroundSunken,
    },
    // Vacío/error a pantalla completa: centrado, para que en iOS no quede
    // debajo de la cabecera transparente.
    centered: {
      justifyContent: 'center',
    },
    // Atajos a las etiquetas elegidas en el onboarding.
    featuredTags: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
      paddingHorizontal: isWide ? 0 : ROW_INSET,
      paddingTop: spacing.sm,
      paddingBottom: spacing.md,
    },
    headerActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      marginRight: isWeb ? spacing.sm : 0,
    },
    // Botones del header NATIVO (coro, «⋯»): solo padding, sin fondo, para
    // que iOS 26 los envuelva en su cápsula liquid-glass.
    headerNativeButton: {
      padding: 6,
      // En la web nadie le pone margen: el icono salía pegado al borde.
      ...(isWeb ? { marginLeft: spacing.sm } : null),
    },
    listContent: {
      paddingHorizontal: isWide ? GUTTER_WIDE : GUTTER,
      ...(isWide
        ? {
            maxWidth: contentMaxWidth,
            width: '100%',
            alignSelf: 'center',
          }
        : null),
    },
    // ── Móvil: «Tu selección» suelta + lista agrupada ───────────────────
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: themeColors(isDark).background,
      paddingLeft: ROW_INSET,
    },
    // La etiqueta de sección es la de Inicio entera (`typography.sectionLabel`,
    // la misma que «Tus playlists»), con el mismo margen y el mismo aire: antes
    // eran dos tamaños y dos márgenes distintos en la misma pantalla.
    groupLabel: {
      ...typography.sectionLabel,
      color: themeColors(isDark).textSecondary,
      marginTop: spacing.lg,
      marginBottom: spacing.sm,
      paddingHorizontal: ROW_INSET,
    },
    // Los chips de la categoría destacada, dentro de su fila: arrancan donde
    // el título (14 + 36 del icono + 12) y el separador va debajo de ellos.
    featuredChipsWrap: {
      backgroundColor: themeColors(isDark).background,
      marginTop: -spacing.xs,
    },
    featuredChips: {
      gap: spacing.sm,
      paddingLeft: FEATURED_INSET,
      paddingRight: ROW_INSET,
      paddingBottom: spacing.sm + 2,
    },
    featuredDivider: {
      marginLeft: FEATURED_INSET,
      height: StyleSheet.hairlineWidth,
      backgroundColor: themeColors(isDark).separator,
    },
    groupFirst: {
      borderTopLeftRadius: radii.lg,
      borderTopRightRadius: radii.lg,
    },
    groupLast: {
      borderBottomLeftRadius: radii.lg,
      borderBottomRightRadius: radii.lg,
    },
    rowIcon: {
      width: 36,
      height: 36,
      borderRadius: radii.sm,
      backgroundColor: themeColors(isDark).backgroundSunken,
      justifyContent: 'center',
      alignItems: 'center',
      marginRight: 12,
    },
    emojiText: {
      fontSize: 20,
    },
    rowContent: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: 52,
      paddingVertical: spacing.sm,
      paddingRight: 10,
      gap: 6,
    },
    // El separador empieza DESPUÉS del icono, como en iOS: separa filas, no
    // corta la columna de iconos.
    rowDivider: {
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: themeColors(isDark).separator,
    },
    rowTitle: {
      ...typography.body,
      fontWeight: '600',
      color: themeColors(isDark).text,
      letterSpacing: -0.2,
      flex: 1,
    },
    rowCount: {
      ...typography.subhead,
      color: themeColors(isDark).textMuted,
      fontVariant: ['tabular-nums'],
    },
    // ── iPad: rejilla ───────────────────────────────────────────────────
    sectionLabel: {
      ...typography.sectionLabel,
      color: themeColors(isDark).textSecondary,
      marginTop: spacing.lg,
      marginBottom: spacing.sm,
      paddingHorizontal: ROW_INSET,
    },
    gridRow: {
      gap: spacing.sm,
      marginBottom: spacing.sm,
    },
    gridCard: {
      flex: 1,
      backgroundColor: themeColors(isDark).background,
      borderRadius: radii.lg,
      // Icono y nombre en una línea: caben las 18 categorías casi sin
      // desplazarse (con el icono encima, en el iPad solo se veían seis).
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingVertical: 12,
      paddingHorizontal: ROW_INSET,
      minHeight: 72,
      // La sombra de card del sistema (≤ 0,1). La propia llegaba a 0,3 en
      // oscuro (0,4 en web) y dejaba un halo sucio alrededor de cada tarjeta.
      ...shadows.card,
    },
    // El hueco lleva el mismo relleno que la tarjeta: en web el relleno
    // cuenta para el reparto y, sin él, una fila incompleta salía con las
    // tarjetas 32 pt más anchas que las de arriba.
    gridFiller: { flex: 1, paddingHorizontal: ROW_INSET },
    gridCardEmojiWrap: {
      width: 44,
      height: 44,
      borderRadius: radii.sm,
      backgroundColor: isDark
        ? themeColors(isDark).card
        : themeColors(isDark).backgroundSunken,
      justifyContent: 'center',
      alignItems: 'center',
    },
    gridCardEmoji: {
      fontSize: 24,
    },
    gridCardBody: {
      flex: 1,
      minWidth: 0,
    },
    gridCardTitle: {
      ...typography.title,
      fontWeight: '700',
      letterSpacing: -0.3,
      color: themeColors(isDark).text,
    },
    gridCardCount: {
      ...typography.caption,
      fontWeight: '500',
      color: themeColors(isDark).textMuted,
      fontVariant: ['tabular-nums'],
    },
  });
};
