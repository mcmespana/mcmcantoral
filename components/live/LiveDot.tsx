/**
 * El punto de «en directo»: rojo `live` con un halo suave del mismo rojo.
 * Se ve encendido sin latir (nada se mueve fuera del Atril). Lo comparten
 * la banda del directo y las tarjetas de Inicio.
 */
import React from 'react';
import { View } from 'react-native';
import { useTheme } from '@/hooks/useTheme';
import { radii } from '@/constants/uiStyles';

export default function LiveDot({ size = 10 }: { size?: number }) {
  const t = useTheme();
  return (
    <View
      accessible={false}
      style={{
        width: size * 2,
        height: size * 2,
        borderRadius: radii.pillFull,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: t.liveSoft,
      }}
    >
      <View
        style={{
          width: size,
          height: size,
          borderRadius: radii.pillFull,
          backgroundColor: t.live,
        }}
      />
    </View>
  );
}
