/**
 * La fiesta de los aciertitos: una capa que cubre la pantalla, no se toca y
 * se queda en nada sola. Cada «disparo» (`PartyShot`) es una fiesta entera:
 *
 * - `mini` (un toque a una carita): una lluvia corta de emojis.
 * - `mega` (apuntar un aciertito): lluvia grande, estallido en estrella desde
 *   el centro, un emoji gigante que aparece dando botes y un arcoíris que
 *   cruza la pantalla.
 *
 * Varios disparos a la vez se superponen (el padre limita cuántos). Con
 * «reducir movimiento» queda solo el emoji del centro apareciendo y yéndose.
 */
import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import {
  FIESTA,
  PARTY_COUNTS,
  makeRadial,
  makeRain,
  pick,
  type PartySize,
  type RadialPiece,
  type RainPiece,
} from '@/services/aciertitos/party';
import {
  RADIAL_MS,
  RAINBOW_DELAY_MS,
  RAINBOW_MS,
  STAMP_HOLD_MS,
  STAMP_IN_MS,
  STAMP_OUT_MS,
  STAMP_POP_DAMPING,
  STAMP_POP_MS,
  STAMP_REDUCED_HOLD_MS,
  STAMP_WIGGLE_EDGE_MS,
  STAMP_WIGGLE_STEP_MS,
} from '@/components/aciertitos/timing';

/** Lo grande que es el arcoíris que cruza la pantalla. */
const RAINBOW = 200;

export interface PartyShot {
  id: number;
  size: PartySize;
}

export default function PartyLayer({
  shots,
  onDone,
}: {
  shots: PartyShot[];
  onDone: (id: number) => void;
}) {
  if (!shots.length) return null;
  return (
    <View
      pointerEvents="none"
      style={styles.layer}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {shots.map((s) => (
        <PartyShow key={s.id} shot={s} onDone={onDone} />
      ))}
    </View>
  );
}

function PartyShow({
  shot,
  onDone,
}: {
  shot: PartyShot;
  onDone: (id: number) => void;
}) {
  const reduced = useReducedMotion();
  const { width, height } = useWindowDimensions();
  const mega = shot.size === 'mega';
  const counts = PARTY_COUNTS[shot.size];
  // Se sortea una vez, al montar: la fiesta no cambia de piezas al repintarse.
  const [pieces] = useState(() => ({
    rain: makeRain(counts.rain, Math.random, counts.ms),
    radial: makeRadial(counts.radial, Math.random),
    stamp: pick(FIESTA, Math.random),
  }));

  useEffect(() => {
    const id = setTimeout(() => onDone(shot.id), counts.ms);
    return () => clearTimeout(id);
  }, [shot.id, counts.ms, onDone]);

  if (reduced) {
    return <Stamp emoji={pieces.stamp} size={mega ? 120 : 72} reduced />;
  }

  const reach = Math.min(width, height);
  return (
    <>
      {mega ? <Rainbow width={width} /> : null}
      {pieces.rain.map((p, i) => (
        <Rain key={i} piece={p} width={width} height={height} />
      ))}
      {pieces.radial.map((p, i) => (
        <Radial key={i} piece={p} reach={reach} />
      ))}
      <Stamp emoji={pieces.stamp} size={mega ? 120 : 72} />
    </>
  );
}

/** Un emoji que cae de arriba a abajo bamboleándose y dando vueltas. */
function Rain({
  piece,
  width,
  height,
}: {
  piece: RainPiece;
  width: number;
  height: number;
}) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.set(
      withDelay(
        piece.delay,
        withTiming(1, {
          duration: piece.duration,
          easing: Easing.in(Easing.quad),
        }),
      ),
    );
  }, [p, piece.delay, piece.duration]);

  const style = useAnimatedStyle(() => {
    const v = p.get();
    return {
      opacity: interpolate(v, [0, 0.04, 0.9, 1], [0, 1, 1, 0]),
      transform: [
        {
          translateY: interpolate(
            v,
            [0, 1],
            [-piece.size * 2, height + piece.size],
          ),
        },
        {
          translateX: interpolate(
            v,
            [0, 0.25, 0.5, 0.75, 1],
            [0, piece.sway, 0, -piece.sway, 0],
          ),
        },
        { rotate: `${v * piece.turns * 360}deg` },
      ],
    };
  });

  return (
    <Animated.View
      style={[styles.piece, { left: piece.x * width - piece.size / 2 }, style]}
    >
      <Text style={{ fontSize: piece.size, lineHeight: piece.size * 1.25 }}>
        {piece.emoji}
      </Text>
    </Animated.View>
  );
}

