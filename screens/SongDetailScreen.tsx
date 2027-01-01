import { BOTTOM_BAR_SPACE } from '@/components/ui/BottomBar';
import { sheetThemeOptions } from '@/utils/sheetThemeOptions';
import { useAllowRotation } from '@/hooks/useAllowRotation';
import { useResponsiveLayout } from '@/hooks/useResponsiveLayout';
import { readerPillSpace } from '@/components/song-detail/ReaderPill';
import { useAtril, useAtrilState } from '@/components/song-detail/useAtril';
import { listNeighbors, turnOf } from '@/utils/atrilList';
import { useSongDuration } from '@/hooks/useSongDuration';
import { useAdminStatus } from '@/hooks/useAdminStatus';
import { logger } from '@/utils/logger';
import {
  useCallback,
  useEffect,
  useEffectEvent,
  useState,
  useLayoutEffect,
  useRef,
  useMemo,
} from 'react';
import { StyleSheet, View, Platform, useWindowDimensions } from 'react-native';
import { ObserveInteractiveMarker } from 'expo-observe';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import SongSwipePeeks from '@/components/song-detail/SongSwipePeeks';
import { useGestureHint } from '@/hooks/useGestureHint';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GestureDetector } from 'react-native-gesture-handler';
import { useSongSwipeGesture, useSwipeHint } from '@/hooks/useSongSwipe';
import SongDisplay from '@/components/SongDisplay';
import { useSongProcessor } from '@/hooks/useSongProcessor';
import { useKeepAwakeWhileFocused } from '@/hooks/useKeepAwakeWhileFocused';
import { trackEvent } from '@/utils/analytics';
import SongControls from '@/components/SongControls';
import type { SheetViewOptions } from '@/components/SongFontBottomSheet';
import {
  useHeaderHeight,
  useIsFocused,
  useNavigation,
  type NavigationProp,
  type ParamListBase,
} from 'expo-router/react-navigation';
import { useLocalSearchParams } from 'expo-router';
import { useBrowserFullscreen } from '@/hooks/useBrowserFullscreen';
import { useSongKeyboard } from '@/hooks/useSongKeyboard';
import { useReportFallito } from '@/hooks/useReportFallito';
import { useArrangementEditor } from '@/hooks/useArrangementEditor';
import { useRouteSong } from '@/hooks/useRouteSong';
import { massSlotOf, type MassSlotParams } from '@/utils/massSlot';
import { openCantoral } from '@/utils/cantoralNavigation';
import { type SongRouteParams } from '@/utils/songNavList';
import type { SongDetailParams } from '@/screens/song-detail/params';
import EmptyState from '@/components/ui/EmptyState';
import { useSelectedSongs } from '@/contexts/SelectedSongsContext';
import { useListVocab } from '@/hooks/useListVocab';
import { displayListName } from '@/utils/vocab';
import { useChoirSession } from '@/contexts/ChoirSessionContext';
import { useLive } from '@/contexts/LiveContext';
import { useSongVoicing, voicingText } from '@/hooks/useSongVoicing';
import { withPart } from '@/utils/songVoicing';
import { choirCurrentForSong } from '@/services/choirSessionService';
import PickSongButton from '@/components/song-sunday/PickSongButton';
import SongHeaderActions from '@/components/song-detail/SongHeaderActions';
import { SONG_FONTS, useSettings } from '@/contexts/SettingsContext';
import { hasArrangements } from '@/utils/arrangements';
import { useColorScheme } from '@/hooks/useColorScheme';
import LiveLayer from '@/components/live/LiveLayer';
import LiveFlash from '@/components/live/LiveFlash';
import { useLiveSongPublish } from '@/hooks/useLiveSongPublish';
import { useSongPedal } from '@/hooks/useSongPedal';
import { useSongApuntes } from '@/components/apuntes/useSongApuntes';
import { useScoreEditor, useScoreShiftSave } from '@/hooks/useScoreEditor';
import { plainLyrics } from '@/utils/plainLyrics';
import ArrangementInputModal from '@/components/ArrangementInputModal';
import * as Clipboard from 'expo-clipboard';
import { themeColors } from '@/constants/colors';
import { cantoralHeaderTint } from '@/utils/cantoralHeader';
import { motionEasings } from '@/constants/animations';
import { h } from '@/utils/haptics';
import { useToast } from '@/contexts/AppToastContext';
import { songMediaWorthOpening } from '@/types/songMedia';
import { useSongTags } from '@/hooks/useSongTags';
import { resolveTag, tagCategoryId, type ResolvedTag } from '@/utils/songTags';
import SongMediaSheet from '@/components/song-media/SongMediaSheet';
import FloatingMediaPlayer, {
  type FloatingMediaSource,
} from '@/components/song-media/FloatingMediaPlayer';
import spacing from '@/constants/spacing';
import { useSongWebLocation } from '@/hooks/useSongWebLocation';
import { useLiveSpace } from '@/hooks/useLiveSpace';
import { useSheetExtras } from '@/components/song-sheet/useSheetExtras';
import { useAbcSheetScores } from '@/hooks/useAbcFoldChoices';
import SongLinkViewer, {
  type SongLinkSource,
} from '@/components/song-media/SongLinkViewer';
import { songTitle } from '@/utils/songTitle';

const availableFonts = SONG_FONTS.map((f) => ({ ...f }));
// Cambio de canción: la letra vieja se apaga deprisa y la nueva se enciende
// un poco más despacio cuando la hoja avisa de que ya está maquetada.
const SHEET_FADE_OUT_MS = 80;
const SHEET_FADE_IN_MS = 140;
/** Lo que tarda la letra en salir por su lado al soltar el dedo. */
const SWIPE_OUT_MS = 220;

/**
 * Ruta `/cancionero/cancion`. Los params son texto (`filename`, `list`,
 * `currentIndex`…): la canción se lee de la lista con la que se abrió o del
 * catálogo. Mientras el catálogo carga en frío (un enlace, una recarga) se
 * espera; si no aparece, se dice.
 */
