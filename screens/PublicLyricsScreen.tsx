/**
 * La letra para el público (`/letra?c=<clave>`, o `/letra` a secas para el
 * directo del evento): la gente de la calle escanea el QR del concierto y
 * ve en su móvil la letra de lo que suena, sin tocar nada. Cuando quien
 * dirige pasa de canción, aquí cambia sola; cuando marca «Ahora: Estribillo»,
 * se resalta y se lleva a la vista.
 *
 * Navegación mínima a propósito: **una canción arriba y una abajo**
 * («Antes sonó…» / «Después va…») y volver a lo que suena. Ni barras, ni
 * menús, ni enlaces al resto de la app. Lo único más es el ❄ (nieve y luces).
 *
 * Los datos: `usePublicLive` (solo lectura, lógica en
 * `services/live/publicView.ts`). La letra: `utils/publicLyrics.ts`. Esta es
 * la vista del MÓVIL; la de diapositivas 16:9 comerá de lo mismo
 * (`lyricSlides`).
 */
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type ScrollViewInstance,
  type NativeSyntheticEvent,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import ChristmasFx from '@/components/public/ChristmasFx';
import {
  BackToLivePill,
  LyricsBlocks,
  PeekCard,
  PublicEmpty,
  PublicHeader,
  SongHeading,
} from '@/components/public/PublicParts';
import {
  PUBLIC_COLUMN_MAX,
  PUBLIC_WIDE_MIN,
  PublicFx,
  PublicPalette as C,
  PublicType,
} from '@/constants/publicScreen';
import { TouchTarget } from '@/constants/theme';
import { durations, motionEasings } from '@/constants/animations';
import spacing from '@/constants/spacing';
import { usePublicChristmasFx, usePublicLive } from '@/hooks/usePublicLive';
import { useKeepAwakeWhileFocused } from '@/hooks/useKeepAwakeWhileFocused';
import { activeBlock, lyricBlocks } from '@/utils/publicLyrics';
import { setDetailDocumentTitle } from '@/utils/documentTitle';
import type { PublicSong } from '@/services/live/publicView';

/** −1 = la de antes, 0 = la que suena, 1 = la de después. */
type Focus = -1 | 0 | 1;

/** Cuánto aire se deja por encima de la estrofa al llevarla a la vista. */
const SCROLL_MARGIN = spacing.xl * 3;
/** Un desplazamiento hecho por la pantalla no cuenta como «la persona toca». */
const PROGRAMMATIC_MS = 700;
/** Entrada de una canción (algo más lenta que la UI: es el momento). */
const SONG_IN_MS = durations.hero;

