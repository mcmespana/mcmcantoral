/**
 * Un evento (`12-playlists-y-eventos.md` §5): **Evento → año → repertorios**.
 *
 *     Villancicos Solidarios
 *     Coro Consolación Castellón
 *     2026 · Cuatro Esquinas            AHORA
 *       Ensayo 1 - Parte 1   15 canciones · 38 min
 *     2025 · Edificio Hucha · 11 ▸       (plegado: el archivo)
 *
 * La edición de ahora (la de `songs/cantoralConfig`) o, si no, la más nueva,
 * sale abierta; las anteriores, plegadas. Los repertorios los publica el
 * cantoral (admin, 🎼 Packs): aquí se tocan, se dirigen o se copian a una
 * playlist, pero no se editan.
 */
import React, { useMemo, useState } from 'react';
import { SectionList, StyleSheet, Text, View } from 'react-native';
import { ObserveInteractiveMarker } from 'expo-observe';
import { Stack, useLocalSearchParams } from 'expo-router';
import { PressableFeedback } from 'heroui-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@/components/ui/icons';
import EmptyState from '@/components/ui/EmptyState';
import { useTheme } from '@/hooks/useTheme';
import {
  listWidthStyle,
  useResponsiveLayout,
} from '@/hooks/useResponsiveLayout';
import { useRepertorios } from '@/hooks/useRepertorios';
import { useEventos } from '@/hooks/useEventos';
import { openCantoral } from '@/utils/cantoralNavigation';
import { repertorioMeta, shortDate } from '@/utils/repertorioMeta';
import type { EventEdition, Repertorio } from '@/services/repertorios';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { h } from '@/utils/haptics';

type Row =
  | { kind: 'rep'; rep: Repertorio }
  | { kind: 'empty'; year: number | null };

interface Section {
  key: string;
  edition: EventEdition;
  current: boolean;
  open: boolean;
  data: Row[];
}

/** «2026 · Cuatro Esquinas · sáb 19 dic». */
export function editionHeading(e: EventEdition): string {
  return [e.year ? String(e.year) : 'Sin año', e.place, shortDate(e.date)]
    .filter(Boolean)
    .join(' · ');
}