export default function SongDetailScreen() {
  const params = useLocalSearchParams<SongRouteParams>();
  // Dentro de una canción el móvil también gira (`utils/orientation.ts`).
  useAllowRotation();
  const navigation = useNavigation<NavigationProp<ParamListBase>>();
  const { song, list, index, anchor, firebaseCategory, loading } =
    useRouteSong(params);
  const isDark = useColorScheme() === 'dark';
  if (!song) {
    return (
      <View
        style={[
          styles.container,
          { backgroundColor: themeColors(isDark).background },
        ]}
      >
        {loading ? null : (
          <EmptyState
            icon="music-off"
            title="No encontramos esta canción"
            subtitle="Puede que la hayan quitado del cantoral o que el enlace esté mal copiado."
            actionLabel="Volver"
            onAction={() =>
              navigation.canGoBack()
                ? navigation.goBack()
                : openCantoral('Categories')
            }
          />
        )}
      </View>
    );
  }
  return (
    <SongDetailBody
      navigation={navigation}
      route={{
        params: {
          filename: song.filename,
          // En las listas el título lleva el número delante («18. Alegre…»).
          title: song.title?.replace(/^\d+\.\s*/, ''),
          author: song.author,
          key: song.key,
          capo: song.capo,
          content: song.content ?? '',
          media: song.media,
          navigationList: list ?? undefined,
          currentIndex: index,
          anchor,
          listCategory: params.listCategory,
          source: params.source,
          firebaseCategory,
        },
      }}
    />
  );
}

