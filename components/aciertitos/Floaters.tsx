/**
 * El fondo de los aciertitos: emojis que flotan por detrás sin hacer nada de
 * provecho. No se tocan ni los lee el lector de pantalla.
 */
import React, { useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated from 'react-native-reanimated';
import { useIdle } from '@/components/aciertitos/motion';
import { makeFloaters, type Floater } from '@/services/aciertitos/party';

const COUNT = 16;
/** Lo tenues que van: el fondo, no el protagonista. */
const OPACITY = 0.38;

export default function Floaters() {
  const { width, height } = useWindowDimensions();
  // Se sortean una vez, al montar.
  const [floaters] = useState(() => makeFloaters(COUNT, Math.random));
  return (
    <View
      pointerEvents="none"
      style={styles.layer}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {floaters.map((f, i) => (
        <Drifter key={i} f={f} width={width} height={height} />
      ))}
    </View>
  );
}

function Drifter({
  f,
  width,
  height,
}: {
  f: Floater;
  width: number;
  height: number;
}) {
  const style = useIdle({
    bob: f.bob,
    tilt: f.tilt,
    period: f.period,
    delay: f.delay,
  });
  return (
    <Animated.View
      style={[styles.drifter, { left: f.x * width, top: f.y * height }, style]}
    >
      <Text style={{ fontSize: f.size, lineHeight: f.size * 1.25 }}>
        {f.emoji}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  layer: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  drifter: { position: 'absolute', opacity: OPACITY },
});