export default function PublicLyricsScreen({
  liveKey = null,
}: {
  liveKey?: string | null;
}) {
  const view = usePublicLive(liveKey);
  const [fxOn, toggleFx] = usePublicChristmasFx();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const T = width >= PUBLIC_WIDE_MIN ? PublicType.wide : PublicType.phone;
  useKeepAwakeWhileFocused('letra');

  // Lo que se mira va atado a la canción que suena: si cambia, se vuelve
  // solo a ella (quien miraba «Después va» ya la tiene sonando).
  const nowId = view.now?.id ?? null;
  const [look, setLook] = useState<{ for: string | null; focus: Focus }>({
    for: null,
    focus: 0,
  });
  let focus: Focus = look.for === nowId ? look.focus : 0;
  if (focus === 1 && !view.next) focus = 0;
  if (focus === -1 && !view.prev) focus = 0;
  const go = useCallback(
    (f: Focus) => setLook({ for: nowId, focus: f }),
    [nowId],
  );

  const shown: PublicSong | null =
    focus === 1 ? view.next : focus === -1 ? view.prev : view.now;
  const blocks = useMemo(() => lyricBlocks(shown?.content), [shown?.content]);
  const active = focus === 0 ? activeBlock(blocks, view.section) : -1;

  // Título de la pestaña: la canción que suena.
  useEffect(() => {
    const title = view.now?.title
      ? `${view.now.title} · En directo`
      : 'Letra en directo';
    return setDetailDocumentTitle(title);
  }, [view.now?.title]);

  // ── Desplazamiento ──
  const scroll = useRef<ScrollViewInstance>(null);
  const blockY = useRef<Record<number, number>>({});
  const lyricsTop = useRef(0);
  const programmaticAt = useRef(0);
  const touchedAt = useRef(0);

  const scrollTo = useCallback((y: number) => {
    programmaticAt.current = Date.now();
    scroll.current?.scrollTo({ y: Math.max(0, y), animated: true });
  }, []);

  // Otra canción en pantalla: arriba del todo.
  const shownKey = `${shown?.id ?? ''}|${focus}`;
  useEffect(() => {
    blockY.current = {};
    touchedAt.current = 0;
    scrollTo(0);
  }, [shownKey, scrollTo]);

  // Quien dirige marca una estrofa: a la vista, salvo que la persona esté
  // desplazando a mano.
  const bringActive = useCallback(() => {
    if (active < 0) return;
    if (Date.now() - touchedAt.current < PublicFx.touchHoldMs) return;
    const y = blockY.current[active];
    if (y == null) return;
    scrollTo(lyricsTop.current + y - SCROLL_MARGIN);
  }, [active, scrollTo]);
  useEffect(() => {
    bringActive();
  }, [bringActive]);

  const onScroll = useCallback(
    (_e: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (Date.now() - programmaticAt.current > PROGRAMMATIC_MS) {
        touchedAt.current = Date.now();
      }
    },
    [],
  );

  const live = view.status === 'live';
  const top = insets.top + spacing.md + (fxOn ? PublicFx.garlandHeight : 0);
  const kicker =
    focus === 1 ? 'Después va' : focus === -1 ? 'Antes sonó' : 'Ahora suena';
  const entering = (focus === -1 ? FadeInDown : FadeInUp)
    .duration(SONG_IN_MS)
    .easing(motionEasings.out);

  return (
    <View style={styles.root}>
      <ScrollView
        ref={scroll}
        style={styles.scroll}
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: top,
            paddingBottom:
              insets.bottom +
              spacing.xl +
              (focus !== 0 ? TouchTarget.live * 2 : 0),
          },
        ]}
        onScroll={onScroll}
        onTouchStart={() => {
          touchedAt.current = Date.now();
        }}
        scrollEventThrottle={100}
      >
        <View style={styles.column}>
          <PublicHeader
            T={T}
            live={live}
            setName={view.setName}
            fxOn={fxOn}
            onToggleFx={toggleFx}
          />

          {!live || !shown || !view.now ? (
            <PublicEmpty
              T={T}
              status={view.status === 'live' ? 'waiting' : view.status}
              firstTitle={view.next?.title}
            />
          ) : (
            <>
              {/* Una arriba: la de antes o, si se mira la siguiente, la que suena. */}
              {focus === 0 && view.prev ? (
                <PeekCard
                  T={T}
                  dir="up"
                  kicker="Antes sonó"
                  title={view.prev.title}
                  onPress={() => go(-1)}
                />
              ) : null}
              {focus === 1 ? (
                <PeekCard
                  T={T}
                  dir="up"
                  kicker="Ahora suena"
                  title={view.now.title}
                  onPress={() => go(0)}
                  live
                />
              ) : null}

              <Animated.View key={shownKey} entering={entering}>
                <SongHeading
                  T={T}
                  kicker={kicker}
                  title={shown.title}
                  author={shown.author}
                  position={focus === 0 ? view.position : null}
                  live={focus === 0}
                />
                <View
                  onLayout={(e) => {
                    lyricsTop.current = e.nativeEvent.layout.y;
                  }}
                >
                  <LyricsBlocks
                    T={T}
                    blocks={blocks}
                    active={active}
                    onBlockLayout={(i, y) => {
                      blockY.current[i] = y;
                      if (i === active) bringActive();
                    }}
                  />
                </View>
              </Animated.View>

              {/* Una abajo: la de después o, si se mira la de antes, la que suena. */}
              {focus === 0 && view.next ? (
                <PeekCard
                  T={T}
                  dir="down"
                  kicker="Después va…"
                  title={view.next.title}
                  onPress={() => go(1)}
                />
              ) : null}
              {focus === -1 ? (
                <PeekCard
                  T={T}
                  dir="down"
                  kicker="Ahora suena"
                  title={view.now.title}
                  onPress={() => go(0)}
                  live
                />
              ) : null}
            </>
          )}
        </View>
      </ScrollView>

      {live && focus !== 0 ? (
        <BackToLivePill
          T={T}
          onPress={() => go(0)}
          bottom={insets.bottom + spacing.md}
        />
      ) : null}

      <ChristmasFx on={fxOn} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  scroll: { flex: 1 },
  content: { paddingHorizontal: spacing.lg, alignItems: 'center' },
  column: { width: '100%', maxWidth: PUBLIC_COLUMN_MAX },
});