function SongDetailBody({
  route,
  navigation,
}: {
  route: { params: SongDetailParams };
  navigation: NavigationProp<ParamListBase>;
}) {
  // Con el móvil en el atril la pantalla no se apaga a mitad de canción. Solo
  // con el foco: al abrir la pantalla completa encima o irse a otra pestaña,
  // el detalle sigue montado y no hace falta.
  useKeepAwakeWhileFocused('song-detail');

  const {
    filename,
    title: _navScreenTitle,
    author,
    key,
    capo,
    content,
    media: routeMedia,
    navigationList,
    currentIndex,
    anchor,
    listCategory,
    source,
    firebaseCategory,
  } = route.params;
  // Abierta al elegir para «Canciones para esta semana»: qué casilla.
  const { fecha, momento, lista } = useLocalSearchParams<MassSlotParams>();
  const slot = massSlotOf(momento);
  // Anterior / siguiente en la lista (también con una suelta sonando).
  const nb = listNeighbors(navigationList?.length ?? 0, {
    current: currentIndex ?? -1,
    anchor: anchor ?? -1,
  });

  // Web: título de la pestaña y URL `/cancion?f=…` de la canción abierta.
  useSongWebLocation(filename, _navScreenTitle);

  // Analítica: una canción abierta por navegación, no por render. `source` lo
  // pone quien navega: 'category' desde una categoría, 'selection' desde la
  // playlist, y sin valor cuando se llega por la búsqueda global.
  const trackOpened = useEffectEvent(() => {
    trackEvent('cancion_abierta', {
      categoria: firebaseCategory ?? 'desconocida',
      origen:
        source === 'selection'
          ? 'playlist'
          : source === 'category'
            ? 'lista'
            : 'busqueda',
    });
  });
  // Solo al cambiar de canción, no en cada re-render de la misma.
  useEffect(() => {
    trackOpened();
  }, [content]);
  const {
    addToPlaylist,
    removeFromPlaylist,
    isInPlaylist,
    getSelectedSong,
    setTranspose: setSelectionTranspose,
    setCapoOverride: setSelectionCapoOverride,
    getParts,
    setPart,
  } = useSelectedSongs();
  const { toast } = useToast();
  const listVocab = useListVocab();
  const choir = useChoirSession();
  const live = useLive();
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';
  const insets = useSafeAreaInsets();
  // Alto real del header transparente (incluye la barra de estado). En iPad
  // es más alto que los 44 pt del iPhone que se daban por hechos.
  const headerHeight = useHeaderHeight();

  const { settings, setSettings, isLoadingSettings } = useSettings();
  const { isAdmin } = useAdminStatus();
  const {
    chordsVisible,
    fontSize: currentFontSizeEm,
    fontFamily: currentFontFamily,
    notation,
    compactView,
    verseNumbers,
    chorusStyle,
    chorusLabel,
    airy,
    songMap,
    sheetColumns,
  } = settings;
  // El sitio que hay (iPad, Split View, móvil): decide columnas y paneles.
  const layout = useResponsiveLayout();
  // «Solo la letra» y el panel que flota (la cabecera lo usa).
  // En la web, entrar pide además la pantalla completa del navegador (el
  // proyector) y salir la quita; un Esc sale de las dos.
  const baseAtrilState = useAtrilState(layout.isShort);
  const { readerMode, overlayPanel, setOverlayPanel } = baseAtrilState;
  const browserFs = useBrowserFullscreen(baseAtrilState.exitReaderMode);
  const enterReaderMode = () => {
    trackEvent('modo_presentacion');
    baseAtrilState.enterReaderMode();
    if (!browserFs.active) browserFs.toggle();
  };
  const exitReaderMode = () => {
    baseAtrilState.exitReaderMode();
    if (browserFs.active) browserFs.toggle();
  };
  const atrilState = { ...baseAtrilState, enterReaderMode, exitReaderMode };
  const wideSheet = layout.isWide && !layout.isShort;
  const readerPaging = readerMode ? settings.readerPaging : 'auto';
  // «Letra grande» (proyectar, leer de lejos): en ancho, con scroll y ×1,6.
  const sheetFontSizeEm =
    wideSheet && readerPaging === 'scroll'
      ? currentFontSizeEm * 1.6
      : currentFontSizeEm;

  // El ChordPro VIVO: el que llega con la canción, salvo que se haya editado
  // aquí mismo (arreglos del admin). La edición se guarda JUNTO al fichero al
  // que pertenece, así que al pasar a otra canción deja de contar sola — antes
  // hacía falta un efecto que volcara `content` en estado en cada cambio.
  const [edited, setEdited] = useState<{
    filename?: string;
    text: string;
  } | null>(null);
  const originalChordPro =
    edited && filename !== undefined && edited.filename === filename
      ? edited.text
      : (content ?? null);
  const setOriginalChordPro = (text: string) => setEdited({ filename, text });
  // Arreglos por toque largo (solo admin), sobre el ChordPro vivo.
  const arrEditor = useArrangementEditor({
    chordPro: originalChordPro,
    setChordPro: setOriginalChordPro,
    filename,
    category: firebaseCategory,
    title: _navScreenTitle,
  });
  // «Una partitura aquí» por toque largo (solo admin), sobre el mismo ChordPro.
  const scoreEditor = useScoreEditor({
    chordPro: originalChordPro,
    setChordPro: setOriginalChordPro,
    filename,
    category: firebaseCategory,
    title: _navScreenTitle,
    songKey: key,
  });
  // Una partitura transportada en grande, guardada así (solo admin).
  const saveScoreShift = useScoreShiftSave({
    chordPro: originalChordPro,
    setChordPro: setOriginalChordPro,
    filename,
    category: firebaseCategory,
    title: _navScreenTitle,
  });
  // Si la canción está en la selección, su `transpose` vive en el contexto
  // (single source of truth). Si no, usamos este estado local efímero.
  // La que abre y cierra sale dos veces, con su tono cada una: cuál es esta.
  const turn =
    source === 'selection' ? turnOf(navigationList, currentIndex) : 0;
  const selectedMeta = getSelectedSong(filename, turn);
  const [localTranspose, setLocalTranspose] = useState(0);
  const [localCapoOverride, setLocalCapoOverride] = useState<number | null>(
    null,
  );
  // Arreglos {arr:}: visibilidad efímera por canción. Si la canción tiene
  // arreglos, se muestran activados por defecto; ocultarlos no se persiste ni
  // se arrastra a otras canciones (se resetea al cambiar de canción).
  // Basado en el ChordPro VIVO (`originalChordPro`) para que, si el admin añade
  // un arreglo, se detecte y se muestre al instante. Cae a `content` mientras
  // el estado vivo aún no está poblado.
  const songHasArrangements = useMemo(
    () => hasArrangements(originalChordPro ?? content),
    [originalChordPro, content],
  );
  const [arrangementsVisible, setArrangementsVisible] = useState(true);
  // En modo coro:
  //  - el MAESTRO publica el transpose visible (local o seleccionado).
  //  - el ESCLAVO usa el transpose del maestro salvo que tenga override.
  // Por libre, quien sigue ve cada canción del directo como suena en él: la
  // que suena, en el tono y la cejilla de quien dirige; las demás, en los de
  // su fila del repertorio. Antes «Ir por libre» devolvía la canción al tono
  // original bajo los dedos (usuario, 10/12/2026: «no pasa nada»).
  const liveToneOf = (f: string) => {
    if (live.role !== 'follower') return null;
    const r = live.remote;
    if (r?.filename === f)
      return {
        transpose: choir.overrideTranspose ?? r.transpose ?? 0,
        capo: typeof r.capoOverride === 'number' ? r.capoOverride : null,
        parts: r.parts,
      };
    const it = live.view.state?.repertorio?.items.find((x) => x.filename === f);
    return it
      ? {
          transpose: it.transpose ?? 0,
          capo: typeof it.capo === 'number' ? it.capo : null,
          parts: it.parts,
        }
      : null;
  };
  const [wasFree, setWasFree] = useState(live.free);
  if (wasFree !== live.free) {
    setWasFree(live.free);
    const tone = live.free ? liveToneOf(filename) : null;
    if (tone) {
      setLocalTranspose(tone.transpose);
      setLocalCapoOverride(tone.capo);
    }
  }
  const masterCurrent = live.free ? null : live.remote;
  const slaveTransposeFromChoir =
    live.role === 'follower' && masterCurrent?.filename === filename
      ? (choir.overrideTranspose ?? masterCurrent.transpose)
      : null;
  const currentTranspose =
    slaveTransposeFromChoir !== null
      ? slaveTransposeFromChoir
      : selectedMeta
        ? selectedMeta.transpose
        : localTranspose;

  // Capo override: selección > local efímero. El coro master publica el
  // override; el esclavo usa el de la selección local (no el del master).
  const currentCapoOverride =
    selectedMeta?.capoOverride !== undefined
      ? (selectedMeta.capoOverride ?? null)
      : localCapoOverride;
  const effectiveCapo =
    currentCapoOverride !== null ? currentCapoOverride : capo;

  // «Para todos» manda; cada aparato ve lo suyo (`utils/songVoicing.ts`).
  // Siguiendo, «para todos» es lo de quien dirige (también su cejilla).
  const following = slaveTransposeFromChoir !== null;
  const songParts = following
    ? masterCurrent?.parts
    : selectedMeta
      ? getParts(filename, turn)
      : liveToneOf(filename)?.parts;
  const baseCapo =
    following && typeof masterCurrent?.capoOverride === 'number'
      ? masterCurrent.capoOverride
      : effectiveCapo;
  const voicing = useSongVoicing({
    filename,
    key,
    songCapo: capo ?? 0,
    notation,
    base: { transpose: currentTranspose, capo: baseCapo ?? 0 },
    parts: songParts,
    prefs: live.prefs,
    editable: !!selectedMeta && !following,
    onSetPart: (inst, v) => {
      setPart(filename, inst, v, turn);
      if (live.role === 'master')
        publishToChoir(
          currentTranspose,
          currentCapoOverride,
          withPart(songParts, inst, v),
        );
    },
  });

  const slideAnim = useSharedValue(0);
  // El cambio de canción que espera a que la letra acabe de salir (deslizar).
  const swapTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(swapTimer.current), []);
  // Cambio de canción: la letra vieja se apaga y la nueva se enciende
  // cuando la hoja avisa de que ya está maquetada (`sheet-ready`, velo de
  // `utils/songSheetLayout.ts`), sin pasos intermedios. Vale también para
  // quien sigue al maestro. Si el aviso no llega, a los 1,5 s se enciende.
  const sheetOpacity = useSharedValue(1);
  const revealSheet = useCallback(
    () => sheetOpacity.set(withTiming(1, { duration: SHEET_FADE_IN_MS })),
    [sheetOpacity],
  );
  const lastFile = useRef(filename);
  useEffect(() => {
    if (lastFile.current === filename) return;
    lastFile.current = filename;
    if (sheetOpacity.get() > 0)
      sheetOpacity.set(withTiming(0, { duration: SHEET_FADE_OUT_MS }));
    const t = setTimeout(revealSheet, 1500);
    return () => clearTimeout(t);
  }, [filename, sheetOpacity, revealSheet]);
  // Pastillas «Anterior/Siguiente» (SongSwipePeek): se apagan al cambiar de
  // canción para que no asome la del otro lado mientras entra la nueva.
  const peekEnabled = useSharedValue(1);
  const swipeArmed = useSharedValue(false);
  // Pista de las primeras veces (ver el efecto junto al gesto).
  const hintReveal = useSharedValue(0);
  const swipeHint = useGestureHint('cantoral.swipeSong');
  const markSwipeLearned = swipeHint.markLearned;
  const reducedMotion = useReducedMotion();
  const screenWidth = useWindowDimensions().width;

  const songDuration = useSongDuration(firebaseCategory, filename);
  // Alto de la capa del directo (flota sobre la letra): margen de la hoja.
  const [liveSpace, onLiveHeight] = useLiveSpace(filename);
  // Partituras plegadas: las que no son de tus instrumentos, con lo que
  // hayas desplegado o plegado a mano en esta canción (guardado).
  const abcScores = useAbcSheetScores(filename, originalChordPro);
  const {
    songHtml,
    isLoadingSong: isSongProcessing,
    styleState,
    songError,
    sheetInfo,
  } = useSongProcessor({
    originalChordPro,
    currentTranspose: voicing.view.transpose,
    chordsVisible,
    arrangementsVisible: songHasArrangements && arrangementsVisible,
    compact: compactView,
    verseNumbers,
    chorusStyle,
    chorusLabel,
    airy,
    songMap,
    currentFontSizeEm: sheetFontSizeEm,
    currentFontFamily,
    notation,
    author,
    key,
    capo: voicing.view.capo,
    abcFollowCapo: live.prefs.abcFollowCapo,
    ...voicing.header,
    duration: songDuration,
    sheetTheme: settings.sheetTheme,
    // Columnas a elección y, en pantallas anchas, páginas solas si no cabe:
    // el ancho del iPad no se tira en una columna con scroll. En una
    // pantalla baja (el móvil girado) no: serían páginas de tres líneas.
    columns: sheetColumns,
    flow: wideSheet && readerPaging !== 'scroll',
    // En el móvil, páginas solo en «Solo la letra» y si se piden.
    paged: !wideSheet && readerPaging === 'pages',
    // La barra inferior (o la píldora de «Solo la letra») y la fila del
    // directo flotan encima: el final de la letra queda por encima. Antes,
    // en directo, la fila iba en el flujo (la hoja ya acababa encima de la
    // barra) Y la hoja reservaba otra vez el hueco de la barra: ~85 pt de
    // cada página del iPad, vacíos (10/12/2026).
    bottomInset:
      (readerMode
        ? readerPillSpace(live.role !== 'off') + Math.max(insets.bottom, 8)
        : BOTTOM_BAR_SPACE + Math.max(insets.bottom, 8)) +
      (live.role !== 'off' ? liveSpace : 0) +
      8,
    isDark,
    adminMode: isAdmin,
    lineNotes: true,
    // Las partituras que no son de tu instrumento, ya plegadas al cargar.
    ...abcScores,
  });

  // El botón de la cabecera es el «+» de tu PLAYLIST (la destino): si estás
  // tocando un repertorio de evento, no quita ni mete nada en él.
  // El tono de la lista que se toca (la activa) es otra cosa: `selectedMeta`.
  const isSelected = isInPlaylist(filename);

  // Si la canción no se puede leer, se avisa a la cola `songs/fallitos`.
  useReportFallito(songError, {
    filename,
    category: firebaseCategory,
    title: _navScreenTitle,
    author,
  });

  // ── Multimedia ──
  const media = useMemo(() => routeMedia ?? null, [routeMedia]);
  // Solo si hay algo que ver o leer (no un álbum o unas etiquetas sueltas).
  const songHasMedia = songMediaWorthOpening(media);
  const [showMediaSheet, setShowMediaSheet] = useState(false);

  // Etiquetas de la canción, resueltas contra el catálogo para pintarlas con
  // su emoji y su nombre bonito en la ficha.
  const tagIndex = useSongTags();
  const songTags = useMemo(
    () => (media?.tags ?? []).map((slug) => resolveTag(slug, tagIndex)),
    [media?.tags, tagIndex],
  );
  const pendingTagRef = useRef<ResolvedTag | null>(null);
  const [floatingMedia, setFloatingMedia] =
    useState<FloatingMediaSource | null>(null);
  // Fuente elegida en la hoja que espera a que la hoja termine de cerrarse.
  const pendingMediaRef = useRef<FloatingMediaSource | null>(null);
  // Enlace (partitura de Drive u otra web) a ver a pantalla completa. Mismo
  // baile que el reproductor: se apunta y nace cuando la hoja se desmonta.
  const [linkSource, setLinkSource] = useState<SongLinkSource | null>(null);
  const pendingLinkRef = useRef<SongLinkSource | null>(null);

  // Al cambiar de canción (swipe) se resetean los estados efímeros: se cierra
  // el cajón de multimedia —el reproductor flotante NO, que sobrevive porque es
  // la misma instancia montada— y vuelven a su sitio transposición, cejilla y
  // visibilidad de arreglos. Se ajusta DURANTE el render (el patrón que
  // documenta React para "cambiar estado cuando cambia una prop"), así la
  // canción nueva ya sale con sus valores en el primer render en vez de pintar
  // uno intermedio con los de la anterior.
  const [lastSong, setLastSong] = useState({ filename, content });
  if (lastSong.filename !== filename) {
    setShowMediaSheet(false);
    // El visor de enlaces SÍ se cierra (a diferencia del reproductor): lo que
    // hay abierto es la partitura de la canción que acabas de dejar atrás.
    // El ref pendiente no se toca aquí (no se puede escribir un ref durante el
    // render), igual que pendingMediaRef/pendingTagRef: lo limpia quien lo
    // consume en `onCloseComplete`.
    setLinkSource(null);
  }
  // Solo con OTRA canción: la misma con la letra nueva (una partitura que
  // llega con el cantoral) conserva el tono y la cejilla con que se toca; si
  // no, quien dirige devolvería a todo el coro al tono original.
  if (lastSong.filename !== filename) {
    const tone = live.free ? liveToneOf(filename) : null;
    setLocalTranspose(tone?.transpose ?? 0);
    setLocalCapoOverride(tone?.capo ?? null);
    setArrangementsVisible(true);
  }
  if (lastSong.filename !== filename || lastSong.content !== content) {
    setLastSong({ filename, content });
  }

  // Header NATIVO transparente, HEREDANDO la config del stack del cantoral
  // (headerTransparent + glass en iOS 26), igual que Categorías y dentro de una
  // categoría. Solo añadimos las acciones (multimedia + añadir/quitar) como bar
  // items; el back y la transparencia los pone el stack. Sin título para no
  // tapar letra. El FAB de abajo (SongControls) se queda.
  useLayoutEffect(() => {
    // Mismo color que el back del stack: en Android/web la cabecera es la
    // barra amarilla sólida y el amarillo/azul de iOS no se leía sobre ella.
    const headerIconColor = cantoralHeaderTint(isDark);
    const toggleSelected = () => {
      if (isSelected) {
        h.remove();
        removeFromPlaylist(filename);
        return;
      }
      h.add();
      const into = addToPlaylist(filename);
      toast.show({
        label: `Añadida a «${displayListName(into.name, listVocab)}»`,
        actionLabel: 'Ver',
        onActionPress: ({ hide }) => {
          hide();
          openCantoral('Repertorio', { id: into.id });
        },
      });
    };
    navigation.setOptions({
      // «Solo la letra»: fuera la cabecera (vuelve con la píldora).
      headerShown: !readerMode,
      headerTitle: '',
      headerRight: () => (
        <SongHeaderActions
          color={headerIconColor}
          hasMedia={songHasMedia}
          isSelected={isSelected}
          onMedia={() => {
            h.tap();
            setShowMediaSheet(true);
          }}
          onToggleSelected={toggleSelected}
          pick={
            slot && fecha ? (
              <PickSongButton
                filename={filename}
                fecha={fecha}
                moment={slot}
                lista={lista}
              />
            ) : undefined
          }
        />
      ),
    });
  }, [
    navigation,
    isDark,
    songHasMedia,
    isSelected,
    filename,
    addToPlaylist,
    removeFromPlaylist,
    readerMode,
    toast,
    listVocab,
    slot,
    fecha,
    lista,
  ]);

  useEffect(() => {
    if (content) return;
    logger.error(
      filename
        ? `[cantoral] canción sin letra: ${filename}`
        : '[cantoral] canción sin letra ni fichero',
    );
  }, [filename, content]);

  // Modo coro - MAESTRO: cuando entro a una canción, lo publico para los
  // esclavos junto con todos los metadatos para que la puedan renderizar
  // sin tener que buscarla en su cantoral local.
  // Siempre el `current` COMPLETO (letra incluida): el servicio lo reemplaza
  // entero, y un cambio de tono sin `content` dejaba sin letra a los oyentes.
  const publishToChoir = (
    transpose: number = currentTranspose,
    capoOverride: number | null | undefined = currentCapoOverride,
    parts = selectedMeta ? getParts(filename, turn) : undefined,
  ) =>
    live.publishSong(
      choirCurrentForSong(
        {
          filename,
          title: _navScreenTitle,
          author,
          songKey: key,
          capo,
          content,
          firebaseCategory,
        },
        { transpose, capoOverride, screen: 'detail', parts },
      ),
      turn,
    );

  // (la navegación del esclavo la lleva `useChoirFollower`, en
  //  `app/cancionero/_layout.tsx`)

  const handleSetCapoOverride = (newCapo: number | null) => {
    if (selectedMeta) {
      setSelectionCapoOverride(filename, newCapo, turn);
    } else {
      setLocalCapoOverride(newCapo);
    }
    // Si soy maestro, publico el cambio.
    if (live.role === 'master') {
      publishToChoir(currentTranspose, newCapo);
    }
  };

  const handleToggleChords = () =>
    setSettings({ chordsVisible: !chordsVisible });
  const handleToggleArrangements = () => setArrangementsVisible((v) => !v);
  const handleToggleCompact = () => setSettings({ compactView: !compactView });
  const sheetView: SheetViewOptions = {
    hasChorus: sheetInfo.hasChorus,
    hasVerseNumbers: sheetInfo.hasVerseNumbers,
    chorusStyle,
    chorusLabel,
    verseNumbers,
    airy,
    songMap: { available: sheetInfo.hasSongMap, on: songMap },
    sheetTheme: {
      value: settings.sheetTheme,
      options: sheetThemeOptions(isDark),
    },
    // En el móvil no caben dos columnas: allí no se ofrece.
    columns: layout.isWide ? sheetColumns : undefined,
    onChange: (patch) => setSettings(patch),
  };
  const handleSetTranspose = (semitones: number) => {
    let newTranspose = semitones;
    if (newTranspose >= 12 || newTranspose <= -12)
      newTranspose = newTranspose % 12;

    if (slaveTransposeFromChoir !== null) {
      // Esclavo: cambiar tono = override local (no afecta a la sesión remota).
      choir.setOverrideTranspose(newTranspose);
      return;
    }
    if (selectedMeta) {
      // Persistir en la selección.
      setSelectionTranspose(filename, newTranspose, turn);
    } else {
      setLocalTranspose(newTranspose);
    }
    // Si soy maestro, publico el cambio aunque la canción no esté seleccionada
    // (el maestro puede abrir cualquier canción del cantoral).
    if (live.role === 'master') {
      publishToChoir(newTranspose, currentCapoOverride);
    }
  };
  const handleToggleNotation = () =>
    setSettings({ notation: notation === 'EN' ? 'ES' : 'EN' });

  const handleCopyLyrics = async () => {
    if (!originalChordPro) return;
    await Clipboard.setStringAsync(plainLyrics(originalChordPro));
  };

  // ── Arreglos por long-press (admin) ──
  // Mensaje desde el WebView/iframe: el usuario mantuvo pulsada una línea.
  // Toques largos y apuntes de la hoja (`05`); el admin elige entre un
  // apunte y un arreglo oficial `{arr:}`.
  const apuntes = useSongApuntes({
    song: filename ? { category: firebaseCategory ?? '', filename } : null,
    content: originalChordPro,
    isAdmin,
    onArrangement: arrEditor.open,
    onScore: scoreEditor.open,
  });
  // «Estamos aquí» con doble toque, partituras plegadas / en grande y apuntes.
  const extras = useSheetExtras(
    filename,
    originalChordPro ?? content,
    apuntes,
    abcScores.abcFolded,
    isAdmin ? saveScoreShift : undefined,
  );

  const animateAndSet = (
    params: Partial<SongRouteParams> & { filename: string },
    direction: 'next' | 'prev',
    velocity = 0,
  ) => {
    const toValue = direction === 'next' ? -screenWidth : screenWidth;
    const swap = () => {
      // Una suelta lleva `anchor` (y guarda la categoría de la lista); al
      // volver a la lista se quita y la categoría vuelve a ser la suya.
      const back = anchor !== undefined && params.anchor === undefined;
      navigation.setParams({
        anchor: undefined,
        ...(back && {
          firebaseCategory: listCategory,
          listCategory: undefined,
        }),
        ...params,
      });
    };
    // Sin dedo (‹ ›, pedal, teclado, el maestro que pasa): nada de
    // deslizar. La letra se apaga y la nueva se enciende en su sitio cuando
    // está maquetada (`sheetOpacity`, abajo). Deslizar enseñaba la canción
    // VIEJA entrando por el otro lado mientras la nueva cargaba, y luego la
    // nueva recolocándose: mareaba (usuario, 10/12/2026). Con el dedo cuenta
    // también soltar quieto tras pasar el umbral (velocidad 0): la letra está
    // desplazada y tiene que salir, no quedarse a medias para la siguiente.
    const dragged = velocity !== 0 || Math.abs(slideAnim.get()) > 1;
    // La misma canción otra vez (la que abre y cierra): la hoja no se recarga y
    // no avisará de que está lista, así que no se apaga.
    const sameSheet = params.filename === filename;
    if (!dragged) {
      if (!sameSheet)
        sheetOpacity.set(withTiming(0, { duration: SHEET_FADE_OUT_MS }));
      swap();
      return;
    }
    // Con el dedo, la actual sigue hacia su lado y sale; la nueva aparece en
    // su sitio en cuanto está lista. Sin aviso desde la animación (un worklet
    // que llama a JS al acabar: así se cerraba la app en el iPad 6,
    // 10/12/2026): lo de después va con un temporizador de JS.
    slideAnim.set(
      withTiming(toValue, {
        duration: SWIPE_OUT_MS,
        easing: motionEasings.out,
      }),
    );
    clearTimeout(swapTimer.current);
    swapTimer.current = setTimeout(() => {
      if (!sameSheet) sheetOpacity.set(0);
      slideAnim.set(0);
      swap();
    }, SWIPE_OUT_MS);
  };

  const goToListIndex = (
    i: number | null,
    dir: 'next' | 'prev',
    velocity = 0,
  ) => {
    if (i === null || !navigationList?.[i]) return;
    h.navigate();
    const params = { filename: navigationList[i].filename };
    animateAndSet({ ...params, currentIndex: String(i) }, dir, velocity);
  };
  const handleSwipeLeft = (velocity = 0) =>
    goToListIndex(nb.prev, 'prev', velocity);
  const handleSwipeRight = (velocity = 0) =>
    goToListIndex(nb.next, 'next', velocity);

  // Lista, consola, páginas y barra (`components/song-detail/useAtril.tsx`).
  const atril = useAtril({
    state: atrilState,
    layout,
    navigationList,
    currentIndex,
    fromSelection: source === 'selection',
    onPrev: () => handleSwipeLeft(),
    onNext: () => handleSwipeRight(),
    anchor,
    listCategory: anchor !== undefined ? listCategory : firebaseCategory,
    currentSong: {
      filename,
      title: songTitle(filename, _navScreenTitle),
      key,
      capo,
    },
    onOpen: (params, dir) => animateAndSet(params, dir),
    onRouteParams: (params) => navigation.setParams(params),
    onOtherMessage: extras.onMessage,
  });
  const { paged, isMaster } = atril;

  // ── Teclado (web, `hooks/useSongKeyboard.ts`) y pedal ──
  // Solo con la
  // pantalla delante (lo que se apila encima la deja montada) y sin nada abierto por encima: el menú del FAB, sus hojas
  // y modales, la ficha de multimedia, el visor de enlaces o el de arreglos.
  // Con el foco dentro de la letra también llegan: el iframe las reenvía.
  const isFocused = useIsFocused();
  const [controlsOverlayOpen, setControlsOverlayOpen] = useState(false);
  const keysOff =
    Platform.OS !== 'web' ||
    !isFocused ||
    controlsOverlayOpen ||
    atril.pickerOpen ||
    showMediaSheet ||
    arrEditor.visible ||
    linkSource !== null;
  const pedal = useSongPedal({
    enabled:
      isFocused &&
      !controlsOverlayOpen &&
      !atril.pickerOpen &&
      !showMediaSheet &&
      !arrEditor.visible &&
      linkSource === null,
    onNextSong: () => handleSwipeRight(),
    onPrevSong: () => handleSwipeLeft(),
    onStep: extras.pedalStep,
    // Al final de la canción, «pulsa otra vez»; sin canción al lado, «no hay».
    canGo: (dir) => (dir > 0 ? nb.next : nb.prev) !== null,
    songKey: filename,
  });
  // Coro - LÍDER: al abrir otra canción, o si cambia su letra.
  useLiveSongPublish({ filename, content, turn }, () => publishToChoir());
  useSongKeyboard({
    disabled: keysOff,
    paged,
    requestPage: (d) => pedal.stepOrPage(d > 0 ? 1 : -1),
    onPrev: () => handleSwipeLeft(),
    onNext: () => handleSwipeRight(),
    onTranspose: (d) => handleSetTranspose(currentTranspose + d),
    onToggleChords: handleToggleChords,
    // F: «Solo la letra» con el navegador a pantalla completa; dentro, solo
    // pone o quita la del navegador. M: los menús, sin tocar el navegador.
    onFullscreen: () => {
      if (!readerMode) enterReaderMode();
      else if (browserFs.supported) browserFs.toggle();
      else exitReaderMode();
    },
    onToggleMenus: () =>
      readerMode ? exitReaderMode() : baseAtrilState.enterReaderMode(),
    scroller: readerMode ? atril.scroller : undefined,
    onEscape: () => {
      // Primero se cierra lo abierto y vuelven los menús; luego, atrás.
      if (overlayPanel) setOverlayPanel(null);
      else if (readerMode) exitReaderMode();
      else if (navigation.canGoBack()) navigation.goBack();
    },
  });

  // Mismo color que el fondo del HTML de la letra (`bodyBg` en useSongProcessor)
  // para que el header transparente y la letra full-bleed se vean como un único
  // fondo (sin el efecto de "dos fondos").
  const screenBg = themeColors(isDark).background;

  const slideStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: slideAnim.get() }],
    opacity: sheetOpacity.get(),
  }));

  // Al deslizar se mueve SOLO la letra: la barra, la banda del directo y la
  // cabecera se quedan quietas (usuario, 05/12/2026: antes se iba la pantalla
  // entera, menús incluidos). El gesto también es solo de la letra, así que
  // la barra de abajo se puede deslizar de lado sin cambiar de canción.
  const lyricsView = (
    <Animated.View style={[styles.container, slideStyle]}>
      {/* Letra a pantalla completa: scrollea bajo el header transparente (en
          iOS, vía contentInset = altura del header). */}
      <SongDisplay
        songHtml={songHtml}
        isLoading={isSongProcessing || isLoadingSettings}
        styleState={styleState}
        onMessage={(data) => {
          if ((data as { type?: string } | null)?.type === 'sheet-ready') {
            revealSheet();
            return;
          }
          atril.onSheetMessage(data);
        }}
        overlayScript={extras.overlayScript}
        reader={atril.scroller.sheetSpeed}
        // Misma canción → transponer o cambiar la notación se pinta sin
        // recargar la hoja (ni volver arriba).
        docKey={filename}
        fullBleed
        topInset={
          readerMode
            ? insets.top
            : headerHeight > 0
              ? headerHeight
              : insets.top + 44
        }
        pageRequest={pedal.pageRequest}
        pedalKeys
        pedalHint={pedal.hint}
        liveCueTap={extras.liveCueTap}
        liveAutoPage={live.prefs.autoPage}
        // Pasar página marca con un parpadeo solo, sin anillo.
        liveSectionRing={live.view.state?.sectionMark !== 'turn'}
        liveSection={
          live.role !== 'off' &&
          !live.free &&
          live.view.state?.song?.filename === filename
            ? (live.view.state.section ?? null)
            : null
        }
        onPageEdge={pedal.onPageEdge}
      />
    </Animated.View>
  );

  const chromeView = (
    <>
      {/* Directo: flota encima de la barra (o de la píldora) y su alto
          (`onHeight`) se suma al margen de abajo de la hoja: sus cintas
          EMPUJAN la letra en vez de taparla. */}
      <LiveLayer
        bottomOffset={
          readerMode
            ? readerPillSpace(live.role !== 'off') + Math.max(insets.bottom, 8)
            : BOTTOM_BAR_SPACE + Math.max(insets.bottom, 8)
        }
        // Con la consola abierta (o sin menús), aquí solo las cintas: los
        // controles de quien dirige ya están en la consola y en la barra.
        // En el iPad, ‹ › y la consola (con su punto rojo) van en la barra:
        // la fila sería repetirlos y quitar letra.
        compact={
          readerMode || (isMaster && (atril.consoleOpen || layout.isWide))
        }
        reader={readerMode}
        consoleOpen={isMaster && atril.consoleOpen}
        paged={paged}
        onHeight={(hgt) => onLiveHeight(hgt, paged)}
        onPrev={() => handleSwipeLeft()}
        onNext={() => handleSwipeRight()}
        hasPrev={nb.prev !== null}
        hasNext={nb.next !== null}
      />
      <SongControls
        chordsVisible={chordsVisible}
        hasArrangements={songHasArrangements}
        arrangementsVisible={arrangementsVisible}
        onToggleArrangements={handleToggleArrangements}
        hasRepeats={sheetInfo.hasRepeats}
        compactView={compactView}
        onToggleCompact={handleToggleCompact}
        view={sheetView}
        currentTranspose={currentTranspose}
        currentFontSizeEm={currentFontSizeEm}
        currentFontFamily={currentFontFamily}
        availableFonts={availableFonts}
        notation={notation}
        onToggleChords={handleToggleChords}
        onSetTranspose={handleSetTranspose}
        onSetFontSize={(fontSize) => setSettings({ fontSize })}
        onSetFontFamily={(fontFamily) => setSettings({ fontFamily })}
        onToggleNotation={handleToggleNotation}
        onCopyLyrics={handleCopyLyrics}
        onOpenNotes={apuntes.openList}
        notesCount={apuntes.count}
        songTitle={_navScreenTitle}
        songFilename={filename}
        songAuthor={author}
        songKey={key}
        songCapo={capo}
        songInfo=""
        songContent={content}
        firebaseCategory={firebaseCategory}
        currentCapoOverride={currentCapoOverride}
        onSetCapoOverride={handleSetCapoOverride}
        transposeScope={voicing.scope}
        transposeMine={{
          youSee: voicingText(key, voicing.view, notation) || undefined,
          hasCapo: (baseCapo ?? 0) > 0,
        }}
        onOverlayChange={setControlsOverlayOpen}
        hidden={readerMode}
        onReaderMode={enterReaderMode}
        tunerInMenu={atril.tunerInMenu}
        leadingItems={atril.barLeading}
        trailingItems={atril.barTrailing}
        barMaxWidth={layout.isWide ? 900 : undefined}
        menuRight={layout.isWide ? spacing.md : undefined}
      />
    </>
  );

  // Swipe entre canciones (skill `gestures`). Antes solo se miraba al SOLTAR
  // —la letra no se movía con el dedo— y pedía distancia Y velocidad a la vez,
  // así que un flick corto o un arrastre lento no cambiaban de canción.
  //   · SEGUIR: la letra va pegada al dedo, 1:1. Hacia un lado sin canción
  //     (la primera o la última) cede elástica: se nota el tope.
  //   · SOLTAR: distancia o velocidad; si no, vuelve rápida con la velocidad.
  const canSwipe =
    (nb.prev !== null || nb.next !== null) &&
    Platform.OS !== 'web' &&
    // En páginas, deslizar pasa página (lo hace la hoja; en el borde pide
    // otra canción con «sheet-nav»).
    !paged;
  const hasPrev = canSwipe && nb.prev !== null;
  const hasNext = canSwipe && nb.next !== null;

  // ── Pista de gesto: «desliza para pasar de canción» ──
  // Mucha gente no descubre que en una lista (su selección, una categoría) se
  // pasa de canción deslizando. Las primeras veces (`useGestureHint`), al
  // entrar, la letra se aparta un poco hacia la canción de al lado, asoma la
  // pastilla «Siguiente · Título» y vuelve: es el propio gesto, demostrado
  // sobre la letra real. Si el usuario toca mientras, su dedo manda (el
  // gesto escribe `slideAnim` y corta la demo). En cuanto pasa de canción
  // deslizando, no vuelve a salir. Con «reducir movimiento», la letra no se
  // mueve: solo aparece la pastilla un par de segundos.
  const hintTarget: 'prev' | 'next' | null = hasNext
    ? 'next'
    : hasPrev
      ? 'prev'
      : null;
  const { due: hintDue, consume: consumeHint } = swipeHint;
  const hintSide = hintDue ? hintTarget : null;
  useSwipeHint({
    hintSide,
    consumeHint,
    reducedMotion,
    slideAnim,
    hintReveal,
    peekEnabled,
  });

  const songSwipe = useSongSwipeGesture({
    canSwipe,
    hasPrev,
    hasNext,
    slideAnim,
    peekEnabled,
    swipeArmed,
    onLearned: markSwipeLearned,
    onPrev: handleSwipeLeft,
    onNext: handleSwipeRight,
  });

  const gestureContent = (
    <View style={[styles.container, { backgroundColor: screenBg }]}>
      {/* En el móvil y el iPad, SIEMPRE dentro del detector (el gesto se
          apaga con `.enabled(canSwipe)`): alternar entre «con detector» y
          «sin él» cambia el árbol y React desmonta y vuelve a montar el
          WebView. Al pasar la hoja a páginas solas (iPad, ciertos tamaños de
          letra) `canSwipe` cambiaba, la hoja recargada volvía a avisar y
          volvía a cambiar: la letra parpadeaba en bucle o no salía nunca
          (usuario, 8/12/2026). En web no se desliza: sin detector. */}
      {Platform.OS === 'web' ? (
        lyricsView
      ) : (
        <GestureDetector gesture={songSwipe}>{lyricsView}</GestureDetector>
      )}
      {chromeView}
    </View>
  );

  return (
    <View style={{ flex: 1, backgroundColor: screenBg }}>
      {atril.renderWorkspace(gestureContent, pedal.requestPage)}
      <LiveFlash />
      {apuntes.sheets}
      <SongSwipePeeks
        prev={hasPrev ? navigationList?.[nb.prev as number]?.title : null}
        next={hasNext ? navigationList?.[nb.next as number]?.title : null}
        slide={slideAnim}
        enabled={peekEnabled}
        hintSide={hintSide}
        hintReveal={hintReveal}
        isDark={isDark}
      />
      <SongMediaSheet
        visible={showMediaSheet}
        onClose={() => setShowMediaSheet(false)}
        media={media}
        songTitle={_navScreenTitle}
        tags={songTags}
        onTagPress={(tag) => {
          pendingTagRef.current = tag;
          setShowMediaSheet(false);
        }}
        // Al pulsar reproducir NO se abre el reproductor todavía: se apunta la
        // fuente y se cierra la hoja. El reproductor nace cuando la hoja ya está
        // desmontada (`onCloseComplete`), porque en iOS la hoja es un Modal en
        // su propia ventana: aparecer por debajo de él dejaba el reproductor
        // tapado y el WebView arrancando en una ventana que no se ve.
        onPlayMedia={(source) => {
          pendingMediaRef.current = source;
          setShowMediaSheet(false);
        }}
        onOpenLink={(source) => {
          pendingLinkRef.current = source;
          setShowMediaSheet(false);
        }}
        onCloseComplete={() => {
          // La hoja ya está desmontada: aquí es donde se puede navegar o
          // presentar el reproductor sin que iOS se coma la transición.
          const pendingTag = pendingTagRef.current;
          if (pendingTag) {
            pendingTagRef.current = null;
            openCantoral('SongsList', {
              categoryId: tagCategoryId([pendingTag.slug]),
              categoryName: pendingTag.label,
            });
            return;
          }
          const pendingLink = pendingLinkRef.current;
          if (pendingLink) {
            pendingLinkRef.current = null;
            setLinkSource(pendingLink);
            return;
          }
          const pending = pendingMediaRef.current;
          if (!pending) return;
          pendingMediaRef.current = null;
          setFloatingMedia(pending);
        }}
      />
      <FloatingMediaPlayer
        source={floatingMedia}
        onClose={() => setFloatingMedia(null)}
      />
      <SongLinkViewer source={linkSource} onClose={() => setLinkSource(null)} />
      {extras.viewer}
      {isAdmin && <ArrangementInputModal {...arrEditor.modalProps} />}
      {isAdmin ? scoreEditor.sheet : null}
      <ObserveInteractiveMarker />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 0,
  },
});
