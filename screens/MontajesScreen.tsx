/**
 * Equipo técnico · los montajes (`10-material-y-montaje.md`): cada «bolo» con
 * cómo va su material y sus tareas. Se entra con contraseña (`TechGate`) desde
 * Ajustes. Los archivados, abajo y plegados: el año que viene se duplica
 * «Villancicos 2026» como «Villancicos 2027».
 *
 * Las **instalaciones** (F4: el coro montado de octubre a junio) van arriba,
 * en su sección, con dónde están y si están montadas (lo dice el inventario:
 * mientras tienen material fuera, lo están).
 */
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PressableFeedback } from 'heroui-native';
import TechGate from '@/components/montaje/KeyPrompt';
import MontajeFormSheet from '@/components/montaje/MontajeFormSheet';
import { ProgressBar } from '@/components/montaje/parts';
import BottomBar, { BOTTOM_BAR_SPACE } from '@/components/ui/BottomBar';
import EmptyState from '@/components/ui/EmptyState';
import ContextMenuSheet, {
  type ContextMenuAction,
} from '@/components/ContextMenuSheet';
import { MaterialIcons } from '@/components/ui/icons';
import { useTheme } from '@/hooks/useTheme';
import { useMontajes } from '@/hooks/useMontajes';
import { useAccessKeys } from '@/hooks/useAccessKeys';
import {
  useInventarioActions,
  useInventarioIndex,
} from '@/hooks/useInventario';
import { lugarInstalacion, periodoLabel } from '@/services/montaje/inventario';
import { confirmAsync } from '@/utils/confirmDialog';
import { openCantoral } from '@/utils/cantoralNavigation';
import { dateLabel, pctLabel, type MontajeMeta } from '@/services/montaje';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { h } from '@/utils/haptics';

export default function MontajesScreen() {
  return (
    <>
      <Stack.Screen options={{ title: 'Montajes' }} />
      <TechGate>
        <MontajesList />
      </TechGate>
    </>
  );
}

