import { Palette, SheetPalette } from '@/constants/theme';
import React, { useEffect, useRef, useState } from 'react';
import {
  emitPedalKey,
  parseSheetPedalKey,
  scheduleRegrab,
} from '@/utils/pedalHub';
import {
  PEDAL_KEY_FORWARD_SCRIPT,
  pedalHintScript,
  pedalPageScript,
} from '@/utils/pedalPage';
import { readerScript } from '@/utils/readerScript';
import { liveCueTapScript, liveSectionScript } from '@/utils/liveSections';
import { View, StyleSheet, Platform } from 'react-native';
import { WebView } from 'react-native-webview';
import { Spinner } from 'heroui-native';
import { useColorScheme } from '@/hooks/useColorScheme';
import { useResponsiveLayout } from '@/hooks/useResponsiveLayout';
import type { SongStyleState } from '@/hooks/useSongProcessor';
import { themeColors } from '@/constants/colors';
import { radii } from '@/constants/uiStyles';
import {
  makeKeydownForwarder,
  nextSongView,
  swapBodyScript,
  type SongView,
} from '@/utils/songDisplayBridge';
import { logger } from '@/utils/logger';

/** Ejecuta `js` en la página de la hoja (web). `Window` no declara `eval`. */
function evalInFrame(frame: HTMLIFrameElement | null, js: string) {
  (
    frame?.contentWindow as (Window & { eval(js: string): unknown }) | null
  )?.eval(js);
}

interface SongDisplayProps {
  songHtml: string;
  isLoading: boolean;
  /**
   * Live style snapshot. Changes are pushed into the WebView via
   * `postMessage` / `injectJavaScript`, avoiding the full HTML reload that
   * caused the previous 200–500ms flicker on every settings tweak.
   */
  styleState?: SongStyleState;
  /**
   * Mensajes que la página (HTML/WebView) envía a RN. Usado en modo admin para
   * el long-press de arreglos (`{ type: 'arr-longpress', line }`).
   */
  onMessage?: (data: any) => void;
  /**
   * Letra a pantalla completa (sin tarjeta con márgenes): ocupa todo el ancho,
   * sin borde redondeado ni sombra. Usado en el detalle de canción para que la
   * letra scrollee bajo el header transparente (efecto glass, como categorías).
   */
  fullBleed?: boolean;
  /**
   * Inset superior del scroll (iOS): la letra empieza por debajo del header
   * transparente pero scrollea por debajo de él. Solo aplica con `fullBleed`.
   */
  topInset?: number;
  /**
   * Selector CSS de la parte de la hoja que hay que enseñar (se desplaza
   * hasta ella al cambiar y al cargar). `null` = arriba del todo. Lo usa el
   * onboarding del cantoral para enseñar el estribillo al elegir su estilo.
   */
  scrollTo?: string | null;
  /**
   * Qué documento es (el `filename` de la canción). Mientras no cambie, un
   * HTML nuevo con la misma carcasa —transponer, cambiar la notación— se pinta
   * DENTRO de la página ya cargada, sin recargarla: sin parpadeo y sin volver
   * arriba (`utils/songDisplayBridge.ts`). Sin `docKey`, cada HTML nuevo
   * recarga, como siempre.
   */
  docKey?: string;
  /**
   * Pasar página (pedal, `04-directo.md` §8): cada vez que cambia `n` se
   * desplaza una pantalla en `dir`. Si ya estaba en el borde, avisa con
   * `onPageEdge` (la pantalla pasa entonces de canción).
   */
  pageRequest?: { dir: number; n: number } | null;
  onPageEdge?: (dir: 1 | -1) => void;
  /**
   * La hoja le pasa al pedal las teclas que le lleguen a ella (iOS/Android):
   * en iPadOS el foco del teclado se va a la hoja tras la primera flecha
   * (`PEDAL_KEY_FORWARD_SCRIPT`). Solo donde hay pedal (el detalle): en las
   * demás, las flechas siguen desplazando la hoja.
   */
  pedalKeys?: boolean;
  /** Aviso del pedal en el centro de la hoja; cada `n` nuevo se enseña. */
  pedalHint?: { text: string; n: number } | null;
  /**
   * Directo: la sección (índice de `buildSheet`) que se está cantando; se
   * resalta y se lleva a la vista. `null` = ninguna.
   */
  liveSection?: number | null;
  /** Quien dirige: doble toque en una sección = «estamos aquí». */
  liveCueTap?: boolean;
  /** Quien sigue, en páginas: pasar a la página de `liveSection`. */
  liveAutoPage?: boolean;
  /**
   * Directo: deja el anillo en `liveSection` (≤ 1 min) además del parpadeo.
   * `false` con la marca de pasar página: solo el parpadeo.
   */
  liveSectionRing?: boolean;
  /**
   * JS que se ejecuta en la hoja cuando está lista, cada vez que cambia y
   * tras pintar otra versión dentro (apuntes, `utils/apuntesScript.ts`).
   */
  overlayScript?: string | null;
  /**
   * «Solo la letra» (`utils/readerScript.ts`): px/s del desplazamiento
   * automático (0 = en pausa) o `null` con los menús puestos.
   */
  reader?: number | null;
}

