/**
 * Indicador de versión del «modo alpha»: solo se ve si este dispositivo está
 * suscrito al canal alpha (Ajustes → «Canal alpha»). Sale en Inicio y, como
 * texto, en el pie de Ajustes, para que quien prueba sepa SIEMPRE qué versión
 * lleva y que va en pruebas.
 */
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Constants from 'expo-constants';
import * as Updates from 'expo-updates';
import { MaterialIcons } from '@/components/ui/icons';
import { useTheme } from '@/hooks/useTheme';
import { usePreviewChannel } from '@/contexts/PreviewChannelContext';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';

/** «1.0.0 · abc1234»: versión de la app y, si la hay, la OTA que corre. */
export function versionLabel(): string {
  const version = String(Constants.expoConfig?.version ?? '');
  const update = Updates.updateId ? ` · ${Updates.updateId.slice(0, 7)}` : '';
  return `${version}${update}`;
}

export default function AlphaBadge() {
  const t = useTheme();
  const { enabled } = usePreviewChannel();
  if (!enabled) return null;
  return (
    <View
      style={[styles.badge, { backgroundColor: t.cardRaised }]}
      accessibilityRole="text"
      accessibilityLabel={`Modo alpha, versión ${versionLabel()}`}
    >
      <MaterialIcons name="science" size={14} color={t.accent} />
      <Text style={[styles.text, { color: t.textSecondary }]}>
        Alpha · {versionLabel()}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    marginBottom: spacing.sm,
    borderRadius: radii.pillFull,
  },
  text: { ...typography.caption },
});
