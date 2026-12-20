/**
 * El movimiento tonto de los aciertitos, en Reanimated (hilo de UI): lo que
 * hace un emoji cuando se le toca (`useTrick`), el temblor de la pantalla
 * entera al apuntar uno (`useShake`) y el balanceo que no se acaba nunca
 * (`useIdle`).
 *
 * Con «reducir movimiento» no hay giros, saltos ni temblores: queda un
 * latido suave de tamaño. Menos y más suave, no cero (como
 * `components/ui/CelebrationBurst.tsx`).
 */
import { useEffect } from 'react';
import {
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
import type { Trick } from '@/services/aciertitos/party';
import {
  FLIP_MS,
  GROW_DAMPING,
  GROW_HOLD_MS,
  GROW_SPRING_MS,
  HOP_UP_MS,
  JELLY_DAMPING,
  JELLY_IN_MS,
  JELLY_SPRING_MS,
  LAND_DAMPING,
  LAND_SPRING_MS,
  PULSE_MS,
  SETTLE_DAMPING,
  SETTLE_SPRING_MS,
  SHAKE_EDGE_MS,
  SHAKE_END_MS,
  SHAKE_STEP_MS,
  SPIN_MS,
  SQUASH_MS,
  STRETCH_MS,
  WOBBLE_EDGE_MS,
  WOBBLE_STEP_MS,
} from '@/components/aciertitos/timing';

const OUT = Easing.out(Easing.cubic);
const SINE = Easing.inOut(Easing.sin);

/** Gracias que se hacen al tocar: `style` va en un `Animated.View`, `play` las dispara. */
export function useTrick() {
  const reduced = useReducedMotion();
  const rot = useSharedValue(0);
  const flip = useSharedValue(0);
  const lift = useSharedValue(0);
  const sx = useSharedValue(1);
  const sy = useSharedValue(1);

  const style = useAnimatedStyle(() => ({
    transform: [
      { perspective: 500 },
      { translateY: lift.get() },
      { rotate: `${rot.get()}deg` },
      { rotateY: `${flip.get()}deg` },
      { scaleX: sx.get() },
      { scaleY: sy.get() },
    ],
  }));

  const play = (trick: Trick) => {
    if (reduced) {
      // Solo un latido: crece un poco y vuelve.
      sx.set(
        withSequence(withTiming(1.12, { duration: PULSE_MS }), withTiming(1)),
      );
      sy.set(
        withSequence(withTiming(1.12, { duration: PULSE_MS }), withTiming(1)),
      );
      return;
    }
    switch (trick) {
      case 'spin':
        rot.set(0);
        rot.set(withTiming(360, { duration: SPIN_MS, easing: OUT }));
        break;
      case 'flip':
        flip.set(0);
        flip.set(withTiming(360, { duration: FLIP_MS, easing: OUT }));
        break;
      case 'jump':
        lift.set(
          withSequence(
            withTiming(-46, { duration: HOP_UP_MS, easing: OUT }),
            withSpring(0, {
              duration: LAND_SPRING_MS,
              dampingRatio: LAND_DAMPING,
            }),
          ),
        );
        sy.set(
          withSequence(
            withTiming(0.8, { duration: SQUASH_MS }),
            withTiming(1.2, { duration: STRETCH_MS }),
            withSpring(1, {
              duration: LAND_SPRING_MS,
              dampingRatio: LAND_DAMPING,
            }),
          ),
        );
        break;
      case 'squish':
        sx.set(
          withSequence(
            withTiming(1.5, { duration: JELLY_IN_MS }),
            withSpring(1, {
              duration: JELLY_SPRING_MS,
              dampingRatio: JELLY_DAMPING,
            }),
          ),
        );
        sy.set(
          withSequence(
            withTiming(0.55, { duration: JELLY_IN_MS }),
            withSpring(1, {
              duration: JELLY_SPRING_MS,
              dampingRatio: JELLY_DAMPING,
            }),
          ),
        );
        break;
      case 'wobble':
        rot.set(
          withSequence(
            withTiming(-18, { duration: WOBBLE_EDGE_MS }),
            withRepeat(withTiming(18, { duration: WOBBLE_STEP_MS }), 6, true),
            withTiming(0, { duration: WOBBLE_EDGE_MS }),
          ),
        );
        break;
      case 'grow':
        sx.set(
          withSequence(
            withSpring(1.8, {
              duration: GROW_SPRING_MS,
              dampingRatio: GROW_DAMPING,
            }),
            withDelay(
              GROW_HOLD_MS,
              withSpring(1, {
                duration: SETTLE_SPRING_MS,
                dampingRatio: SETTLE_DAMPING,
              }),
            ),
          ),
        );
        sy.set(
          withSequence(
            withSpring(1.8, {
              duration: GROW_SPRING_MS,
              dampingRatio: GROW_DAMPING,
            }),
            withDelay(
              GROW_HOLD_MS,
              withSpring(1, {
                duration: SETTLE_SPRING_MS,
                dampingRatio: SETTLE_DAMPING,
              }),
            ),
          ),
        );
        break;
    }
  };

  return { style, play };
}

/** El temblor de toda la pantalla: `style` en el contenedor, `play` al celebrar. */
export function useShake() {
  const reduced = useReducedMotion();
  const dx = useSharedValue(0);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: dx.get() }],
  }));
  const play = () => {
    if (reduced) return;
    dx.set(
      withSequence(
        withTiming(-9, { duration: SHAKE_EDGE_MS }),
        withRepeat(withTiming(9, { duration: SHAKE_STEP_MS }), 7, true),
        withTiming(0, { duration: SHAKE_END_MS }),
      ),
    );
  };
  return { style, play };
}

/**
 * Un balanceo de ida y vuelta sin fin: sube y baja `bob` pt e inclina
 * `tilt` grados, en `period` ms. `delay` desfasa unos de otros.
 */
export function useIdle(o: {
  bob: number;
  tilt: number;
  period: number;
  delay?: number;
}) {
  const reduced = useReducedMotion();
  const p = useSharedValue(0);
  const { bob, tilt, period, delay = 0 } = o;

  useEffect(() => {
    if (reduced) {
      p.set(0.5);
      return;
    }
    p.set(
      withDelay(
        delay,
        withRepeat(withTiming(1, { duration: period, easing: SINE }), -1, true),
      ),
    );
  }, [p, reduced, period, delay]);

  return useAnimatedStyle(() => ({
    transform: [
      { translateY: interpolate(p.get(), [0, 1], [bob, -bob]) },
      { rotate: `${interpolate(p.get(), [0, 1], [-tilt, tilt])}deg` },
    ],
  }));
}
