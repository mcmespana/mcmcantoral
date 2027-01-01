/**
 * De dónde sale todo en «Canciones para esta semana»: el arranque del
 * Evangelio de ese domingo. Tocarlo abre las lecturas enteras.
 */
import React, { useMemo } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import PressableScale from '@/components/ui/PressableScale';
import { MaterialIcons } from '@/components/ui/icons';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { useTheme } from '@/hooks/useTheme';
import { h } from '@/utils/haptics';
import { readingStart } from '@/utils/readingText';

export default function GospelCard({
  cita,
  texto,
  onPress,
}: {
  cita: string;
  texto: string;
  onPress: () => void;
}) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  return (
    <PressableScale
      scaleTo={0.98}
      onPress={() => {
        h.tap();
        onPress();
      }}
      style={styles.card}
      accessibilityRole="button"
      accessibilityLabel={`Evangelio, ${cita}. Leer las lecturas`}
    >
      <Text style={styles.title}>
        Evangelio <Text style={styles.cita}>{cita}</Text>
      </Text>
      <Text style={styles.text} numberOfLines={4}>
        {readingStart(texto)}
      </Text>
      <View style={styles.more}>
        <Text style={styles.moreText}>Leer las lecturas</Text>
        <MaterialIcons name="chevron-right" size={20} color={t.accentText} />
      </View>
    </PressableScale>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    card: {
      backgroundColor: t.card,
      borderRadius: radii.xl,
      padding: spacing.md,
      gap: spacing.sm,
    },
    title: { ...typography.title, color: t.text },
    cita: { fontWeight: '400', color: t.textSecondary },
    text: {
      ...typography.title,
      fontWeight: '400',
      lineHeight: 27,
      fontFamily: Platform.OS === 'ios' ? 'Palatino' : 'serif',
      color: t.text,
    },
    more: { flexDirection: 'row', alignItems: 'center' },
    moreText: { ...typography.button, color: t.accentText },
  });