function MontajesList() {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const insets = useSafeAreaInsets();
  const store = useMontajes();
  const keys = useAccessKeys();
  const ix = useInventarioIndex();
  const inv = useInventarioActions();
  const [form, setForm] = useState<{ from?: string } | null>(null);
  const [menuFor, setMenuFor] = useState<MontajeMeta | null>(null);
  const [showArchived, setShowArchived] = useState(false);

  const open = (id: string) => openCantoral('Montaje', { id });

  const menuActions: ContextMenuAction[] = menuFor
    ? [
        {
          key: 'dup',
          label: 'Duplicar (para otro año)',
          icon: 'content-copy',
          onPress: () => setForm({ from: menuFor.id }),
        },
        menuFor.archived
          ? {
              key: 'unarchive',
              label: 'Sacar del archivo',
              icon: 'unarchive',
              onPress: () => store.setArchived(menuFor.id, false),
            }
          : {
              key: 'archive',
              label: 'Archivar',
              icon: 'archive',
              onPress: () => {
                store.setArchived(menuFor.id, true);
                if (menuFor.kind === 'fija') inv.soltarSalida(menuFor.id);
              },
            },
        {
          key: 'delete',
          label: 'Borrar',
          icon: 'delete-outline',
          destructive: true,
          onPress: () => {
            const target = menuFor;
            void confirmAsync({
              title: `¿Borrar «${target.title}»?`,
              message:
                'Se borra para todo el equipo: material, equipos, tareas y notas. Si es de otro año, mejor archívalo.',
              confirmLabel: 'Borrar',
              destructive: true,
            }).then((ok) => {
              if (!ok) return;
              store.remove(target.id);
              inv.soltarSalida(target.id);
            });
          },
        },
      ]
    : [];

  const instalaciones = store.active.filter((m) => m.kind === 'fija');
  const eventos = store.active.filter((m) => m.kind !== 'fija');

  const card = (m: MontajeMeta) => {
    const fija = m.kind === 'fija';
    const donde = fija ? lugarInstalacion(ix, m) : undefined;
    const kicker = fija
      ? [donde, periodoLabel(m)].filter(Boolean).join(' · ')
      : [dateLabel(m.date), m.place].filter(Boolean).join(' · ');
    // Montada = tiene material fuera en el inventario.
    const montada = fija && !!ix.inv.salidas[m.id];
    return (
      <PressableFeedback
        key={m.id}
        onPress={() => open(m.id)}
        onLongPress={() => {
          h.menuOpen();
          setMenuFor(m);
        }}
        style={styles.card}
        accessibilityRole="button"
        accessibilityLabel={[
          m.title,
          kicker,
          m.pct?.mat !== undefined ? `material ${pctLabel(m.pct.mat)}` : '',
          m.pct?.tasks !== undefined ? `tareas ${pctLabel(m.pct.tasks)}` : '',
        ]
          .filter(Boolean)
          .join(', ')}
        accessibilityHint="Mantén pulsado para duplicar, archivar o borrar"
      >
        <PressableFeedback.Highlight />
        {kicker ? (
          <Text style={styles.kicker} numberOfLines={1}>
            {kicker}
          </Text>
        ) : null}
        <View style={styles.cardHead}>
          <Text style={styles.cardTitle} numberOfLines={2}>
            {m.title}
          </Text>
          <MaterialIcons name="chevron-right" size={24} color={t.textMuted} />
        </View>
        {fija ? (
          <View style={styles.estadoLine}>
            <MaterialIcons
              name={montada ? 'check-circle' : 'radio-button-unchecked'}
              size={18}
              color={montada ? t.success : t.textMuted}
            />
            <Text style={[styles.cardMeta, montada && styles.estadoOn]}>
              {montada ? 'Montada' : 'Sin montar'}
            </Text>
          </View>
        ) : m.pct?.mat !== undefined || m.pct?.tasks !== undefined ? (
          <View style={styles.bars}>
            {m.pct?.mat !== undefined ? (
              <BarLine label="Material" pct={m.pct.mat} styles={styles} />
            ) : null}
            {m.pct?.tasks !== undefined ? (
              <BarLine label="Tareas" pct={m.pct.tasks} styles={styles} />
            ) : null}
          </View>
        ) : (
          <Text style={styles.cardMeta}>Sin empezar</Text>
        )}
      </PressableFeedback>
    );
  };

  return (
    <View style={styles.screen}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[
          styles.content,
          { paddingBottom: BOTTOM_BAR_SPACE + insets.bottom + spacing.lg },
        ]}
      >
        {!store.online || store.pending ? (
          <View style={styles.sync} accessibilityLiveRegion="polite">
            <MaterialIcons
              name={store.online ? 'cloud-upload' : 'cloud-off'}
              size={18}
              color={t.textSecondary}
            />
            <Text style={styles.syncText}>
              {store.online
                ? `Mandando ${store.pending} cambio${store.pending === 1 ? '' : 's'}…`
                : store.pending
                  ? `Sin conexión · ${store.pending} cambio${store.pending === 1 ? '' : 's'} se mandan al volver`
                  : 'Sin conexión · ves lo último que tenía este móvil'}
            </Text>
          </View>
        ) : null}

        {instalaciones.length ? (
          <>
            <Text style={styles.section}>Instalaciones</Text>
            {instalaciones.map(card)}
            <Text style={styles.section}>Eventos</Text>
          </>
        ) : null}
        {store.active.length === 0 ? (
          <EmptyState
            icon="construction"
            title="Aún no hay montajes"
            subtitle="Crea el primero con su material, sus equipos y sus tareas. El año que viene se duplica y listo. Lo que se queda montado una temporada (el coro), como instalación."
            accentColor={t.accentText}
          />
        ) : eventos.length ? (
          eventos.map(card)
        ) : (
          <Text style={styles.cardMeta}>Ningún evento a la vista.</Text>
        )}

        {store.archived.length ? (
          <>
            <PressableFeedback
              onPress={() => setShowArchived((v) => !v)}
              style={styles.archHead}
              accessibilityRole="button"
              accessibilityState={{ expanded: showArchived }}
            >
              <PressableFeedback.Highlight />
              <Text style={styles.archText}>
                Archivados ({store.archived.length})
              </Text>
              <MaterialIcons
                name={showArchived ? 'expand-less' : 'expand-more'}
                size={22}
                color={t.textSecondary}
              />
            </PressableFeedback>
            {showArchived ? store.archived.map(card) : null}
          </>
        ) : null}
      </ScrollView>

      <BottomBar
        items={[
          {
            key: 'new',
            icon: 'add',
            label: 'Nuevo montaje',
            primary: true,
            showLabel: true,
            live: true,
            onPress: () => setForm({}),
          },
          {
            key: 'lock',
            icon: 'lock',
            label: 'Cerrar con llave en este móvil',
            pin: true,
            live: true,
            onPress: () =>
              void confirmAsync({
                title: '¿Cerrar el área técnica?',
                message:
                  'En este móvil se volverá a pedir la contraseña para entrar.',
                confirmLabel: 'Cerrar',
              }).then((ok) => ok && keys.forget('tecnico')),
          },
        ]}
      />

      <MontajeFormSheet
        visible={!!form}
        onClose={() => setForm(null)}
        initialFrom={form?.from}
        onSubmit={(v) => {
          const id = store.create(
            {
              title: v.title,
              date: v.date,
              place: v.place,
              kind: v.kind,
              lugar: v.lugar,
              hasta: v.hasta,
            },
            v.from,
          );
          setForm(null);
          h.success();
          open(id);
        }}
      />
      <ContextMenuSheet
        visible={!!menuFor}
        onClose={() => setMenuFor(null)}
        title={menuFor?.title}
        actions={menuActions}
      />
    </View>
  );
}

