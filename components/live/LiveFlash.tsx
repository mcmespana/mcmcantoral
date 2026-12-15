/**
 * Destello de un aviso (`04-directo.md` §6): el BORDE de la pantalla late dos
 * veces y el móvil vibra. Nunca tapa la letra (solo el marco, sin toques).
 * Con «reducir movimiento», el borde se queda fijo un momento.
 *
 * Lo monta cada pantalla del Atril encima de todo (`StyleSheet.absoluteFill`).
 */
import React, { useEffect, useRef } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useTheme } from '@/hooks/useTheme';
import { durations, motionEasings } from '@/constants/animations';
import { useLive } from '@/contexts/LiveContext';
import { avisoEsParaMi } from '@/services/live/protocol';
import { h } from '@/utils/haptics';

/** Cada latido: subir rápido (ease-out) y bajar a medias (in-out). */
const PULSE_MS = durations.base;
const HOLD_MS = durations.hero * 2;
const rise = { duration: durations.quick, easing: motionEasings.out };
const pulse = { duration: PULSE_MS, easing: motionEasings.inOut };
// Irse: el tope de la interfaz (300 ms), sin acelerar al final.
const fade = { duration: durations.slow, easing: motionEasings.out };
/** Un destello que llega tarde (reconexión) ya no late. */
const FRESH_MS = 10_000;

export default function LiveFlash() {
  const t = useTheme();
  const live = useLive();
  const reduced = useReducedMotion();
  const opacity = useSharedValue(0);
  const seenRef = useRef<string | null>(null);

  const last = live.view.avisos[live.view.avisos.length - 1];
  const flash =
    live.role === 'follower' &&
    last &&
    last.kind === 'destello' &&
    avisoEsParaMi(last, live.prefs.inst)
      ? last
      : null;

  useEffect(() => {
    if (!flash || seenRef.current === flash.id) return;
    seenRef.current = flash.id;
    if (Date.now() - flash.at > FRESH_MS) return;
    h.error();
    opacity.set(
      reduced
        ? withSequence(
            withTiming(1, rise),
            withDelay(HOLD_MS, withTiming(0, fade)),
          )
        : withSequence(
            withTiming(1, rise),
            withTiming(0.2, pulse),
            withTiming(1, pulse),
            withDelay(HOLD_MS / 2, withTiming(0, fade)),
          ),
    );
  }, [flash, reduced, opacity]);

  const style = useAnimatedStyle(() => ({ opacity: opacity.get() }));

  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.frame, { borderColor: t.live }, style]}
    />
  );
}

const styles = StyleSheet.create({
  frame: {
    ...StyleSheet.absoluteFill,
    borderWidth: 8,
  },
});
