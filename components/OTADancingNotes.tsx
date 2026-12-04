import React, { useEffect } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import brand, { themeColors } from '@/constants/colors';
import { useColorScheme } from '@/hooks/useColorScheme';
import { NOTE_SPECS, noteFrame, type NoteSpec } from '@/utils/otaNotes';

/**
 * Notas musicales que suben bailando por toda la pantalla de actualización.
 *
 * Cada nota tiene UN valor compartido (su avance de abajo arriba, en lineal y
 * en bucle) y de él sale todo —balanceo, inclinación, latido, fundido— en el
 * hilo de UI (`noteFrame`, un worklet): solo `transform` y `opacity`, sin
 * pasar por JS en cada fotograma.
 *
 * Con «reducir movimiento» no hay bucle: las notas se quedan quietas,
 * repartidas y más tenues.
 *
 * Es decoración: no entra en el árbol de accesibilidad ni recibe toques.
 */
export default function OTADancingNotes() {
  const isDark = useColorScheme() === 'dark';
  const theme = themeColors(isDark);
  const reducedMotion = useReducedMotion();
  const { width, height } = useWindowDimensions();

  const tones = {
    accent: theme.tint,
    ember: brand.accent,
    soft: isDark ? brand.secondary : brand.info,
    deep: theme.link,
  } as const;

  return (
    <View
      pointerEvents="none"
      style={styles.layer}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {NOTE_SPECS.map((spec, i) => (
        <DancingNote
          key={i}
          spec={spec}
          color={tones[spec.tone]}
          width={width}
          height={height}
          still={reducedMotion}
        />
      ))}
    </View>
  );
}

interface NoteProps {
  spec: NoteSpec;
  color: string;
  width: number;
  height: number;
  still: boolean;
}

function DancingNote({ spec, color, width, height, still }: NoteProps) {
  const progress = useSharedValue(0);

  useEffect(() => {
    if (still) return;
    progress.value = 0;
    progress.value = withRepeat(
      withTiming(1, { duration: spec.riseMs, easing: Easing.linear }),
      -1,
      false,
    );
    return () => cancelAnimation(progress);
  }, [still, spec.riseMs, progress]);

  const animatedStyle = useAnimatedStyle(() => {
    const q = still ? spec.phase : (progress.value + spec.phase) % 1;
    const f = noteFrame(spec, q, height, still);
    return {
      opacity: f.opacity,
      transform: [
        { translateX: f.translateX },
        { translateY: f.translateY },
        { rotate: `${f.rotate}deg` },
        { scale: f.scale },
      ],
    };
  });

  return (
    <Animated.View
      style={[
        styles.note,
        { left: width * spec.x - spec.size },
        { width: spec.size * 2, height: spec.size * 2 },
        animatedStyle,
      ]}
    >
      <Text
        allowFontScaling={false}
        style={[
          styles.glyph,
          { color, fontSize: spec.size, lineHeight: spec.size * 2 },
        ]}
      >
        {spec.glyph}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  layer: {
    ...StyleSheet.absoluteFill,
    overflow: 'hidden',
  },
  note: {
    position: 'absolute',
    top: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  glyph: {
    textAlign: 'center',
    includeFontPadding: false,
  },
});