export default function EventoScreen() {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const insets = useSafeAreaInsets();
  const layout = useResponsiveLayout();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const reps = useRepertorios();
  const { groups, current } = useEventos();
  const group = groups.find((g) => g.id === id);
  const currentYear =
    current?.eventId === group?.id ? current?.year : undefined;
  // Lo que el usuario ha abierto o plegado a mano (por año).
  const [toggled, setToggled] = useState<Record<string, boolean>>({});

  const sections = useMemo<Section[]>(() => {
    if (!group) return [];
    const openYear =
      currentYear !== undefined
        ? currentYear
        : (group.editions[0]?.year ?? null);
    return group.editions.map((edition) => {
      const key = String(edition.year);
      const isCurrent =
        currentYear !== undefined && edition.year === currentYear;
      const open = toggled[key] ?? edition.year === openYear;
      const data: Row[] = !open
        ? []
        : edition.repertorios.length
          ? edition.repertorios.map((rep) => ({ kind: 'rep', rep }))
          : [{ kind: 'empty', year: edition.year }];
      return { key, edition, current: isCurrent, open, data };
    });
  }, [group, currentYear, toggled]);

  if (!group) {
    return (
      <View style={[styles.container, styles.centered]}>
        <Stack.Screen options={{ title: 'Evento' }} />
        <EmptyState
          icon="event"
          title="No encontramos este evento"
          subtitle="Puede que aún no haya ningún repertorio publicado."
        />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ title: 'Evento' }} />
      <SectionList
        sections={sections}
        keyExtractor={(row, i) =>
          row.kind === 'rep' ? row.rep.id : `empty-${row.year}-${i}`
        }
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{
          ...listWidthStyle(layout),
          padding: spacing.md,
          paddingBottom: insets.bottom + spacing.xl,
        }}
        stickySectionHeadersEnabled={false}
        ListHeaderComponent={
          <View style={styles.head}>
            <Text style={styles.title} accessibilityRole="header">
              {group.title}
            </Text>
            {group.choir ? (
              <View style={styles.choirLine}>
                <MaterialIcons
                  name="groups"
                  size={18}
                  color={t.textSecondary}
                />
                <Text style={styles.choir}>{group.choir.name}</Text>
              </View>
            ) : null}
            <Text style={styles.help}>
              Toca uno para abrirlo. Si le cambias canciones, el cambio se
              guarda solo y se queda en este dispositivo.
            </Text>
          </View>
        }
        renderSectionHeader={({ section }) => {
          const s = section as Section;
          const n = s.edition.repertorios.length;
          return (
            <PressableFeedback
              onPress={() => {
                h.select();
                setToggled((prev) => ({ ...prev, [s.key]: !s.open }));
              }}
              style={styles.sectionHead}
              accessibilityRole="button"
              accessibilityState={{ expanded: s.open }}
              accessibilityLabel={`${editionHeading(s.edition)}, ${n} ${n === 1 ? 'repertorio' : 'repertorios'}${s.current ? ', la de ahora' : ''}`}
            >
              <PressableFeedback.Highlight />
              <Text style={styles.sectionLabel} numberOfLines={1}>
                {editionHeading(s.edition)}
              </Text>
              {s.current ? <Text style={styles.badge}>Ahora</Text> : null}
              {!s.open ? <Text style={styles.count}>{n}</Text> : null}
              <MaterialIcons
                name={s.open ? 'expand-less' : 'expand-more'}
                size={22}
                color={t.textMuted}
              />
            </PressableFeedback>
          );
        }}
        renderItem={({ item: row, index, section }) => {
          if (row.kind === 'empty') {
            return (
              <View style={[styles.row, styles.first, styles.last]}>
                <View style={styles.emptyBody}>
                  <Text style={styles.rowMeta}>
                    Aún no hay repertorios{row.year ? ` de ${row.year}` : ''}.
                    Se preparan en el admin del cantoral (🎼 Packs) y salen aquí
                    solos.
                  </Text>
                </View>
              </View>
            );
          }
          const rep = row.rep;
          const last = index === section.data.length - 1;
          // Con lo tuyo: lo que se ha quitado tampoco cuenta aquí.
          const mine = reps.working(rep);
          const d = reps.durationOf(mine);
          const meta = repertorioMeta(mine, d.seconds, d.unknownSongs);
          const when = [rep.date ? shortDate(rep.date) : null, rep.start]
            .filter(Boolean)
            .join(' · ');
          return (
            <PressableFeedback
              onPress={() => openCantoral('Repertorio', { id: rep.id })}
              style={[
                styles.row,
                index === 0 && styles.first,
                last && styles.last,
              ]}
              accessibilityRole="button"
              accessibilityLabel={`${rep.name}, ${meta}`}
            >
              <PressableFeedback.Highlight />
              <MaterialIcons name="library-music" size={22} color={t.icon} />
              <View style={[styles.rowBody, !last && styles.divider]}>
                <View style={styles.flex}>
                  <Text style={styles.rowTitle} numberOfLines={1}>
                    {rep.name}
                  </Text>
                  <Text style={styles.rowMeta} numberOfLines={1}>
                    {when ? `${when} · ` : ''}
                    {meta}
                  </Text>
                </View>
                <MaterialIcons
                  name="chevron-right"
                  size={20}
                  color={t.textMuted}
                />
              </View>
            </PressableFeedback>
          );
        }}
      />
      <ObserveInteractiveMarker />
    </View>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: t.background },
    centered: { justifyContent: 'center' },
    flex: { flex: 1 },
    head: { marginBottom: spacing.sm },
    title: { ...typography.h1, color: t.text },
    choirLine: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      marginTop: spacing.xs,
    },
    choir: { ...typography.subhead, color: t.textSecondary, fontWeight: '600' },
    help: { ...typography.caption, color: t.textMuted, marginTop: spacing.sm },
    sectionHead: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      minHeight: TouchTarget.min,
      marginTop: spacing.md,
      paddingHorizontal: spacing.xs,
      borderRadius: radii.md,
      overflow: 'hidden',
    },
    sectionLabel: {
      ...typography.sectionLabel,
      color: t.textSecondary,
      flex: 1,
    },
    badge: { ...typography.caption, fontWeight: '600', color: t.accentText },
    count: {
      ...typography.caption,
      color: t.textMuted,
      fontVariant: ['tabular-nums'],
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      paddingLeft: spacing.md,
      backgroundColor: t.card,
      minHeight: TouchTarget.min + spacing.md,
      overflow: 'hidden',
    },
    first: {
      borderTopLeftRadius: radii.lg,
      borderTopRightRadius: radii.lg,
    },
    last: {
      borderBottomLeftRadius: radii.lg,
      borderBottomRightRadius: radii.lg,
    },
    rowBody: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingVertical: spacing.sm + 2,
      paddingRight: spacing.md,
    },
    emptyBody: {
      flex: 1,
      paddingVertical: spacing.md,
      paddingRight: spacing.md,
    },
    divider: {
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: t.separator,
    },
    rowTitle: { ...typography.body, fontWeight: '600', color: t.text },
    rowMeta: { ...typography.caption, color: t.textMuted, marginTop: 2 },
  });
