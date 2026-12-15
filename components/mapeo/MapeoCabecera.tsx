/**
 * La cabecera del mapeo (`14-mapeo-de-direcciones.md` §6): cuándo y dónde,
 * si está al día, cuántos conectados y probados, lo que falla, lo que no
 * cuadra, las ideas y la IA. Con el lápiz encendido, el aviso de edición.
 */
import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ProgressBar } from '@/components/montaje/parts';
import { SyncLine } from '@/components/inventario/parts';
import { MaterialIcons } from '@/components/ui/icons';
import IaBanner from '@/components/mapeo/IaBanner';
import { Pill } from '@/components/mapeo/MapeoBloques';
import { mono } from '@/components/mapeo/parts';
import { useTheme } from '@/hooks/useTheme';
import { dateLabel } from '@/services/montaje';
import type { MapeoMeta, Progreso, RevisionIa } from '@/services/mapeo';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { h } from '@/utils/haptics';

export default function MapeoCabecera({
  meta,
  prog,
  online,
  pending,
  malos,
  ideas,
  hayErrores,
  ia,
  editando,
  onFallan,
  onRevisar,
  onPedirIa,
  onDatos,
  onListo,
}: {
  meta: MapeoMeta | null | undefined;
  prog: Progreso;
  online: boolean;
  pending: number;
  /** Lo que no cuadra (sin las ideas). */
  malos: number;
  ideas: number;
  hayErrores: boolean;
  ia?: RevisionIa;
  editando: boolean;
  onFallan: () => void;
  onRevisar: () => void;
  onPedirIa: () => void;
  /** Editar nombre, fecha, sitio, mesa y montaje. */
  onDatos: () => void;
  onListo: () => void;
}) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const when = [dateLabel(meta?.date), meta?.place, meta?.mesa]
    .filter(Boolean)
    .join(' · ');
  const fallan = prog.falla;
  return (
    <View style={styles.header}>
      {editando ? (
        <View style={styles.edit} accessibilityLiveRegion="polite">
          <MaterialIcons name="edit" size={20} color={t.accentText} />
          <Text style={styles.editText}>
            Editando: toca cualquier dato para cambiarlo. Se guarda solo y queda
            apuntado.
          </Text>
          <Pressable
            onPress={() => {
              h.success();
              onListo();
            }}
            accessibilityRole="button"
            style={({ pressed }) => [styles.editBtn, pressed && styles.pressed]}
          >
            <Text style={styles.editBtnText}>Listo</Text>
          </Pressable>
        </View>
      ) : null}
      {editando ? (
        <Pressable
          onPress={onDatos}
          accessibilityRole="button"
          accessibilityLabel="Cambiar nombre, fecha, sitio, mesa y montaje"
          style={({ pressed }) => [styles.whenEdit, pressed && styles.pressed]}
        >
          <Text style={styles.when}>{when || 'Sin fecha ni sitio'}</Text>
          <MaterialIcons name="edit" size={16} color={t.textSecondary} />
        </Pressable>
      ) : when ? (
        <Text style={styles.when}>{when}</Text>
      ) : null}
      <SyncLine
        online={online}
        pending={pending}
        offline="Sin conexión · lo que marques se manda al volver"
      />
      <View style={styles.progressCard} accessibilityLiveRegion="polite">
        <View style={styles.progressCols}>
          <View style={styles.progressCol}>
            <View style={styles.progressRow}>
              <Text style={styles.progressLabel}>Conectados</Text>
              <Text style={styles.progressN}>
                {prog.con}/{prog.n}
              </Text>
            </View>
            <ProgressBar pct={prog.n ? prog.con / prog.n : 0} tall />
          </View>
          <View style={styles.progressCol}>
            <View style={styles.progressRow}>
              <Text style={styles.progressLabel}>Probados</Text>
              <Text style={styles.progressN}>
                {prog.ok}/{prog.n}
              </Text>
            </View>
            <ProgressBar
              pct={prog.n ? prog.ok / prog.n : 0}
              tone="success"
              tall
            />
          </View>
        </View>
        <View style={styles.pills}>
          {fallan ? (
            <Pill
              icon="report-problem"
              color={t.danger}
              label={fallan === 1 ? '1 falla' : `${fallan} fallan`}
              onPress={onFallan}
            />
          ) : null}
          {malos ? (
            <Pill
              icon="fact-check"
              color={hayErrores ? t.danger : t.accentText}
              label={`${malos} por revisar`}
              onPress={onRevisar}
            />
          ) : null}
          {ideas ? (
            <Pill
              icon="lightbulb-outline"
              color={t.accentText}
              label={`${ideas} idea${ideas === 1 ? '' : 's'} de la IA`}
              onPress={onRevisar}
            />
          ) : null}
          <IaBanner
            ia={ia}
            compact
            disabled={!online}
            onPedir={onPedirIa}
            onVer={onRevisar}
          />
        </View>
      </View>
    </View>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    pressed: { opacity: 0.7 },
    header: { gap: spacing.sm },
    when: { ...typography.subhead, color: t.textSecondary },
    progressCard: {
      backgroundColor: t.card,
      borderRadius: radii.lg,
      padding: spacing.md,
      gap: spacing.xs,
    },
    progressCols: { flexDirection: 'row', gap: spacing.lg },
    progressCol: { flex: 1, gap: spacing.xs },
    progressRow: { flexDirection: 'row', justifyContent: 'space-between' },
    progressLabel: {
      ...typography.subhead,
      color: t.textSecondary,
      fontWeight: '600',
    },
    progressN: {
      ...typography.subhead,
      color: t.text,
      fontWeight: '700',
      fontFamily: mono,
      fontVariant: ['tabular-nums'],
    },
    pills: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.xs,
      marginTop: spacing.sm,
    },
    edit: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      backgroundColor: t.accentSoft,
      borderRadius: radii.lg,
      paddingVertical: spacing.sm,
      paddingLeft: spacing.md,
      paddingRight: spacing.sm,
    },
    editText: { ...typography.subhead, color: t.text, flex: 1 },
    editBtn: {
      minHeight: TouchTarget.min,
      paddingHorizontal: spacing.md,
      borderRadius: radii.md,
      backgroundColor: t.text,
      justifyContent: 'center',
    },
    editBtnText: { ...typography.button, color: t.background },
    whenEdit: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      alignSelf: 'flex-start',
      minHeight: TouchTarget.min,
    },
  });
