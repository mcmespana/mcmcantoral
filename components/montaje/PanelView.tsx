/**
 * Panel (`10` §5): cómo va todo, legible a un metro (el móvil o un iPad
 * apoyado). La fase arriba; una tarjeta grande de material («85 %, 2 sin
 * encontrar») y una por equipo con su porcentaje y su estado. Tocar = ir al
 * detalle.
 */
import React, { useMemo } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import SegmentedControl from '@/components/ui/SegmentedControl';
import AppPrimaryButton from '@/components/ui/AppPrimaryButton';
import { MaterialIcons } from '@/components/ui/icons';
import {
  MaterialCounts,
  ProgressBar,
  type BarTone,
} from '@/components/montaje/parts';
import { useTheme } from '@/hooks/useTheme';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import {
  HEALTH_LABEL,
  allTaskStats,
  healthOf,
  pctLabel,
  statsOf,
  summaryLine,
  teamStats,
  tripOf,
  type Health,
  type Montaje,
  type WorkPhase,
} from '@/services/montaje';

const HEALTH_TONE: Record<Health, BarTone> = {
  bien: 'success',
  justo: 'accent',
  falta: 'danger',
};
const HEALTH_ICON = {
  bien: 'check-circle',
  justo: 'schedule',
  falta: 'priority-high',
} as const;

