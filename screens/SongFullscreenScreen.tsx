import React, {
  useRef,
  useState,
  useEffect,
  useCallback,
  useMemo,
} from 'react';
import { useAbcParts } from '@/components/song-sheet/useAbcParts';
import {
  View,
  Text,
  StyleSheet,
  Platform,
  Pressable,
  BackHandler,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from 'expo-router/react-navigation';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { WebView } from 'react-native-webview';
import { MaterialIcons } from '@/components/ui/icons';
import GlassSurface from '@/components/ui/GlassSurface';
import PressableScale from '@/components/ui/PressableScale';
import { useRouteSong } from '@/hooks/useRouteSong';
import { cantoralHref } from '@/utils/cantoralRoutes';
import {
  songRouteParams,
  type SongFullscreenRouteParams,
  type SongNavItem,
  type SongSource,
} from '@/utils/songNavList';
import { useChoirSession } from '@/contexts/ChoirSessionContext';
import { useLive } from '@/contexts/LiveContext';
import { useSongVoicing } from '@/hooks/useSongVoicing';
import LiveLayer from '@/components/live/LiveLayer';
import LiveFlash from '@/components/live/LiveFlash';
import { usePedal } from '@/hooks/usePedal';
import { useLiveCueTap } from '@/hooks/useLiveCueTap';
import {
  PEDAL_KEY_FORWARD_SCRIPT,
  pedalHintScript,
  pedalPageScript,
} from '@/utils/pedalPage';
import {
  emitPedalKey,
  parseSheetPedalKey,
  scheduleRegrab,
} from '@/utils/pedalHub';
import { createEdgeConfirm, edgeHint } from '@/utils/pedalKeys';
import { TouchTarget } from '@/constants/theme';
import { useSelectedSongs } from '@/contexts/SelectedSongsContext';
import { h } from '@/utils/haptics';
import { resolveFullscreenSong } from '@/utils/fullscreenSong';
import { useSettings } from '@/contexts/SettingsContext';
import { trackEvent } from '@/utils/analytics';
import { hasArrangements } from '@/utils/arrangements';
import { useSongProcessor } from '@/hooks/useSongProcessor';
import { useTheme } from '@/hooks/useTheme';
import { CHROME_MAX_FONT_SCALE } from '@/hooks/useLargeText';
import { useKeyboardShortcut } from '@/hooks/useKeyboardShortcut';
import {
  AUTO_SCROLL_SPEEDS,
  AUTO_SCROLL_CONTROLLER_JS,
  useAutoScroller,
} from '@/hooks/useAutoScroller';
import typography from '@/constants/typography';
import { radii, shadows } from '@/constants/uiStyles';
import { durations, motionEasings } from '@/constants/animations';
import { useImmersiveChrome } from '@/hooks/useImmersiveChrome';
import { useLiveSongPublish } from '@/hooks/useLiveSongPublish';
import { useKeepAwakeWhileFocused } from '@/hooks/useKeepAwakeWhileFocused';
import { useBrowserFullscreen } from '@/hooks/useBrowserFullscreen';
import { makeKeydownForwarder } from '@/utils/songDisplayBridge';
import spacing from '@/constants/spacing';

/** La canción con la que se abre, ya resuelta (ver `hooks/useRouteSong.ts`). */
interface FullscreenParams extends SongNavItem {
  /** Tono y cejilla con los que se estaba viendo la canción. */
  transpose?: number;
  capoOverride?: number | null;
  /** La lista por la que se navega (categoría, etiqueta o playlist). */
  navigationList?: SongNavItem[];
  currentIndex?: number;
  source?: SongSource;
  firebaseCategory?: string;
}

const isWeb = Platform.OS === 'web';

/**
 * La columna de la derecha, de abajo arriba: play (56), modo atril (44) y,
 * en la web, pantalla completa del navegador (44). Cada botón tiene SU sitio
 * fijo: el de atril ya no baja al hueco del play al tocarlo (se escapaba de
 * debajo del dedo) y el de la web ya no va junto a la ✕, donde la cabecera
 * de la hoja solo deja sitio para un botón y un título largo se metía debajo.
 */
const PLAY_SIZE = TouchTarget.live;
const SIDE_SIZE = TouchTarget.min;
/** Círculo de cada velocidad; con su `hitSlop` llega a los 44 pt. */
const SEGMENT_SLOP = spacing.xs + 2;
const SEGMENT_SIZE = TouchTarget.min - SEGMENT_SLOP * 2;
/** Lo que mide «Muy rápido»: así el panel no cambia de ancho al cambiar. */
const SPEED_LABEL_WIDTH = 72;

// Teclas del modo atril (lo que mandan los pedales Bluetooth): las mismas que
// entiende la hoja (`songSheetLayout.ts`) cuando el foco está dentro.
const PAGE_NEXT_KEYS = ['arrowright', 'arrowdown', 'pagedown', ' ', 'enter'];
const PAGE_PREV_KEYS = ['arrowleft', 'arrowup', 'pageup'];

type SheetWindow = Window & {
  __SONG_LAYOUT__?: { page: (dir: number) => boolean };
};

type Theme = ReturnType<typeof useTheme>;
type Styles = ReturnType<typeof createStyles>;

// ─── Botón redondo de vidrio ─────────────────────────────────────────────────

/**
 * Los botones que flotan sobre la letra: el mismo vidrio que la píldora de
 * «Solo la letra» del Atril (`ReaderPill`), con la tinta del tema. Antes eran
 * círculos negros translúcidos con el icono blanco: en claro, manchas grises.
 * La sombra va en una capa de fuera: con `overflow: hidden` en la misma, iOS
 * la recortaba.
 */
function GlassButton({
  size,
  styles,
  style,
  children,
  ...rest
}: React.ComponentProps<typeof PressableScale> & {
  size: number;
  styles: Styles;
}) {
  return (
    <View style={[styles.glassShadow, { borderRadius: size / 2 }, style]}>
      <PressableScale
        {...rest}
        style={[styles.glassButton, { width: size, height: size }]}
      >
        <GlassSurface variant="regular" style={styles.round} />
        {children}
      </PressableScale>
    </View>
  );
}

// ─── Controles de auto-scroll (play + velocidades) ───────────────────────────

interface AutoScrollControlsProps {
  isPlaying: boolean;
  speedIndex: number;
  onToggle: () => void;
  onSelectSpeed: (i: number) => void;
  /** Borde derecho y alto del play: la columna de la derecha. */
  right: number;
  bottom: number;
  t: Theme;
  styles: Styles;
}

function AutoScrollControls({
  isPlaying,
  speedIndex,
  onToggle,
  onSelectSpeed,
  right,
  bottom,
  t,
  styles,
}: AutoScrollControlsProps) {
  const [expanded, setExpanded] = useState(false);
  const reducedMotion = useReducedMotion();
  const fadeAnim = useSharedValue(0);
  const hideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cancelHideTimer = useCallback(() => {
    if (hideTimerRef.current) {
      clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }, []);

  const scheduleHide = useCallback(() => {
    cancelHideTimer();
    hideTimerRef.current = setTimeout(() => setExpanded(false), 3200);
  }, [cancelHideTimer]);

  const showPicker = useCallback(() => {
    setExpanded(true);
    scheduleHide();
  }, [scheduleHide]);

  useEffect(() => {
    // Sale del play (abajo a la derecha) con la curva de salida de la casa;
    // con «reducir movimiento», solo se funde.
    fadeAnim.set(
      withTiming(expanded ? 1 : 0, {
        duration: durations.quick,
        easing: motionEasings.out,
      }),
    );
    if (!expanded) cancelHideTimer();
  }, [expanded, fadeAnim, cancelHideTimer]);

  const panelStyle = useAnimatedStyle(() => ({
    opacity: fadeAnim.get(),
    transform: reducedMotion ? [] : [{ scale: 0.96 + 0.04 * fadeAnim.get() }],
  }));

  useEffect(() => () => cancelHideTimer(), [cancelHideTimer]);

  const handlePlay = useCallback(() => {
    h.toggle();
    onToggle();
    // Al iniciar reproducción mostramos brevemente el selector como pista visual.
    if (!isPlaying) showPicker();
  }, [onToggle, isPlaying, showPicker]);

  const handleSelectSpeed = useCallback(
    (i: number) => {
      if (i !== speedIndex) h.select();
      onSelectSpeed(i);
      showPicker();
    },
    [onSelectSpeed, speedIndex, showPicker],
  );

  const currentLabel = AUTO_SCROLL_SPEEDS[speedIndex].label;

  return (
    <>
      {/* Velocidades: un panel que sale del play y tapa, mientras está,
          el botón de atril (antes asomaba por encima de la quinta). */}
      <Animated.View
        style={[
          styles.speedPanel,
          { right, bottom: bottom + PLAY_SIZE + spacing.sm },
          panelStyle,
        ]}
        pointerEvents={expanded ? 'auto' : 'none'}
      >
        <GlassSurface variant="regular" style={styles.round} />
        {/* Controles flotantes de tamaño fijo (círculos de 32 px, insignia
            de 16): techo de cromo, o los números se salían. */}
        <Text
          style={styles.speedHeading}
          numberOfLines={1}
          maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
        >
          {currentLabel}
        </Text>
        <View
          style={styles.segmentRow}
          accessibilityRole="adjustable"
          accessibilityLabel={`Velocidad: ${currentLabel}`}
        >
          {AUTO_SCROLL_SPEEDS.map((s, i) => {
            const selected = i === speedIndex;
            return (
              <Pressable
                key={s.label}
                style={({ pressed }) => [
                  styles.segment,
                  selected && styles.segmentSelected,
                  pressed && styles.segmentPressed,
                ]}
                onPress={() => handleSelectSpeed(i)}
                hitSlop={SEGMENT_SLOP}
                accessibilityRole="button"
                accessibilityLabel={s.label}
                accessibilityState={{ selected }}
              >
                <Text
                  style={[
                    styles.segmentText,
                    selected && styles.segmentTextSelected,
                  ]}
                  maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
                >
                  {i + 1}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </Animated.View>

      {/* Play / pausa; manteniendo pulsado, las velocidades. */}
      <GlassButton
        size={PLAY_SIZE}
        styles={styles}
        style={[styles.absolute, { right, bottom }]}
        onPress={handlePlay}
        onLongPress={() => {
          h.menuOpen();
          showPicker();
        }}
        accessibilityLabel={
          isPlaying ? 'Pausar desplazamiento' : 'Iniciar desplazamiento'
        }
        accessibilityHint="Mantén pulsado para elegir la velocidad"
        accessibilityRole="button"
      >
        <MaterialIcons
          name={isPlaying ? 'pause' : 'play-arrow'}
          color={t.text}
          size={28}
          // El triángulo pesa a la izquierda: centrado óptico.
          style={isPlaying ? undefined : styles.playNudge}
        />
        {/* La velocidad de ahora, pequeña, sobre el botón. */}
        <View style={styles.levelBadge} pointerEvents="none">
          <Text
            style={styles.levelBadgeText}
            maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
          >
            {speedIndex + 1}
          </Text>
        </View>
      </GlassButton>
    </>
  );
}

// ─── Pantalla ────────────────────────────────────────────────────────────────

/**
 * Ruta `/cancionero/pantalla-completa`. Params de texto como los del detalle
 * más `transpose` y `capoOverride`; la canción (con la letra viva) y la lista
 * llegan por `utils/songNavList`. Si no se encuentra (una recarga en web con
 * una canción que ya no está), se vuelve.
 */
export default function SongFullscreenScreen() {
  const params = useLocalSearchParams<SongFullscreenRouteParams>();
  const navigation = useNavigation();
  const { song, list, index, firebaseCategory, loading } = useRouteSong(params);
  const t = useTheme();
  const missing = !song && !loading;
  useEffect(() => {
    if (!missing) return;
    if (navigation.canGoBack()) navigation.goBack();
    else router.replace(cantoralHref('Categories') as never);
  }, [missing, navigation]);
  // Mientras se resuelve, el fondo del tema (antes negro siempre: un
  // fogonazo en claro).
  if (!song)
    return (
      <View style={[baseStyles.container, { backgroundColor: t.background }]} />
    );
  const capoOverride = Number(params.capoOverride);
  return (
    <SongFullscreenBody
      route={{
        params: {
          ...song,
          transpose: Number(params.transpose) || 0,
          capoOverride:
            params.capoOverride !== undefined && Number.isFinite(capoOverride)
              ? capoOverride
              : null,
          navigationList: list ?? undefined,
          currentIndex: index,
          source: params.source,
          firebaseCategory,
        },
      }}
    />
  );
}

function SongFullscreenBody({
  route,
}: {
  route: { params: FullscreenParams };
}) {
  // Modo presentación: la pantalla no se apaga mientras se toca.
  useKeepAwakeWhileFocused('song-fullscreen');
  const params = route.params;
  const navigation = useNavigation();
  const choir = useChoirSession();
  const live = useLive();
  const { getSelectedSong, getParts } = useSelectedSongs();

  // ── Qué canción se ve ─────────────────────────────────────────────────────
  // Con lista (categoría, etiqueta o playlist) se pasa de una a otra sin
  // salir; en el coro, quien escucha ve la que tiene el líder.
  const list = params.navigationList;
  const [index, setIndex] = useState<number | null>(
    list && typeof params.currentIndex === 'number'
      ? params.currentIndex
      : null,
  );
  const remote = live.free ? null : live.remote;
  const selectedNow = getSelectedSong(
    remote?.filename ??
      (list && index !== null ? list[index].filename : params.filename),
  );
  const view = useMemo(
    () =>
      resolveFullscreenSong({
        initial: params,
        list,
        index,
        choirSong: remote,
        choirOverrideTranspose: choir.overrideTranspose,
        selected: selectedNow,
      }),
    [params, list, index, remote, choir.overrideTranspose, selectedNow],
  );
  const { song, following, transpose, capoOverride, capo } = view;
  const { author, key, content } = song;
  // En las listas el título lleva el número delante («18. Alegre…»).
  const title = song.title?.replace(/^\d+\.\s*/, '');
  const canNavigate = !following && !!list && index !== null && list.length > 1;

  const go = useCallback(
    (dir: number) => {
      if (following || !list || index === null) return;
      const next = index + dir;
      if (next < 0 || next >= list.length) {
        h.limit();
        return;
      }
      h.navigate();
      setIndex(next);
    },
    [following, list, index],
  );

  // Coro - LÍDER: la canción que pasa aquí la ven todos (y su letra, si
  // cambia: una partitura que acaba de llegar con el cantoral).
  const publishHere = () =>
    live.publishSong({
      filename: song.filename,
      transpose,
      capoOverride,
      screen: 'fullscreen',
      title: song.title,
      author: song.author,
      songKey: song.key,
      capo: song.capo,
      content: song.content,
    });
  useLiveSongPublish(song, publishHere, { following, onMount: false });

  // Al salir, el detalle queda en la canción a la que se haya llegado.
  // Una sola vez: en web, salir de la pantalla completa del navegador y la
  // tecla Esc pueden llegar juntos, y un segundo goBack sacaría del detalle.
  const closedRef = useRef(false);
  const close = useCallback(() => {
    if (closedRef.current) return;
    closedRef.current = true;
    const moved = following
      ? song.filename !== params.filename
      : index !== null && index !== params.currentIndex;
    if (moved) {
      router.dismissTo(
        cantoralHref(
          'SongDetail',
          songRouteParams({
            filename: song.filename,
            list: following || !list ? [song] : list,
            currentIndex: following || !list ? 0 : (index ?? undefined),
            source: params.source,
            firebaseCategory: following
              ? remote?.firebaseCategory
              : params.firebaseCategory,
          }),
        ) as never,
      );
      return;
    }
    navigation.goBack();
  }, [following, song, params, index, list, navigation, remote]);
  // Android: el botón o gesto de atrás pasa por `close`, como la ✕ y el Esc.
  // Antes cerraba la pantalla a pelo y el detalle se quedaba en la canción
  // con la que se entró, no en la que se estaba viendo.
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'android') return;
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        close();
        return true;
      });
      return () => sub.remove();
    }, [close]),
  );
  const t = useTheme();
  const { isDark } = t;
  const styles = useMemo(() => createStyles(t), [t]);
  const insets = useSafeAreaInsets();

  // Web: Esc sale del modo presentación. F pone o quita la pantalla
  // completa del navegador (en el detalle, F abre esta pantalla); con ella
  // puesta, el Esc se lo queda el navegador y al salir se cierra igual.
  const browserFs = useBrowserFullscreen(close);
  useKeyboardShortcut('f', (e) => {
    if ((e as { repeat?: boolean }).repeat) return;
    if (browserFs.supported) browserFs.toggle();
    else close();
  });
  useKeyboardShortcut('escape', close, {
    preventDefault: false,
  });

  useEffect(() => {
    trackEvent('modo_presentacion');
  }, []);

  const { settings, setSettings } = useSettings();
  const {
    chordsVisible,
    fontSize,
    fontFamily,
    notation,
    compactView,
    verseNumbers,
    chorusStyle,
    chorusLabel,
    airy,
    pagedFullscreen,
    songMap,
  } = settings;
  // Modo atril: páginas en vez de scroll (también en web: un portátil con
  // pedal es un atril).
  const paged = pagedFullscreen;

  // En presentación mostramos los arreglos siempre que la canción los tenga.
  const songHasArrangements = useMemo(
    () => hasArrangements(content),
    [content],
  );

  // Cada aparato ve lo suyo (`utils/songVoicing.ts`); aquí no se edita.
  const voicing = useSongVoicing({
    filename: song.filename,
    key,
    songCapo: song.capo ?? 0,
    notation,
    base: { transpose, capo: capo ?? 0 },
    parts: following
      ? remote?.parts
      : selectedNow
        ? getParts(song.filename)
        : undefined,
    prefs: live.prefs,
    editable: false,
    onSetPart: () => {},
  });

  // Partituras: plegadas las que no son tuyas (o a tu gusto, guardado).
  const abc = useAbcParts(song.filename, content);
  const { songHtml, styleState } = useSongProcessor({
    originalChordPro: content || null,
    currentTranspose: voicing.view.transpose,
    chordsVisible,
    arrangementsVisible: songHasArrangements,
    compact: compactView,
    verseNumbers,
    chorusStyle,
    chorusLabel,
    airy,
    paged,
    songMap,
    currentFontSizeEm: fontSize * 1.6,
    currentFontFamily: fontFamily,
    title,
    author,
    key,
    capo: voicing.view.capo,
    abcFollowCapo: live.prefs.abcFollowCapo,
    ...voicing.header,
    notation,
    isFullscreen: true,
    isDark,
    // En pantalla completa (el atril) se respeta Escenario/Sol.
    sheetTheme: settings.sheetTheme,
    topInset: Math.max(insets.top, 16) + 56,
    bottomInset: Math.max(insets.bottom, 16) + 96,
    ...abc.sheet,
  });

  const webViewRef = useRef<WebView | null>(null);
  // Web: la canción va en un iframe (como en el detalle) para que corra el
  // script de la hoja (cortes, columnas, páginas). El auto-scroll mueve su
  // documento.
  const webContainerRef = useRef<HTMLElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [webDocKey, setWebDocKey] = useState(0);

  // Push live style updates (font size, theme, etc.) into the WebView/iframe
  // without rebuilding the HTML. Mirrors SongDisplay's bridge.
  useEffect(() => {
    if (!styleState) return;
    const payload = JSON.stringify(styleState);
    if (isWeb) {
      try {
        iframeRef.current?.contentWindow?.postMessage(payload, '*');
      } catch {
        /* noop */
      }
      return;
    }
    if (!webViewRef.current) return;
    const js = `(function(){try{var s=${payload};if(window.__SONG_BRIDGE__){window.__SONG_BRIDGE__.apply(s);}}catch(_){};true;})();`;
    webViewRef.current.injectJavaScript(js);
  }, [styleState]);

  // Los controles se apagan solos y vuelven con cualquier toque o tecla.
  const chrome = useImmersiveChrome();
  const { poke } = chrome;
  useEffect(() => {
    if (!isWeb) return;
    window.addEventListener('mousemove', poke);
    window.addEventListener('mousedown', poke);
    window.addEventListener('keydown', poke);
    return () => {
      window.removeEventListener('mousemove', poke);
      window.removeEventListener('mousedown', poke);
      window.removeEventListener('keydown', poke);
    };
  }, [poke]);

  const autoScroll = useAutoScroller({
    webViewRef,
    webContainerRef:
      webContainerRef as React.MutableRefObject<HTMLDivElement | null>,
    webKey: webDocKey,
  });

  // Mensajes de la hoja: pasar de canción (fin de página, deslizar, flechas)
  // y los del auto-scroll.
  const [nativeLoads, setNativeLoads] = useState(0);
  useEffect(() => {
    if (!abc.script) return;
    if (isWeb) (iframeRef.current?.contentWindow as any)?.eval?.(abc.script);
    else webViewRef.current?.injectJavaScript(abc.script);
  }, [abc.script, webDocKey, nativeLoads]);
  // Pedal al final (o al principio) de la canción: la primera vez se avisa
  // («Pulsa otra vez…», dentro de la hoja: aquí los toasts quedan debajo del
  // modal) y la segunda, en el mismo sentido y a tiempo, cambia de canción.
  const [edge] = useState(() => createEdgeConfirm());
  useEffect(() => {
    edge.reset();
  }, [song.filename, edge]);
  const onPedalEdge = useCallback(
    (dir: 1 | -1) => {
      const say = (text: string) =>
        webViewRef.current?.injectJavaScript(pedalHintScript(text));
      // Quien sigue el directo no cambia de canción (la pone quien dirige).
      if (following) return;
      const target = index === null ? -1 : index + dir;
      const can = !!list && target >= 0 && target < list.length;
      if (!can) {
        edge.reset();
        h.limit();
        say(edgeHint(dir, false));
        return;
      }
      if (edge.hit(dir) === 'go') go(dir);
      else {
        h.select();
        say(edgeHint(dir, true));
      }
    },
    [edge, following, list, index, go],
  );
  const handleMessage = useCallback(
    (event: { nativeEvent: { data: string } }) => {
      try {
        const msg = JSON.parse(event.nativeEvent.data);
        // Teclas que se ha quedado la hoja (iPadOS le da el foco): al pedal.
        const key = parseSheetPedalKey(msg);
        if (key) {
          emitPedalKey(key);
          return;
        }
        if (msg && msg.type === 'pageEdge') {
          poke();
          onPedalEdge(msg.dir === -1 ? -1 : 1);
          return;
        }
        if (abc.onMessage(msg)) return;
        if (msg && msg.type === 'sheet-touch') {
          poke();
          return;
        }
        if (msg && msg.type === 'sheet-nav') {
          poke();
          go(msg.dir > 0 ? 1 : -1);
          return;
        }
      } catch {
        /* no es nuestro */
      }
      autoScroll.handleWebViewMessage(event);
    },
    [go, autoScroll, poke, abc, onPedalEdge],
  );
  useEffect(() => {
    if (!isWeb) return;
    const onWindowMessage = (ev: MessageEvent) => {
      if (ev.source !== iframeRef.current?.contentWindow) return;
      if (typeof ev.data === 'string')
        handleMessage({ nativeEvent: { data: ev.data } });
    };
    window.addEventListener('message', onWindowMessage);
    return () => window.removeEventListener('message', onWindowMessage);
  }, [handleMessage]);
  const handleIframeLoad = () => {
    const frame = iframeRef.current;
    const doc = frame?.contentDocument;
    if (!frame || !doc) return;
    webContainerRef.current = (doc.scrollingElement as HTMLElement) ?? null;
    setWebDocKey((k) => k + 1);
    try {
      frame.contentWindow?.postMessage(JSON.stringify(styleState), '*');
    } catch {
      /* noop */
    }
    // Las teclas pulsadas con el foco en la hoja no suben a la ventana: se
    // reenvían a los atajos de aquí (Esc, F, auto-scroll), con sus
    // modificadores (⌘F es buscar, no salir). Lo que la hoja ya ha usado
    // (pasar página en el atril) y las flechas laterales (con scroll, la
    // hoja ya pide la canción con «sheet-nav») no, o se haría dos veces.
    const forward = makeKeydownForwarder(window);
    doc.addEventListener('keydown', (e) => {
      if (e.defaultPrevented) return;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') return;
      forward(e);
    });
    // Foco en la hoja al entrar: el pedal pasa página sin hacer clic antes.
    frame.contentWindow?.focus();
  };

  // Al pasar a páginas, el scroll automático no pinta nada.
  const { pause: pauseAutoScroll } = autoScroll;
  useEffect(() => {
    if (paged) pauseAutoScroll();
  }, [paged, pauseAutoScroll]);
  const togglePaged = () => {
    h.toggle();
    setSettings({ pagedFullscreen: !pagedFullscreen });
    // El foco vuelve a la hoja: el pedal sigue funcionando tras el botón.
    if (isWeb) iframeRef.current?.contentWindow?.focus();
  };

  // Atajos de teclado (con el foco fuera de la hoja, o reenviados desde ella).
  // Con scroll: espacio = play/pause, ↑/↓ = velocidad, ←/→ = canción.
  const scrollKeys = { disabled: paged };
  useKeyboardShortcut(' ', () => autoScroll.toggle(), scrollKeys);
  useKeyboardShortcut(
    'arrowup',
    () => autoScroll.setSpeedIndex(autoScroll.speedIndex + 1),
    scrollKeys,
  );
  useKeyboardShortcut(
    'arrowdown',
    () => autoScroll.setSpeedIndex(autoScroll.speedIndex - 1),
    scrollKeys,
  );
  useKeyboardShortcut('arrowright', () => go(1), scrollKeys);
  useKeyboardShortcut('arrowleft', () => go(-1), scrollKeys);
  // En el atril, el pedal pasa página; al acabar, de canción (como dentro).
  // Si diriges con «pasa de sección», antes mueve «estamos aquí».
  const cueTap = useLiveCueTap(song.filename, song.content);
  const pageOrGo = (dir: number) => {
    if (cueTap.pedalStep(dir > 0 ? 1 : -1)) return;
    const sheet = iframeRef.current?.contentWindow as SheetWindow | null;
    if (!sheet?.__SONG_LAYOUT__?.page(dir)) go(dir);
  };
  const pagedKeys = { disabled: !paged };
  // Pedal en iOS/Android (en la web lo llevan los atajos de arriba).
  usePedal({
    enabled: !isWeb,
    onAction: (a) => {
      poke();
      if (a === 'nextSong') go(1);
      else if (a === 'prevSong') go(-1);
      else if (cueTap.pedalStep(a === 'next' ? 1 : -1)) return;
      else {
        edge.step(a === 'next' ? 1 : -1);
        webViewRef.current?.injectJavaScript(
          pedalPageScript(a === 'next' ? 1 : -1, 'pageEdge'),
        );
      }
    },
  });
  useKeyboardShortcut(PAGE_NEXT_KEYS, () => pageOrGo(1), pagedKeys);
  useKeyboardShortcut(PAGE_PREV_KEYS, () => pageOrGo(-1), pagedKeys);

  // Web: con los controles escondidos, también el cursor (sobre la hoja, que
  // es otro documento, y sobre lo demás); vuelve al mover el ratón.
  const hideCursor = isWeb && !chrome.shown;
  useEffect(() => {
    if (isWeb) setSheetCursor(iframeRef.current, hideCursor);
  }, [hideCursor, webDocKey]);

  // Entrada: en iOS y Android ya sube la hoja del sistema (`fullScreenModal`);
  // fundirla además la dejaba transparente mientras subía (se veía el
  // detalle a través). En la web, que no anima la pila, un fundido corto con
  // la curva de salida; con «reducir movimiento», nada.
  const reducedMotion = useReducedMotion();
  const fadeAnim = useSharedValue(isWeb && !reducedMotion ? 0 : 1);
  useEffect(() => {
    if (fadeAnim.get() < 1)
      fadeAnim.set(
        withTiming(1, { duration: durations.base, easing: motionEasings.out }),
      );
  }, [fadeAnim]);

  const screenStyle = useAnimatedStyle(() => ({ opacity: fadeAnim.get() }));

  // Esquinas: el área segura cuenta también de lado (el móvil girado, con la
  // isla a un lado); antes los botones quedaban a 16 del borde de la pantalla.
  const closeTop = Math.max(insets.top, spacing.sm + spacing.xs) + spacing.sm;
  const controlsBottom =
    Math.max(insets.bottom, spacing.sm + spacing.xs) + spacing.md;
  const rightEdge = Math.max(insets.right, spacing.md);
  const leftEdge = Math.max(insets.left, spacing.md);
  const sideRight = rightEdge + (PLAY_SIZE - SIDE_SIZE) / 2;
  const pagedBottom = controlsBottom + PLAY_SIZE + spacing.sm;
  const browserFsBottom = pagedBottom + SIDE_SIZE + spacing.sm;
  // Quien dirige pasa de canción desde aquí: botones de directo (56 pt).
  const navSize = live.role !== 'off' ? TouchTarget.live : TouchTarget.min;
  const masterName =
    live.view.state?.by.name || choir.session?.master?.name || null;

  return (
    <Animated.View
      style={[
        baseStyles.container,
        { backgroundColor: t.background },
        hideCursor && webHiddenCursor,
        screenStyle,
      ]}
    >
      {/* Contenido de la canción */}
      <View style={baseStyles.contentWrapper}>
        {isWeb ? (
          <iframe
            ref={iframeRef}
            srcDoc={songHtml}
            onLoad={handleIframeLoad}
            title={title ? `Canción: ${title}` : 'Canción'}
            style={webFrameStyle}
          />
        ) : (
          <WebView
            ref={webViewRef}
            // Como en el detalle: el HTML va inline y no se navega a ningún
            // sitio (el contenido viene de Firebase, ver docs/SEGURIDAD.md).
            originWhitelist={['about:blank']}
            onShouldStartLoadWithRequest={(req) => req.url === 'about:blank'}
            source={{ html: songHtml }}
            // La escala de letra del sistema la pone la hoja en su CSS (igual en iOS
            // y Android); sin esto Android la aplicaba OTRA vez por su cuenta.
            textZoom={100}
            style={{ flex: 1, backgroundColor: 'transparent' }}
            showsVerticalScrollIndicator={false}
            contentInsetAdjustmentBehavior="never"
            automaticallyAdjustContentInsets={false}
            // Las teclas que le lleguen a la hoja, al pedal (en iPadOS el
            // foco se va a ella tras la primera flecha).
            injectedJavaScriptBeforeContentLoaded={PEDAL_KEY_FORWARD_SCRIPT}
            injectedJavaScript={AUTO_SCROLL_CONTROLLER_JS}
            onLoadEnd={() => {
              autoScroll.handleWebViewLoad();
              setNativeLoads((n) => n + 1);
              // Hoja nueva (otra canción): el foco del teclado, al pedal.
              scheduleRegrab(150);
            }}
            onMessage={handleMessage}
          />
        )}
      </View>
      {/* Directo: cintas y reacciones (empujan la hoja, no la tapan). */}
      <LiveLayer compact bottomOffset={controlsBottom + TouchTarget.live} />
      <LiveFlash />
      {abc.viewer}

      {/* Cerrar — esquina superior derecha. Con los controles escondidos
          solo se atenúa: la salida siempre está a la vista. */}
      <Animated.View
        style={[
          styles.absolute,
          styles.top,
          { top: closeTop, right: rightEdge },
          chrome.dimStyle,
        ]}
      >
        <GlassButton
          size={SIDE_SIZE}
          styles={styles}
          onPress={close}
          accessibilityRole="button"
          accessibilityLabel="Cerrar pantalla completa"
          accessibilityHint={isWeb ? 'Tecla Esc' : undefined}
        >
          <MaterialIcons name="close" color={t.text} size={22} />
        </GlassButton>
      </Animated.View>

      {/* Los controles de abajo se apagan solos mientras se lee. */}
      <Animated.View
        style={[StyleSheet.absoluteFill, chrome.style]}
        pointerEvents={chrome.shown ? 'box-none' : 'none'}
        onTouchStart={poke}
      >
        {/* Pasar de canción (lista) o aviso de que se sigue a quien dirige. */}
        {canNavigate && (
          <View
            style={[
              styles.navCluster,
              { left: leftEdge, bottom: controlsBottom },
            ]}
            accessibilityRole="toolbar"
          >
            <GlassSurface variant="regular" style={styles.round} />
            <NavButton
              dir={-1}
              size={navSize}
              disabled={index === 0}
              onPress={() => go(-1)}
              t={t}
            />
            <Text
              style={styles.navCount}
              maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
              accessibilityLabel={`Canción ${index! + 1} de ${list!.length}`}
            >
              {index! + 1} / {list!.length}
            </Text>
            <NavButton
              dir={1}
              size={navSize}
              disabled={index === list!.length - 1}
              onPress={() => go(1)}
              t={t}
            />
          </View>
        )}
        {following && (
          <View
            style={[
              styles.navCluster,
              styles.followPill,
              { left: leftEdge, bottom: controlsBottom },
            ]}
            accessible
            accessibilityLabel={`Sigues a ${masterName || 'quien dirige'}: la canción la elige quien dirige`}
          >
            <GlassSurface variant="regular" style={styles.round} />
            <MaterialIcons name="groups" size={18} color={t.textSecondary} />
            <Text
              style={styles.followText}
              numberOfLines={1}
              maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
            >
              Sigues a {masterName || 'quien dirige'}
            </Text>
          </View>
        )}

        {/* Pantalla completa del navegador (web), arriba de la columna. */}
        {browserFs.supported && (
          <GlassButton
            size={SIDE_SIZE}
            styles={styles}
            style={[
              styles.absolute,
              { right: sideRight, bottom: browserFsBottom },
            ]}
            onPress={() => {
              browserFs.toggle();
              // El foco vuelve a la hoja (espacio o Intro no repiten el botón).
              iframeRef.current?.contentWindow?.focus();
            }}
            accessibilityRole="switch"
            accessibilityState={{ checked: browserFs.active }}
            accessibilityLabel="Pantalla completa del navegador (F)"
          >
            <MaterialIcons
              name={browserFs.active ? 'fullscreen-exit' : 'fullscreen'}
              color={t.text}
              size={22}
            />
          </GlassButton>
        )}

        {/* Modo atril (páginas): encima del play, y ahí se queda aunque el
            play se vaya (en páginas no hay scroll que automatizar). */}
        <GlassButton
          size={SIDE_SIZE}
          styles={styles}
          style={[styles.absolute, { right: sideRight, bottom: pagedBottom }]}
          onPress={togglePaged}
          accessibilityRole="switch"
          accessibilityState={{ checked: paged }}
          // Un interruptor dice qué es y su estado dice si está puesto
          // (antes la etiqueta cambiaba con él: «Volver al scroll»).
          accessibilityLabel="Modo atril"
          accessibilityHint="Pasar página con un toque o un pedal"
        >
          <MaterialIcons
            name={paged ? 'swap-vert' : 'auto-stories'}
            color={t.text}
            size={22}
          />
        </GlassButton>

        {!paged && (
          <AutoScrollControls
            isPlaying={autoScroll.isPlaying}
            speedIndex={autoScroll.speedIndex}
            onToggle={autoScroll.toggle}
            onSelectSpeed={autoScroll.setSpeedIndex}
            right={rightEdge}
            bottom={controlsBottom}
            t={t}
            styles={styles}
          />
        )}
      </Animated.View>
    </Animated.View>
  );
}