function BarLine({
  label,
  pct,
  styles,
}: {
  label: string;
  pct: number;
  styles: ReturnType<typeof createStyles>;
}) {
  return (
    <View style={styles.barLine}>
      <Text style={styles.barLabel}>{label}</Text>
      <ProgressBar
        pct={pct}
        tone={pct >= 1 ? 'success' : 'accent'}
        style={styles.flex}
      />
      <Text style={styles.barPct}>{pctLabel(pct)}</Text>
    </View>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.background },
    content: {
      padding: spacing.md,
      gap: spacing.sm,
      width: '100%',
      maxWidth: 720,
      alignSelf: 'center',
    },
    flex: { flex: 1 },
    sync: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingVertical: spacing.sm,
    },
    syncText: { ...typography.caption, color: t.textSecondary, flex: 1 },
    card: {
      backgroundColor: t.card,
      borderRadius: radii.lg,
      padding: spacing.md,
      gap: spacing.xs,
      minHeight: TouchTarget.live,
      overflow: 'hidden',
    },
    kicker: { ...typography.sectionLabel, color: t.accentText },
    cardHead: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
    },
    cardTitle: { ...typography.h3, color: t.text, flex: 1 },
    cardMeta: { ...typography.caption, color: t.textMuted },
    section: {
      ...typography.sectionLabel,
      color: t.textSecondary,
      marginTop: spacing.sm,
    },
    estadoLine: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    estadoOn: { color: t.success, fontWeight: '600' },
    bars: { gap: spacing.xs, marginTop: spacing.xs },
    barLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    barLabel: {
      ...typography.caption,
      color: t.textSecondary,
      width: 64,
    },
    barPct: {
      ...typography.caption,
      color: t.text,
      fontWeight: '600',
      width: 44,
      textAlign: 'right',
      fontVariant: ['tabular-nums'],
    },
    archHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      minHeight: TouchTarget.min,
      marginTop: spacing.md,
      paddingHorizontal: spacing.xs,
      borderRadius: radii.sm,
      overflow: 'hidden',
    },
    archText: { ...typography.button, color: t.textSecondary },
  });