export default function PanelView({
  montaje,
  phase,
  onPhase,
  onOpenMaterial,
  onOpenTeam,
  onShare,
  bottomSpace,
  header,
}: {
  montaje: Montaje;
  phase: WorkPhase;
  onPhase: (p: WorkPhase) => void;
  onOpenMaterial: () => void;
  onOpenTeam: (teamId: string) => void;
  onShare: () => void;
  bottomSpace: number;
  header?: React.ReactNode;
}) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const { width } = useWindowDimensions();
  const cols = width >= 900 ? 3 : width >= 560 ? 2 : 1;
  const trip = tripOf(phase);
  const mat = statsOf(montaje, trip);
  const tasks = allTaskStats(montaje, phase);
  const healthColor = (hl: Health) =>
    hl === 'bien' ? t.success : hl === 'justo' ? t.accentText : t.danger;

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={[styles.content, { paddingBottom: bottomSpace }]}
    >
      {header}
      <SegmentedControl<WorkPhase>
        options={[
          { value: 'montaje', label: 'Montaje' },
          { value: 'desmontaje', label: 'Desmontaje' },
        ]}
        value={phase}
        onChange={onPhase}
        accessibilityLabel="Fase del montaje (para todo el equipo)"
      />

      <Pressable
        onPress={onOpenMaterial}
        style={({ pressed }) => [styles.big, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel={`Material: ${pctLabel(mat.pct)}. ${summaryLine(mat, trip)}`}
        accessibilityHint="Abre la lista de material"
      >
        <View style={styles.bigHead}>
          <MaterialIcons name="inventory-2" size={24} color={t.textSecondary} />
          <Text style={styles.bigLabel}>
            {trip === 'ida' ? 'Material · coger' : 'Material · recoger'}
          </Text>
          <MaterialIcons name="chevron-right" size={24} color={t.textMuted} />
        </View>
        {mat.total ? (
          <>
            <Text style={styles.bigPct}>{pctLabel(mat.pct)}</Text>
            <ProgressBar
              pct={mat.pct}
              tone={mat.pct >= 1 ? 'success' : 'accent'}
              tall
            />
            <MaterialCounts stats={mat} trip={trip} large />
          </>
        ) : (
          <Text style={styles.empty}>Aún no hay material.</Text>
        )}
      </Pressable>

      <View style={styles.sectionRow}>
        <Text style={styles.section}>Equipos</Text>
        {tasks.total ? (
          <Text style={styles.sectionMeta}>
            {tasks.done} de {tasks.total} tareas · {pctLabel(tasks.pct)}
          </Text>
        ) : null}
      </View>
      {montaje.teams.length ? (
        <View style={styles.grid}>
          {montaje.teams.map((team) => {
            const st = teamStats(montaje, team.id, phase);
            const hl = healthOf(st.pct);
            // A 0 % no es «le falta mucho» en rojo: es que no ha empezado.
            const state =
              st.pct >= 1
                ? {
                    icon: 'done-all' as const,
                    label: 'Terminado',
                    color: t.success,
                  }
                : st.done === 0
                  ? {
                      icon: 'radio-button-unchecked' as const,
                      label: 'Sin empezar',
                      color: t.textSecondary,
                    }
                  : {
                      icon: HEALTH_ICON[hl],
                      label: HEALTH_LABEL[hl],
                      color: healthColor(hl),
                    };
            return (
              // Cada baldosa en su celda (ancho exacto y medio hueco a cada
              // lado): con `space-between`, una última fila de dos dejaba un
              // agujero en el medio.
              <View
                key={team.id}
                style={[styles.cell, { width: `${100 / cols}%` }]}
              >
                <Pressable
                  onPress={() => onOpenTeam(team.id)}
                  style={({ pressed }) => [
                    styles.tile,
                    pressed && styles.pressed,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={
                    st.total
                      ? `${team.name}: ${pctLabel(st.pct)}, ${st.done} de ${st.total}. ${state.label}`
                      : `${team.name}: sin tareas en esta fase`
                  }
                >
                  <Text style={styles.tileName} numberOfLines={2}>
                    {team.name}
                  </Text>
                  {st.total ? (
                    <>
                      <View style={styles.tileRow}>
                        <Text style={styles.tilePct}>{pctLabel(st.pct)}</Text>
                        <Text style={styles.tileCount}>
                          {st.done}/{st.total}
                        </Text>
                      </View>
                      <ProgressBar
                        pct={st.pct}
                        tone={
                          st.pct >= 1
                            ? 'success'
                            : st.done === 0
                              ? 'muted'
                              : HEALTH_TONE[hl]
                        }
                      />
                      <View style={styles.health}>
                        <MaterialIcons
                          name={state.icon}
                          size={18}
                          color={state.color}
                        />
                        <Text
                          style={[styles.healthText, { color: state.color }]}
                        >
                          {state.label}
                        </Text>
                      </View>
                    </>
                  ) : (
                    <Text style={styles.empty}>Sin tareas en esta fase</Text>
                  )}
                </Pressable>
              </View>
            );
          })}
        </View>
      ) : (
        <Text style={styles.empty}>
          Aún no hay equipos: créalos en «Equipos».
        </Text>
      )}

      <AppPrimaryButton
        label="Compartir un informe en PDF"
        icon="picture-as-pdf"
        onPress={onShare}
        color={t.accent}
        textColor={t.onAccent}
        style={styles.share}
      />
    </ScrollView>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    content: {
      padding: spacing.md,
      gap: spacing.md,
      width: '100%',
      maxWidth: 1100,
      alignSelf: 'center',
    },
    big: {
      backgroundColor: t.card,
      borderRadius: radii.xl,
      padding: spacing.lg,
      gap: spacing.sm,
    },
    bigHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    bigLabel: { ...typography.title, color: t.textSecondary, flex: 1 },
    bigPct: {
      ...typography.display,
      color: t.text,
      fontVariant: ['tabular-nums'],
    },
    sectionRow: {
      flexDirection: 'row',
      alignItems: 'baseline',
      justifyContent: 'space-between',
      gap: spacing.sm,
      marginTop: spacing.sm,
    },
    section: { ...typography.h3, color: t.text },
    sectionMeta: {
      ...typography.subhead,
      color: t.textSecondary,
      fontVariant: ['tabular-nums'],
    },
    grid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      marginHorizontal: -spacing.sm / 2,
      rowGap: spacing.sm,
    },
    cell: { paddingHorizontal: spacing.sm / 2 },
    tile: {
      flexGrow: 1,
      backgroundColor: t.card,
      borderRadius: radii.lg,
      padding: spacing.md,
      gap: spacing.sm,
      minHeight: TouchTarget.live * 2,
    },
    tileName: { ...typography.title, color: t.text },
    tileRow: {
      flexDirection: 'row',
      alignItems: 'baseline',
      justifyContent: 'space-between',
    },
    tilePct: {
      ...typography.h1,
      color: t.text,
      fontVariant: ['tabular-nums'],
    },
    tileCount: {
      ...typography.subhead,
      color: t.textSecondary,
      fontVariant: ['tabular-nums'],
    },
    health: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    healthText: { ...typography.subhead, fontWeight: '700' },
    empty: { ...typography.subhead, color: t.textMuted },
    share: { marginTop: spacing.sm, minHeight: TouchTarget.live },
    pressed: { opacity: 0.75 },
  });