/** Un emoji que sale disparado del centro en línea recta y se desvanece. */
function Radial({ piece, reach }: { piece: RadialPiece; reach: number }) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.set(
      withTiming(1, { duration: RADIAL_MS, easing: Easing.out(Easing.cubic) }),
    );
  }, [p]);

  const dx = Math.cos(piece.angle) * piece.reach * reach * 2;
  const dy = Math.sin(piece.angle) * piece.reach * reach * 2;
  const style = useAnimatedStyle(() => {
    const v = p.get();
    return {
      opacity: interpolate(v, [0, 0.08, 0.7, 1], [0, 1, 1, 0]),
      transform: [
        { translateX: interpolate(v, [0, 1], [0, dx]) },
        { translateY: interpolate(v, [0, 1], [0, dy]) },
        { scale: interpolate(v, [0, 0.25, 1], [0.2, 1.4, 1]) },
        { rotate: `${v * piece.turns * 360}deg` },
      ],
    };
  });

  return (
    <Animated.View style={[styles.center, style]}>
      <Text style={{ fontSize: piece.size, lineHeight: piece.size * 1.25 }}>
        {piece.emoji}
      </Text>
    </Animated.View>
  );
}

/** El emoji del centro: aparece con un bote, se bambolea y se va encogiendo. */
function Stamp({
  emoji,
  size,
  reduced = false,
}: {
  emoji: string;
  size: number;
  reduced?: boolean;
}) {
  const s = useSharedValue(0);
  const wiggle = useSharedValue(0);
  useEffect(() => {
    if (reduced) {
      s.set(
        withSequence(
          withTiming(1, { duration: STAMP_IN_MS }),
          withDelay(
            STAMP_REDUCED_HOLD_MS,
            withTiming(0, { duration: STAMP_OUT_MS }),
          ),
        ),
      );
      return;
    }
    s.set(
      withSequence(
        withSpring(1, {
          duration: STAMP_POP_MS,
          dampingRatio: STAMP_POP_DAMPING,
        }),
        withDelay(
          STAMP_HOLD_MS,
          withTiming(0, {
            duration: STAMP_OUT_MS,
            easing: Easing.in(Easing.cubic),
          }),
        ),
      ),
    );
    wiggle.set(
      withSequence(
        withTiming(-14, { duration: STAMP_WIGGLE_EDGE_MS }),
        withRepeat(withTiming(14, { duration: STAMP_WIGGLE_STEP_MS }), 7, true),
        withTiming(0, { duration: STAMP_WIGGLE_EDGE_MS }),
      ),
    );
  }, [s, wiggle, reduced]);

  const style = useAnimatedStyle(() => ({
    opacity: interpolate(s.get(), [0, 0.3, 1], [0, 1, 1], 'clamp'),
    transform: reduced
      ? []
      : [{ scale: 0.4 + 0.6 * s.get() }, { rotate: `${wiggle.get()}deg` }],
  }));

  return (
    <Animated.View style={[styles.center, style]}>
      <Text style={{ fontSize: size, lineHeight: size * 1.25 }}>{emoji}</Text>
    </Animated.View>
  );
}

/** Un arcoíris gigante que cruza la pantalla de lado a lado. */
function Rainbow({ width }: { width: number }) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.set(
      withDelay(
        RAINBOW_DELAY_MS,
        withTiming(1, {
          duration: RAINBOW_MS,
          easing: Easing.inOut(Easing.quad),
        }),
      ),
    );
  }, [p]);
  const style = useAnimatedStyle(() => ({
    opacity: interpolate(p.get(), [0, 0.1, 0.9, 1], [0, 1, 1, 0]),
    transform: [
      { translateX: interpolate(p.get(), [0, 1], [-width * 0.6, width * 0.6]) },
      { rotate: `${interpolate(p.get(), [0, 1], [-25, 25])}deg` },
    ],
  }));
  return (
    <Animated.View style={[styles.center, style]}>
      <Text style={{ fontSize: RAINBOW, lineHeight: RAINBOW * 1.2 }}>🌈</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFill, overflow: 'hidden', zIndex: 300 },
  piece: { position: 'absolute', top: 0 },
  center: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
