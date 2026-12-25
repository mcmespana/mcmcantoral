/**
 * La cabecera del mapeo (`14-mapeo-de-direcciones.md` §6): cuándo y dónde,
 * si está al día y **cómo va**, en una sola tarjeta:
 *
 * - Una barra: lo probado (verde) y lo conectado (ámbar) sobre el total.
 * - Cuatro números que **son el filtro**: tocar «3 Fallan» enseña solo esos;
 *   tocarlo otra vez, todos. Llevan el icono del botón de estado, así que
 *   además explican qué significa cada aro.
 *
 * Lo que no cuadra y la IA van en Revisar (con su número en la barra de
 * abajo): aquí no se repite. Con el lápiz encendido, el aviso de edición.
 */
import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SyncLine } from '@/components/inventario/parts';
import { MaterialIcons } from '@/components/ui/icons';
import { ESTADO_ICON, estadoTono, mono } from '@/components/mapeo/parts';
import { useTheme } from '@/hooks/useTheme';
import { dateLabel } from '@/services/montaje';
import type { Estado, MapeoMeta, Progreso } from '@/services/mapeo';
import type { Filtro } from '@/services/mapeo/vistas';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { h } from '@/utils/haptics';

const CIFRAS: { e: Estado; uno: string; varios: string }[] = [
  { e: 'pend', uno: 'Por conectar', varios: 'Por conectar' },
  { e: 'con', uno: 'Conectado', varios: 'Conectados' },
  { e: 'ok', uno: 'Probado', varios: 'Probados' },
  { e: 'falla', uno: 'Falla', varios: 'Fallan' },
];

export default function MapeoCabecera({
  meta,
  prog,
  online,
  pending,
  editando,
  filtro,
  onFiltro,
  onDatos,
  onListo,
}: {
  meta: MapeoMeta | null | undefined;
  prog: Progreso;
  online: boolean;
  pending: number;
  editando: boolean;
  filtro: Filtro;
  onFiltro: (f: Filtro) => void;
  /** Editar nombre, fecha, sitio, mesa y montaje. */
  onDatos: () => void;
  onListo: () => void;
}) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const when = [dateLabel(meta?.date), meta?.place, meta?.mesa]
    .filter(Boolean)
    .join(' · ');
  const n = prog.n || 1;
  // «Conectados» del progreso incluye los probados; la barra los separa.
  const cuenta: Record<Estado, number> = {
    pend: prog.n - prog.con - prog.falla,
    con: prog.con - prog.ok,
    ok: prog.ok,
    falla: prog.falla,
  };
  const resumen =
    prog.n === 0
      ? 'Nada que conectar'
      : prog.ok === prog.n
        ? 'Todo probado'
        : `${prog.con} de ${prog.n} conectados`;

  return (
    <View style={styles.header}>
      {editando ? (
        <View style={styles.edit} accessibilityLiveRegion="polite">
          <MaterialIcons name="edit" size={20} color={t.accentText} />
          <Text style={styles.editText}>
            Editando: toca un dato para cambiarlo. Se guarda solo.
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
      <View style={styles.card}>
        <View
          style={styles.barLine}
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={`${resumen}, ${prog.ok} probados`}
          accessibilityValue={{ min: 0, max: prog.n, now: prog.con }}
        >
          <Text style={styles.resumen}>{resumen}</Text>
          <View style={styles.bar}>
            <View
              style={[
                styles.seg,
                { flex: cuenta.ok / n, backgroundColor: t.success },
              ]}
            />
            <View
              style={[
                styles.seg,
                { flex: cuenta.con / n, backgroundColor: t.accent },
              ]}
            />
            <View
              style={[
                styles.seg,
                { flex: cuenta.falla / n, backgroundColor: t.danger },
              ]}
            />
            <View style={{ flex: Math.max(0, cuenta.pend) / n }} />
          </View>
        </View>
        <View style={styles.cifras} accessibilityRole="tablist">
          {CIFRAS.map(({ e, uno, varios }) => {
            const v = Math.max(0, cuenta[e]);
            const on = filtro === e;
            const apagado = !v && !on;
            return (
              <Pressable
                key={e}
                onPress={() => {
                  h.select();
                  onFiltro(on ? 'todo' : e);
                }}
                disabled={apagado}
                accessibilityRole="tab"
                accessibilityState={{ selected: on, disabled: apagado }}
                accessibilityLabel={`${v} ${v === 1 ? uno : varios}`}
                accessibilityHint={
                  on ? 'Toca para ver todos' : 'Toca para ver solo estos'
                }
                style={({ pressed }) => [
                  styles.cifra,
                  on && styles.cifraOn,
                  pressed && styles.pressed,
                ]}
              >
                <View style={styles.cifraTop}>
                  <MaterialIcons
                    name={ESTADO_ICON[e]}
                    size={16}
                    color={apagado ? t.textMuted : estadoTono(t, e)}
                  />
                  <Text style={[styles.cifraN, apagado && styles.muted]}>
                    {v}
                  </Text>
                </View>
                <Text
                  // A cuatro columnas, más letra partía «Conecta-dos».
                  maxFontSizeMultiplier={1.15}
                  style={[styles.cifraLabel, on && styles.cifraLabelOn]}
                  numberOfLines={2}
                >
                  {v === 1 ? uno : varios}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    pressed: { opacity: 0.7 },
    muted: { color: t.textMuted },
    header: { gap: spacing.sm },
    when: { ...typography.subhead, color: t.textSecondary },
    card: {
      backgroundColor: t.card,
      borderRadius: radii.lg,
      padding: spacing.xs,
      gap: spacing.xs,
    },
    barLine: {
      gap: spacing.xs,
      paddingHorizontal: spacing.sm,
      paddingTop: spacing.sm,
    },
    resumen: { ...typography.subhead, color: t.text, fontWeight: '600' },
    bar: {
      flexDirection: 'row',
      height: 8,
      borderRadius: radii.pillFull,
      backgroundColor: t.backgroundSunken,
      overflow: 'hidden',
    },
    seg: { height: '100%' },
    cifras: { flexDirection: 'row', gap: spacing.xs },
    cifra: {
      flex: 1,
      minHeight: TouchTarget.live,
      borderRadius: radii.md,
      paddingHorizontal: spacing.xs,
      paddingVertical: spacing.xs,
      alignItems: 'center',
      justifyContent: 'flex-start',
      gap: 2,
    },
    cifraOn: { backgroundColor: t.cardSelected },
    cifraTop: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    cifraN: {
      ...typography.title,
      color: t.text,
      fontFamily: mono,
      fontVariant: ['tabular-nums'],
    },
    cifraLabel: {
      ...typography.caption,
      color: t.textSecondary,
      textAlign: 'center',
    },
    cifraLabelOn: { color: t.text, fontWeight: '700' },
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
