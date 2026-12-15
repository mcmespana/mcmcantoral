/**
 * Un mapeo en una lista (los mapeos, el área técnica, la documentación de
 * un montaje): su nombre, cuándo y dónde, y cómo va (conectados, probados,
 * fallos), sin abrir sus datos (`lista/<id>/pct`).
 */
import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PressableFeedback } from 'heroui-native';
import { MaterialIcons } from '@/components/ui/icons';
import { ProgressBar } from '@/components/montaje/parts';
import { useTheme } from '@/hooks/useTheme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { dateLabel } from '@/services/montaje';
import { progresoLabel, type MapeoMeta } from '@/services/mapeo';
import { mono } from './parts';

export default function MapeoCard({
  m,
  onPress,
  onLongPress,
  onCard,
}: {
  m: MapeoMeta;
  onPress: () => void;
  onLongPress?: () => void;
  /** Va dentro de otra tarjeta (fondo hundido). */
  onCard?: boolean;
}) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const p = m.pct;
  const when = [dateLabel(m.date), m.place].filter(Boolean).join(' · ');
  const label = p ? progresoLabel(p) : 'Sin empezar';
  return (
    <PressableFeedback
      onPress={onPress}
      onLongPress={onLongPress}
      style={[styles.card, onCard && { backgroundColor: t.backgroundSunken }]}
      accessibilityRole="button"
      accessibilityLabel={[m.title, when, label].filter(Boolean).join(', ')}
      accessibilityHint={
        onLongPress ? 'Mantén pulsado para más opciones' : undefined
      }
    >
      <PressableFeedback.Highlight />
      <View style={styles.head}>
        <MaterialIcons name="cable" size={22} color={t.textSecondary} />
        <Text style={styles.title} numberOfLines={2}>
          {m.title}
        </Text>
        <MaterialIcons name="chevron-right" size={24} color={t.textMuted} />
      </View>
      {when ? (
        <Text style={styles.when} numberOfLines={1}>
          {when}
        </Text>
      ) : null}
      {p?.n ? (
        <View style={styles.bars}>
          <Barra label="Conectados" n={p.con} total={p.n} styles={styles} />
          <Barra label="Probados" n={p.ok} total={p.n} ok styles={styles} />
          {p.falla ? (
            <View style={styles.falla}>
              <MaterialIcons name="report-problem" size={16} color={t.danger} />
              <Text style={[styles.meta, { color: t.danger }]}>
                {p.falla === 1 ? '1 canal falla' : `${p.falla} canales fallan`}
              </Text>
            </View>
          ) : null}
        </View>
      ) : (
        <Text style={styles.meta}>{label}</Text>
      )}
    </PressableFeedback>
  );
}

function Barra({
  label,
  n,
  total,
  ok,
  styles,
}: {
  label: string;
  n: number;
  total: number;
  ok?: boolean;
  styles: ReturnType<typeof createStyles>;
}) {
  return (
    <View style={styles.bar}>
      <Text style={styles.barLabel}>{label}</Text>
      <ProgressBar
        pct={total ? n / total : 0}
        tone={ok || n >= total ? 'success' : 'accent'}
        style={styles.flex}
      />
      <Text style={styles.barN}>
        {n}/{total}
      </Text>
    </View>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    flex: { flex: 1 },
    card: {
      backgroundColor: t.card,
      borderRadius: radii.lg,
      padding: spacing.md,
      gap: spacing.xs,
      overflow: 'hidden',
    },
    head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    title: { ...typography.title, color: t.text, flex: 1 },
    when: { ...typography.subhead, color: t.textSecondary },
    meta: { ...typography.caption, color: t.textSecondary },
    bars: { gap: 6, marginTop: spacing.xs },
    bar: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    barLabel: { ...typography.caption, color: t.textSecondary, width: 82 },
    barN: {
      ...typography.caption,
      color: t.text,
      fontFamily: mono,
      fontVariant: ['tabular-nums'],
      minWidth: 44,
      textAlign: 'right',
    },
    falla: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  });