/**
 * Lleva la hoja hasta `selector` (o arriba del todo con `null`). Sin
 * `selector` (undefined) no hace nada: casi nadie lo pide.
 */
function runScroll(
  selector: string | null | undefined,
  webView: WebView | null,
  iframe: HTMLIFrameElement | null,
) {
  if (selector === undefined) return;
  const js = scrollScript(selector);
  if (iframe) {
    try {
      // srcDoc hereda el origen: el documento del iframe es accesible.
      evalInFrame(iframe, js);
    } catch {
      /* noop */
    }
  } else {
    webView?.injectJavaScript(js);
  }
}

/** JS que lleva la hoja hasta `selector` (o arriba del todo). */
function scrollScript(selector: string | null): string {
  return `(function(){setTimeout(function(){var e=${JSON.stringify(
    selector,
  )};var el=e&&document.querySelector(e);if(el){el.scrollIntoView({block:'start',behavior:'smooth'});}else{window.scrollTo({top:0,behavior:'smooth'});}},150);true;})();`;
}

const SongDisplay: React.FC<SongDisplayProps> = ({
  songHtml,
  isLoading,
  styleState,
  onMessage,
  fullBleed = false,
  topInset = 0,
  scrollTo,
  docKey,
  pageRequest,
  onPageEdge,
  pedalKeys = false,
  pedalHint = null,
  liveSection = null,
  liveCueTap = false,
  liveAutoPage = true,
  liveSectionRing = true,
  overlayScript = null,
  reader = null,
}) => {
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';
  const layout = useResponsiveLayout();
  const webViewRef = useRef<WebView>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  // Tracks whether the document is loaded so we can flush queued style updates.
  const readyRef = useRef(false);
  // Latest style we tried to apply (to re-flush on (re)load).
  // Fondo de detrás de la hoja: el de su tema (Escenario y Sol mandan sobre
  // el de la app), para que no asome otro color al hacer scroll.
  const sheetBg = styleState?.sheetTheme
    ? SheetPalette[styleState.sheetTheme].bg
    : themeColors(isDark).background;
  const pendingStyleRef = useRef<SongStyleState | undefined>(styleState);
  // Latest onMessage in a ref so the web listener stays stable.
  const onMessageRef = useRef(onMessage);
  const onPageEdgeRef = useRef(onPageEdge);
  // Al día tras cada render (el primer efecto: antes que los que los leen).
  useEffect(() => {
    pendingStyleRef.current = styleState;
    onMessageRef.current = onMessage;
    onPageEdgeRef.current = onPageEdge;
  });

  // Parse a raw message string coming from the page and relay it.
  const handleRawMessage = (raw: string) => {
    if (!raw) return;
    try {
      const data = JSON.parse(raw);
      if (data?.type === 'pageEdge') {
        onPageEdgeRef.current?.(data.dir === -1 ? -1 : 1);
        return;
      }
      const key = parseSheetPedalKey(data);
      if (key) {
        emitPedalKey(key);
        return;
      }
      onMessageRef.current?.(data);
    } catch {
      /* ignore non-JSON messages */
    }
  };

  // Pedal: una página más (o el borde, que lo decide la pantalla).
  useEffect(() => {
    if (!pageRequest) return;
    const js = pedalPageScript(pageRequest.dir, 'pageEdge');
    if (Platform.OS === 'web') {
      try {
        evalInFrame(iframeRef.current, js);
      } catch {
        /* noop */
      }
    } else {
      webViewRef.current?.injectJavaScript(js);
    }
  }, [pageRequest]);

  // Pedal: «Pulsa otra vez para pasar a la siguiente canción» y compañía.
  useEffect(() => {
    if (!pedalHint) return;
    const js = pedalHintScript(pedalHint.text);
    if (Platform.OS === 'web') {
      try {
        evalInFrame(iframeRef.current, js);
      } catch {
        /* noop */
      }
    } else {
      webViewRef.current?.injectJavaScript(js);
    }
  }, [pedalHint]);

  // Lo que la página tiene cargado (`loaded`, lo que va en `source`/`srcDoc`)
  // y lo que enseña (`shown`). Difieren cuando un HTML nuevo se ha pintado
  // dentro de la página sin recargarla; `swaps` cuenta esos cambios para que
  // el efecto de abajo los mande. Se ajusta durante el render (el patrón de
  // React para "cambiar estado cuando cambia una prop").
  const [ready, setReady] = useState(false);
  // Si el sistema cierra el proceso del WebView (iOS lo hace con poca
  // memoria, tras horas de directo en un iPad viejo), la hoja se queda
  // congelada o en blanco y no responde a nada: ni pasar página ni el pedal.
  // Se vuelve a montar (otra `key`) con lo que se estaba viendo (19/12/2026).
  const [webKey, setWebKey] = useState(0);
  const [view, setView] = useState<SongView>({
    loaded: songHtml,
    key: docKey,
    shown: songHtml,
    swaps: 0,
  });
  const { view: nextView, ready: nextReady } = nextSongView(view, ready, {
    html: songHtml,
    docKey,
    isLoading,
  });
  if (nextView !== view) setView(nextView);
  if (nextReady !== ready) setReady(nextReady);

  // Pinta el HTML nuevo dentro de la página ya cargada.
  useEffect(() => {
    if (view.swaps === 0) return;
    const js = swapBodyScript(view.shown);
    if (Platform.OS === 'web') {
      try {
        // srcDoc hereda el origen: el documento del iframe es accesible.
        evalInFrame(iframeRef.current, js);
      } catch {
        /* noop */
      }
    } else {
      webViewRef.current?.injectJavaScript(js);
    }
  }, [view.swaps, view.shown]);

  // Directo: resaltar la sección que se canta (también tras recargar).
  useEffect(() => {
    if (!ready) return;
    const js =
      liveSectionScript(liveSection ?? -1, liveAutoPage, liveSectionRing) +
      liveCueTapScript(liveCueTap);
    if (Platform.OS === 'web') {
      try {
        evalInFrame(iframeRef.current, js);
      } catch {
        /* noop */
      }
    } else {
      webViewRef.current?.injectJavaScript(js);
    }
  }, [
    liveSection,
    liveSectionRing,
    liveCueTap,
    liveAutoPage,
    ready,
    view.swaps,
  ]);

  // Capas encima de la hoja (apuntes): también tras recargar o intercambiar.
  useEffect(() => {
    if (!ready || !overlayScript) return;
    if (Platform.OS === 'web') {
      try {
        evalInFrame(iframeRef.current, overlayScript);
      } catch {
        /* noop */
      }
    } else {
      webViewRef.current?.injectJavaScript(overlayScript);
    }
  }, [overlayScript, ready, view.swaps]);

  // «Solo la letra»: desplazamiento automático y aviso de toques. Una hoja
  // que nunca ha estado en ese modo no carga nada.
  const readerUsed = useRef(false);
  useEffect(() => {
    if (!ready || (reader === null && !readerUsed.current)) return;
    readerUsed.current = true;
    const js = readerScript(reader);
    if (Platform.OS === 'web') {
      try {
        evalInFrame(iframeRef.current, js);
      } catch {
        /* noop */
      }
    } else {
      webViewRef.current?.injectJavaScript(js);
    }
  }, [reader, ready, view.loaded]);

  // Lo último al cargar, detrás del estilo, el directo y los apuntes: la
  // hoja ya no espera nada más y se enseña en cuanto acaba de maquetar (sin
  // los 200 ms «por si acaso» en cada cambio de canción). Por el mismo canal
  // que el estilo, para que en web llegue después de él.
  useEffect(() => {
    if (!ready) return;
    const payload = JSON.stringify({ loaded: true });
    if (Platform.OS === 'web') {
      try {
        iframeRef.current?.contentWindow?.postMessage(payload, '*');
      } catch {
        /* noop */
      }
    } else {
      webViewRef.current?.injectJavaScript(
        `(function(){try{if(window.__SONG_BRIDGE__){window.__SONG_BRIDGE__.apply(${payload});}}catch(_){};true;})();`,
      );
    }
  }, [ready, view.loaded]);

  // Web (iframe): listen for window messages from the document. Solo los de
  // NUESTRO iframe: la pantalla completa (otro iframe) se queda montada encima
  // y sus mensajes también llegan a esta ventana.
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const listener = (ev: MessageEvent) => {
      if (ev.source !== iframeRef.current?.contentWindow) return;
      if (typeof ev.data === 'string') handleRawMessage(ev.data);
    };
    window.addEventListener('message', listener);
    return () => window.removeEventListener('message', listener);
  }, []);
  // En iPad / web amplio la card del WebView está dentro de un wrapper
  // centrado con margen alrededor. Para que no se vea cortada por abajo
  // (en iOS sólo aplicamos esquinas top-only), añadimos las esquinas
  // inferiores también.
  const wideRadiusStyle = layout.isWide
    ? {
        borderBottomLeftRadius: 16,
        borderBottomRightRadius: 16,
        marginBottom: 8,
      }
    : null;

  // Push style updates into the WebView/iframe without rebuilding the HTML.
  useEffect(() => {
    if (!styleState) return;
    const payload = JSON.stringify(styleState);

    if (Platform.OS === 'web') {
      const iframe = iframeRef.current;
      if (!iframe) return;
      const send = () => {
        try {
          iframe.contentWindow?.postMessage(payload, '*');
        } catch {
          /* noop */
        }
      };
      if (readyRef.current) send();
      else iframe.addEventListener('load', send, { once: true });
      return;
    }

    if (!webViewRef.current) return;
    // injectJavaScript runs immediately even if the page is not fully ready;
    // we still guard against the bridge not being installed yet.
    const js = `(function(){try{var s=${payload};if(window.__SONG_BRIDGE__){window.__SONG_BRIDGE__.apply(s);}}catch(_){};true;})();`;
    webViewRef.current.injectJavaScript(js);
  }, [styleState]);

  // Desplazar la hoja a lo que interesa (solo si alguien lo pide).
  useEffect(() => {
    if (!readyRef.current) return;
    runScroll(scrollTo, webViewRef.current, iframeRef.current);
  }, [scrollTo]);

  // When the HTML reloads (structural change), the bridge is fresh — re-mark
  // not-ready so the next style update re-flushes on load.
  useEffect(() => {
    readyRef.current = false;
  }, [view.loaded]);

  // iOS: el alto del header puede llegar después de cargar (iPad, giro). La
  // hoja lo necesita para decidir si la canción cabe entera en pantalla.
  const useInset = fullBleed && Platform.OS === 'ios' && topInset > 0;
  useEffect(() => {
    if (!useInset || !readyRef.current) return;
    webViewRef.current?.injectJavaScript(
      `window.__SONG_VIEW_INSET__=${topInset};if(window.__SONG_LAYOUT__)window.__SONG_LAYOUT__.refit();true;`,
    );
  }, [useInset, topInset]);

  const reviveSheet = () => {
    // Lo esperado tras horas en segundo plano (y la recuperación funciona):
    // miga, no aviso.
    logger.info('[hoja] el sistema cerró el WebView de la letra: se recarga');
    readyRef.current = false;
    setReady(false);
    setView((v) => ({ ...v, loaded: v.shown, swaps: 0 }));
    setWebKey((k) => k + 1);
  };

  if (isLoading) {
    return (
      <View
        style={[
          styles.cardContainer,
          isDark && styles.cardContainerDark,
          styles.loadingContainer,
          wideRadiusStyle,
        ]}
      >
        <Spinner size="lg" color={Palette.dark.accent} />
      </View>
    );
  }

  if (Platform.OS === 'web') {
    return (
      <View
        style={[
          styles.cardContainer,
          isDark && styles.cardContainerDark,
          wideRadiusStyle,
        ]}
      >
        <iframe
          ref={iframeRef}
          srcDoc={view.loaded}
          onLoad={() => {
            readyRef.current = true;
            setReady(true);
            // Las teclas pulsadas con el foco en la letra no suben a la
            // ventana: se reenvían para que ⌘K y los atajos sigan funcionando.
            iframeRef.current?.contentDocument?.addEventListener(
              'keydown',
              makeKeydownForwarder(window),
            );
            runScroll(scrollTo, null, iframeRef.current);
            const s = pendingStyleRef.current;
            if (s) {
              try {
                iframeRef.current?.contentWindow?.postMessage(
                  JSON.stringify(s),
                  '*',
                );
              } catch {
                /* noop */
              }
            }
          }}
          style={{
            width: '100%',
            height: '100%',
            border: 'none',
            display: 'block',
            backgroundColor: sheetBg,
          }}
          title="Letra de la canción"
        />
      </View>
    );
  }

  return (
    <View
      style={
        fullBleed
          ? [
              styles.fullBleedContainer,
              // Mismo color que el bodyBg del HTML (useSongProcessor) → un único
              // fondo continuo bajo el header transparente.
              { backgroundColor: sheetBg },
            ]
          : [
              styles.cardContainer,
              isDark && styles.cardContainerDark,
              wideRadiusStyle,
            ]
      }
    >
      <WebView
        key={webKey}
        ref={webViewRef}
        // El HTML se carga inline (`source={{html}}`) → resuelve como
        // about:blank; no hay navegación legítima dentro de la canción
        // (sin <a>/window.location). `/songs/data` es escribible
        // públicamente, así que el contenido es no confiable: no ampliar
        // este whitelist ni quitar el guard de abajo sin repasar
        // docs/SEGURIDAD.md §3.1.
        originWhitelist={['about:blank']}
        onShouldStartLoadWithRequest={(req) => req.url === 'about:blank'}
        source={{ html: view.loaded }}
        // La escala de letra del sistema la pone la hoja en su CSS (igual en iOS
        // y Android); sin esto Android la aplicaba OTRA vez por su cuenta.
        textZoom={100}
        style={[styles.webView, fullBleed && { backgroundColor: sheetBg }]}
        showsVerticalScrollIndicator={false}
        // La hoja (utils/songSheetLayout.ts) resta el inset al decidir si la
        // canción cabe entera en pantalla; y, con pedal, le pasa sus teclas.
        injectedJavaScriptBeforeContentLoaded={
          (useInset ? `window.__SONG_VIEW_INSET__=${topInset};` : '') +
          (pedalKeys ? PEDAL_KEY_FORWARD_SCRIPT : 'true;')
        }
        {...(useInset
          ? {
              automaticallyAdjustContentInsets: false,
              contentInsetAdjustmentBehavior: 'never' as const,
              contentInset: { top: topInset, left: 0, right: 0, bottom: 0 },
              scrollIndicatorInsets: { top: topInset },
            }
          : {})}
        onMessage={(event) => handleRawMessage(event.nativeEvent.data)}
        onContentProcessDidTerminate={reviveSheet}
        onRenderProcessGone={reviveSheet}
        onLoadEnd={() => {
          readyRef.current = true;
          setReady(true);
          // Hoja nueva (otra canción): el foco del teclado, al pedal.
          if (pedalKeys) scheduleRegrab(150);
          runScroll(scrollTo, webViewRef.current, null);
          const s = pendingStyleRef.current;
          if (s && webViewRef.current) {
            const js = `(function(){try{var s=${JSON.stringify(s)};if(window.__SONG_BRIDGE__){window.__SONG_BRIDGE__.apply(s);}}catch(_){};true;})();`;
            webViewRef.current.injectJavaScript(js);
          }
        }}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  fullBleedContainer: {
    flex: 1,
    overflow: 'hidden',
  },
  cardContainer: {
    flex: 1,
    marginHorizontal: 12,
    marginTop: 8,
    overflow: 'hidden',
    backgroundColor: '#fff',
    ...Platform.select({
      ios: {
        borderTopLeftRadius: 16,
        borderTopRightRadius: 16,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.06,
        shadowRadius: 4,
      },
      web: {
        borderRadius: radii.lg,
        marginBottom: 8,
        boxShadow: '0 1px 4px rgba(0,0,0,0.06)',
      },
      default: {
        borderRadius: radii.lg,
        marginBottom: 8,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.06,
        shadowRadius: 4,
        elevation: 2,
      },
    }),
  },
  cardContainerDark: {
    backgroundColor: Palette.dark.background,
    ...Platform.select({
      web: {
        boxShadow: '0 1px 4px rgba(0,0,0,0.2)',
      },
      default: {
        shadowOpacity: 0.15,
      },
    }),
  },
  loadingContainer: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  webView: {
    flex: 1,
    backgroundColor: 'transparent',
  },
});

export default SongDisplay;
