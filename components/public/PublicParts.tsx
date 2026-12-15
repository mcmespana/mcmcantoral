/**
 * Piezas de la letra para el público (`screens/PublicLyricsScreen.tsx`):
 * la cabecera con el punto de «en directo», la letra con la estrofa que se
 * canta resaltada, las tarjetas de «Antes sonó» / «Después va» y los estados
 * de espera. Sin navegación a ningún sitio: lo único que se toca es ir una
 * canción arriba o abajo y el ❄.
 *
 * Colores y tamaños: `constants/publicScreen.ts` (siempre en oscuro).
 */
import React, { useEffect, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Animated, {
  cancelAnimation,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { PressableFeedback } from 'heroui-native';
import { MaterialIcons } from '@/components/ui/icons';
import {
  PublicFx,
  PublicPalette as C,
  PublicType,
} from '@/constants/publicScreen';
import { TouchTarget } from '@/constants/theme';
import { radii, shadows } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import type { LyricBlock } from '@/utils/publicLyrics';
import type { PublicStatus } from '@/services/live/publicView';

export type PublicScale = (typeof PublicType)['phone' | 'wide'];

const BREATH_MS = PublicFx.liveBreathMs;
/** Lado del punto de «en directo». */
const DOT = 8;

/** El punto rojo de «en directo», respirando despacio. */
export function BreathingDot({ color = C.live }: { color?: string }) {
  const o = useSharedValue(1);
  useEffect(() => {
    o.value = withRepeat(withTiming(0.3, { duration: BREATH_MS }), -1, true);
    return () => cancelAnimation(o);
  }, [o]);
  const style = useAnimatedStyle(() => ({ opacity: o.value }));
  return (
    <View style={styles.dotHalo}>
      <Animated.View style={[styles.dot, { backgroundColor: color }, style]} />
    </View>
  );
}

export function PublicHeader({
  T,
  live,
  setName,
  fxOn,
  onToggleFx,
}: {
  T: PublicScale;
  live: boolean;
  setName: string | null;
  fxOn: boolean;
  onToggleFx: () => void;
}) {
  return (
    <View style={styles.header}>
      <View style={styles.headerText}>
        <View style={styles.liveRow}>
          {live ? <BreathingDot /> : null}
          <Text style={[T.label, styles.liveLabel]}>
            {live ? 'En directo' : 'Directo'}
          </Text>
        </View>
        {setName ? (
          <Text style={[T.meta, styles.setName]} numberOfLines={1}>
            {setName}
          </Text>
        ) : null}
      </View>
      <PressableFeedback
        onPress={onToggleFx}
        accessibilityRole="switch"
        accessibilityState={{ checked: fxOn }}
        accessibilityLabel="Nieve y luces de Navidad"
        style={[styles.fxBtn, fxOn && styles.fxBtnOn]}
      >
        <MaterialIcons
          name="ac-unit"
          size={20}
          color={fxOn ? C.text : C.textMuted}
        />
      </PressableFeedback>
    </View>
  );
}

/** «Ahora suena» / «Después va» / «Antes sonó», el título y quién la canta. */
export function SongHeading({
  T,
  kicker,
  title,
  author,
  position,
  live,
}: {
  T: PublicScale;
  kicker: string;
  title: string;
  author?: string;
  position?: { index: number; total: number } | null;
  live: boolean;
}) {
  return (
    <View style={styles.heading}>
      <View style={styles.kickerRow}>
        <Text style={[T.label, live ? styles.kickerLive : styles.kicker]}>
          {kicker}
        </Text>
        {position ? (
          <Text style={[T.label, styles.position]}>
            {position.index + 1} de {position.total}
          </Text>
        ) : null}
      </View>
      <Text style={[T.hero, styles.title]} accessibilityRole="header">
        {title}
      </Text>
      {author ? <Text style={[T.meta, styles.author]}>{author}</Text> : null}
    </View>
  );
}

/** Transición suave del resalte (solo web: en nativo cambia sin más). */
const HIGHLIGHT_TRANSITION = Platform.select({
  web: {
    transitionProperty: 'background-color, opacity',
    transitionDuration: '450ms',
  } as object,
  default: {},
});

export function LyricsBlocks({
  T,
  blocks,
  active,
  onBlockLayout,
}: {
  T: PublicScale;
  blocks: readonly LyricBlock[];
  /** Bloque que se está cantando (−1: ninguno marcado). */
  active: number;
  onBlockLayout?: (i: number, y: number) => void;
}) {
  if (!blocks.length) {
    return (
      <Text style={[T.meta, styles.noLyrics]}>
        Esta canción no tiene la letra en el cantoral. ¡Escucha y disfruta!
      </Text>
    );
  }
  const anyActive = active >= 0;
  return (
    <View style={styles.blocks}>
      {blocks.map((b, i) => {
        const on = i === active;
        const dim = anyActive && !on;
        const chorus = b.kind === 'chorus';
        return (
          <View
            key={`${b.index}-${i}`}
            onLayout={(e) => onBlockLayout?.(i, e.nativeEvent.layout.y)}
            style={[
              styles.block,
              HIGHLIGHT_TRANSITION,
              on && styles.blockOn,
              dim && styles.blockDim,
            ]}
            accessibilityLabel={
              on ? `Ahora: ${b.label ?? 'esta parte'}` : undefined
            }
          >
            {b.label ? (
              <Text style={[T.label, on ? styles.labelOn : styles.label]}>
                {b.label}
              </Text>
            ) : null}
            {b.lines.map((line, k) => (
              <Text
                key={k}
                style={[T.lyric, styles.line, chorus && styles.lineChorus]}
              >
                {line}
              </Text>
            ))}
          </View>
        );
      })}
    </View>
  );
}

/**
 * Tarjeta para ir una canción abajo («Después va…») o arriba («Antes
 * sonó…», «Ahora suena…» si se está mirando otra).
 */
export function PeekCard({
  T,
  dir,
  kicker,
  title,
  onPress,
  live,
}: {
  T: PublicScale;
  dir: 'up' | 'down';
  kicker: string;
  title: string;
  onPress: () => void;
  live?: boolean;
}) {
  const down = dir === 'down';
  return (
    <PressableFeedback
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${kicker}: ${title}`}
      style={[styles.peek, down ? styles.peekDown : styles.peekUp]}
    >
      <View style={styles.peekText}>
        <View style={styles.liveRow}>
          {live ? <BreathingDot /> : null}
          <Text style={[T.label, live ? styles.kickerLive : styles.peekKicker]}>
            {kicker}
          </Text>
        </View>
        <Text
          style={[down ? T.nextTitle : T.meta, styles.peekTitle]}
          numberOfLines={2}
        >
          {title}
        </Text>
      </View>
      <View style={styles.peekIcon}>
        <MaterialIcons
          name={down ? 'keyboard-arrow-down' : 'keyboard-arrow-up'}
          size={26}
          color={C.text}
        />
      </View>
    </PressableFeedback>
  );
}

/** «● Volver a lo que suena», flotando abajo mientras se mira otra. */
export function BackToLivePill({
  T,
  onPress,
  bottom,
}: {
  T: PublicScale;
  onPress: () => void;
  bottom: number;
}) {
  return (
    <View style={[styles.pillWrap, { bottom }]} pointerEvents="box-none">
      <PressableFeedback
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel="Volver a lo que suena"
        style={styles.pill}
      >
        <BreathingDot />
        <Text style={[T.meta, styles.pillText]}>Volver a lo que suena</Text>
      </PressableFeedback>
    </View>
  );
}

const STATUS_COPY: Record<
  Exclude<PublicStatus, 'live'>,
  {
    icon: React.ComponentProps<typeof MaterialIcons>['name'];
    title: string;
    body: string;
  }
> = {
  connecting: {
    icon: 'wifi-tethering',
    title: 'Conectando…',
    body: 'Un segundo: buscamos el directo.',
  },
  waiting: {
    icon: 'music-note',
    title: 'Enseguida empezamos',
    body: 'Cuando suene la primera canción, aquí tendrás su letra. No hace falta tocar nada.',
  },
  ended: {
    icon: 'favorite',
    title: '¡Gracias por cantar con nosotros!',
    body: 'El directo ha terminado.',
  },
  nokey: {
    icon: 'qr-code-2',
    title: 'Escanea el QR del concierto',
    body: 'Este enlace no lleva a ningún directo. Busca el código en el cartel.',
  },
};

/**
 * Tras este rato «conectando», se dice que algo va lento (la wifi del
 * concierto, sin datos): sin esto, el público ve «un segundo» para siempre.
 */
export const SLOW_CONNECT_MS = 12_000;

const SLOW_COPY = {
  title: 'Seguimos buscando…',
  body: 'Revisa que tienes internet. En cuanto empiece el directo, la letra sale sola.',
};

/** ¿Lleva «conectando» más de `SLOW_CONNECT_MS`? */
function useSlowConnect(connecting: boolean): boolean {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!connecting) return;
    const t = setTimeout(() => setSlow(true), SLOW_CONNECT_MS);
    return () => {
      clearTimeout(t);
      setSlow(false);
    };
  }, [connecting]);
  return connecting && slow;
}

export function PublicEmpty({
  T,
  status,
  firstTitle,
}: {
  T: PublicScale;
  status: Exclude<PublicStatus, 'live'>;
  /** La primera del repertorio, si se sabe («Empezamos con…»). */
  firstTitle?: string | null;
}) {
  const slow = useSlowConnect(status === 'connecting');
  const copy = slow
    ? { ...STATUS_COPY.connecting, ...SLOW_COPY }
    : STATUS_COPY[status];
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}>
        {status === 'connecting' ? (
          <BreathingDot color={C.accent} />
        ) : (
          <MaterialIcons name={copy.icon} size={30} color={C.accent} />
        )}
      </View>
      <Text style={[T.hero, styles.emptyTitle]}>{copy.title}</Text>
      <Text style={[T.meta, styles.emptyBody]}>{copy.body}</Text>
      {status === 'waiting' && firstTitle ? (
        <View style={styles.firstSong}>
          <Text style={[T.label, styles.peekKicker]}>Empezamos con</Text>
          <Text style={[T.nextTitle, styles.peekTitle]}>{firstTitle}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  dotHalo: {
    width: DOT * 2,
    height: DOT * 2,
    borderRadius: radii.pillFull,
    backgroundColor: C.liveSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: { width: DOT, height: DOT, borderRadius: radii.pillFull },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.lg,
  },
  headerText: { flex: 1, gap: spacing.xs },
  liveRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  liveLabel: { color: C.text, letterSpacing: 0.4 },
  setName: { color: C.textSecondary },
  fxBtn: {
    width: TouchTarget.min,
    height: TouchTarget.min,
    borderRadius: radii.pillFull,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.cardBorder,
  },
  fxBtnOn: { backgroundColor: C.card },
  heading: { gap: spacing.xs, marginBottom: spacing.lg },
  kickerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  kicker: { color: C.textSecondary, letterSpacing: 0.4 },
  kickerLive: { color: C.accent, letterSpacing: 0.4 },
  position: { color: C.textMuted },
  title: { color: C.text },
  author: { color: C.textMuted },
  noLyrics: { color: C.textSecondary, paddingVertical: spacing.lg },
  blocks: { gap: spacing.sm },
  block: {
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    marginHorizontal: -spacing.md,
    borderRadius: radii.lg,
  },
  blockOn: { backgroundColor: C.accentSoft },
  blockDim: { opacity: 0.45 },
  label: { color: C.textMuted, marginBottom: spacing.xs },
  labelOn: { color: C.accent, marginBottom: spacing.xs },
  line: { color: C.text },
  lineChorus: { fontWeight: '700' },
  peek: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.xl,
    backgroundColor: C.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.cardBorder,
    minHeight: TouchTarget.live,
  },
  peekDown: { marginTop: spacing.xl },
  peekUp: { marginBottom: spacing.lg },
  peekText: { flex: 1, gap: spacing.xs },
  peekKicker: { color: C.textSecondary, letterSpacing: 0.4 },
  peekTitle: { color: C.text },
  peekIcon: {
    width: TouchTarget.min,
    height: TouchTarget.min,
    borderRadius: radii.pillFull,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: C.accentSoft,
  },
  pillWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 10,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    minHeight: TouchTarget.live,
    borderRadius: radii.pillFull,
    backgroundColor: C.pill,
    ...shadows.overlay,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: C.cardBorder,
  },
  pillText: { color: C.text, fontWeight: '600' },
  empty: {
    alignItems: 'center',
    paddingTop: spacing.xl * 2,
    paddingHorizontal: spacing.md,
    gap: spacing.md,
  },
  emptyIcon: {
    width: TouchTarget.live + spacing.md,
    height: TouchTarget.live + spacing.md,
    borderRadius: radii.pillFull,
    backgroundColor: C.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  emptyTitle: { color: C.text, textAlign: 'center' },
  emptyBody: { color: C.textSecondary, textAlign: 'center', maxWidth: 420 },
  firstSong: {
    marginTop: spacing.lg,
    alignItems: 'center',
    gap: spacing.xs,
    padding: spacing.md,
    borderRadius: radii.xl,
    backgroundColor: C.card,
  },
});
