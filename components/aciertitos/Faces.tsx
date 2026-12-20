/**
 * Las caritas de los aciertitos: la **carita grande** de arriba (cada toque
 * le cambia la cara y le hace una gracia al azar) y la **pegatina** de cada
 * tarjeta (un emoji que se balancea sin parar y también hace gracias).
 *
 * Los toques avisan al padre (`onMini`, `onMega`) para que suelte la fiesta;
 * aquí solo se mueve el emoji.
 */
import React, { useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import Animated from 'react-native-reanimated';
import { useIdle, useTrick } from '@/components/aciertitos/motion';
import {
  FACES,
  TRICKS,
  hashOf,
  pick,
  type Trick,
} from '@/services/aciertitos/party';
import { useTheme } from '@/hooks/useTheme';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import { h } from '@/utils/haptics';

/** Cada cuántos toques a la carita grande salta la fiesta gorda. */
export const MEGA_EVERY = 7;

const BIG = 92;
const BUBBLE = 132;

const randomTrick = (): Trick => pick(TRICKS, Math.random);

export function BigSmiley({
  onMini,
  onMega,
}: {
  onMini: () => void;
  onMega: () => void;
}) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const [face, setFace] = useState(() => pick(FACES, Math.random));
  const taps = useRef(0);
  const trick = useTrick();
  const idle = useIdle({ bob: 5, tilt: 4, period: 1900 });

  const onPress = () => {
    taps.current += 1;
    setFace((f) => {
      // Siempre una cara distinta a la de antes.
      let next = pick(FACES, Math.random);
      while (next === f) next = pick(FACES, Math.random);
      return next;
    });
    trick.play(randomTrick());
    if (taps.current % MEGA_EVERY === 0) {
      h.party();
      onMega();
    } else {
      h.add();
      onMini();
    }
  };

  return (
    <Animated.View style={idle}>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel="Carita feliz"
        accessibilityHint="Toca para que se ponga contenta"
        style={styles.big}
      >
        <Animated.View style={trick.style}>
          <Text
            style={[styles.bigFace, { fontSize: BIG, lineHeight: BIG * 1.2 }]}
          >
            {face}
          </Text>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

/**
 * La pegatina de una tarjeta (o, grande, la del «aún no hay nada»). Se
 * balancea con su propio desfase —sale de `seed`, así cada una a su ritmo— y
 * al tocarla hace una gracia al azar.
 */
export function Sticker({
  emoji,
  seed,
  size = 34,
  bubble = TouchTarget.live,
  onPress,
}: {
  emoji: string;
  seed: string;
  size?: number;
  bubble?: number;
  onPress?: () => void;
}) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const trick = useTrick();
  const n = hashOf(seed);
  const idle = useIdle({
    bob: 2 + (n % 3),
    tilt: 5 + (n % 9),
    period: 1500 + (n % 1800),
    delay: n % 900,
  });

  return (
    <Animated.View style={idle}>
      <Pressable
        onPress={() => {
          h.tap();
          trick.play(randomTrick());
          onPress?.();
        }}
        accessibilityRole="button"
        accessibilityLabel="Pegatina"
        style={[
          styles.sticker,
          { width: bubble, height: bubble, borderRadius: bubble / 2 },
        ]}
      >
        <Animated.View style={trick.style}>
          <Text style={{ fontSize: size, lineHeight: size * 1.25 }}>
            {emoji}
          </Text>
        </Animated.View>
      </Pressable>
    </Animated.View>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    big: {
      width: BUBBLE,
      height: BUBBLE,
      borderRadius: radii.pillFull,
      backgroundColor: t.accentSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    bigFace: { textAlign: 'center' },
    sticker: {
      backgroundColor: t.accentSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