/** ‹ / › de la lista: apagado en los extremos, con el tope en háptica. */
function NavButton({
  dir,
  size,
  disabled,
  onPress,
  t,
}: {
  dir: -1 | 1;
  size: number;
  disabled: boolean;
  onPress: () => void;
  t: Theme;
}) {
  return (
    <PressableScale
      style={{ width: size, height: size, ...centered }}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      accessibilityLabel={dir < 0 ? 'Canción anterior' : 'Canción siguiente'}
    >
      <MaterialIcons
        name={dir < 0 ? 'chevron-left' : 'chevron-right'}
        size={28}
        color={disabled ? t.textMuted : t.text}
      />
    </PressableScale>
  );
}

const centered = {
  justifyContent: 'center',
  alignItems: 'center',
} as const;

/** El cursor dentro de la hoja (otro documento: no hereda el de fuera). */
function setSheetCursor(frame: HTMLIFrameElement | null, hide: boolean) {
  const root = frame?.contentDocument?.documentElement;
  if (root) root.style.cursor = hide ? 'none' : '';
}

/** Cursor escondido (web) con los controles: `cursor` no está en ViewStyle. */
const webHiddenCursor = { cursor: 'none' } as object;

const webFrameStyle = {
  width: '100%',
  height: '100%',
  border: 'none',
  display: 'block',
} as React.CSSProperties;

