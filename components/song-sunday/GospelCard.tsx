/**
 * De dónde sale todo en «Canciones para esta semana»: el arranque del
 * Evangelio de ese domingo. Tocarlo abre las lecturas enteras. Mientras se
 * buscan, guarda el sitio: si no, las casillas bajaban de golpe al llegar.
 */
import React, { useMemo } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { Skeleton } from 'heroui-native';
import PressableScale from '@/components/ui/PressableScale';
import { MaterialIcons } from '@/components/ui/icons';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { useTheme } from '@/hooks/useTheme';
import { h } from '@/utils/haptics';
import { readingStart } from '@/utils/readingText';

/** Renglones del arranque. */
const LINES = 3;
const LINE_H = 27;

export default function GospelCard({
  cita,
  texto,
  loading = false,
  onPress,
}: {
  cita: string;
  texto: string;
  /** Aún se están buscando las lecturas. */
  loading?: boolean;
  onPress: () => void;
}) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  if (loading) {
    return (
      <View
        style={styles.card}
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel="Buscando las lecturas del domingo"
      >
        <Text style={styles.title}>Evangelio</Text>
        <View>
          {Array.from({ length: LINES }, (_, i) => (
            <View key={i} style={styles.line}>
              <Skeleton
                variant="pulse"
                style={[styles.bar, i === LINES - 1 && styles.barLast]}
              />
            </View>
          ))}
        </View>
        <Text style={[styles.moreText, styles.hidden]}>Leer las lecturas</Text>
      </View>
    );
  }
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
      <Text style={styles.text} numberOfLines={LINES}>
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
      lineHeight: LINE_H,
      fontFamily: Platform.OS === 'ios' ? 'Palatino' : 'serif',
      color: t.text,
    },
    line: { height: LINE_H, justifyContent: 'center' },
    bar: {
      height: spacing.sm + spacing.xs,
      borderRadius: radii.xs,
      backgroundColor: t.separator,
    },
    barLast: { width: '55%' },
    hidden: { opacity: 0 },
    more: { flexDirection: 'row', alignItems: 'center' },
    moreText: { ...typography.button, color: t.accentText },
  });