const baseStyles = StyleSheet.create({
  container: {
    flex: 1,
  },
  contentWrapper: {
    flex: 1,
  },
});

const createStyles = (t: Theme) =>
  StyleSheet.create({
    absolute: { position: 'absolute', zIndex: 4 },
    top: { zIndex: 5 },
    round: { borderRadius: radii.pillFull },
    /* Botón de vidrio: la sombra fuera, el recorte dentro. */
    glassShadow: {
      ...shadows.raised,
    },
    glassButton: {
      borderRadius: radii.pillFull,
      overflow: 'hidden',
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: t.separator,
      ...centered,
    },
    /* Anterior / siguiente — abajo a la izquierda */
    navCluster: {
      position: 'absolute',
      flexDirection: 'row',
      alignItems: 'center',
      padding: 2,
      borderRadius: radii.pillFull,
      overflow: 'hidden',
      zIndex: 3,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: t.separator,
    },
    navCount: {
      ...typography.subhead,
      color: t.text,
      fontWeight: '700',
      fontVariant: ['tabular-nums'],
      minWidth: spacing.xl + spacing.md,
      textAlign: 'center',
    },
    followPill: {
      gap: spacing.sm,
      minHeight: TouchTarget.min,
      paddingHorizontal: spacing.md,
      // El nombre de quien dirige puede ser largo: que no cruce la pantalla
      // hasta el play.
      maxWidth: '60%',
    },
    followText: {
      ...typography.subhead,
      color: t.text,
      fontWeight: '600',
      flexShrink: 1,
    },
    /* Panel de velocidades, encima del play */
    speedPanel: {
      position: 'absolute',
      zIndex: 6,
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: SIDE_SIZE,
      paddingLeft: spacing.md,
      paddingRight: spacing.xs + 2,
      borderRadius: radii.pillFull,
      overflow: 'hidden',
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: t.separator,
      gap: spacing.sm,
      transformOrigin: 'bottom right',
    },
    speedHeading: {
      ...typography.footnote,
      color: t.textSecondary,
      fontWeight: '600',
      minWidth: SPEED_LABEL_WIDTH,
      textAlign: 'right',
    },
    // Separadas lo que sobresale su zona de toque: así no se pisan y un
    // dedo entre dos no cae en la de al lado.
    segmentRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: SEGMENT_SLOP * 2,
    },
    playNudge: { marginLeft: 2 },
    segment: {
      width: SEGMENT_SIZE,
      height: SEGMENT_SIZE,
      borderRadius: radii.pillFull,
      backgroundColor: t.cardRaised,
      ...centered,
    },
    segmentSelected: {
      backgroundColor: t.text,
    },
    segmentPressed: {
      opacity: 0.7,
    },
    segmentText: {
      ...typography.footnote,
      color: t.textSecondary,
      fontWeight: '700',
      fontVariant: ['tabular-nums'],
    },
    segmentTextSelected: {
      color: t.background,
    },
    /* La velocidad de ahora, sobre el play */
    levelBadge: {
      position: 'absolute',
      top: spacing.xs,
      right: spacing.xs,
      minWidth: spacing.md,
      height: spacing.md,
      borderRadius: radii.pillFull,
      paddingHorizontal: spacing.xs,
      backgroundColor: t.text,
      ...centered,
    },
    levelBadgeText: {
      ...typography.overline,
      color: t.background,
      fontWeight: '800',
      lineHeight: 12,
      fontVariant: ['tabular-nums'],
    },
  });
