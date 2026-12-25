/**
 * Playlists y eventos (`12-playlists-y-eventos.md` §5): arriba **tus
 * playlists** (la que recibe el «+», primero) y abajo los **eventos** (cada
 * uno abre sus años y sus repertorios, `EventoScreen`). Las copias de
 * trabajo de los repertorios de evento no salen: son un detalle interno.
 * Crear una nueva está en la barra de abajo (un toque).
 */
import React, { useMemo, useState } from 'react';
import { SectionList, StyleSheet, Text, View } from 'react-native';
import { Stack } from 'expo-router';
import { PressableFeedback } from 'heroui-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@/components/ui/icons';
import BottomBar, { BOTTOM_BAR_SPACE } from '@/components/ui/BottomBar';
import EmptyState from '@/components/ui/EmptyState';
import { useListVocab } from '@/hooks/useListVocab';
import { displayListName } from '@/utils/vocab';
import { useTheme } from '@/hooks/useTheme';
import {
  listWidthStyle,
  useResponsiveLayout,
} from '@/hooks/useResponsiveLayout';
import { useRepertorios } from '@/hooks/useRepertorios';
import { openCantoral } from '@/utils/cantoralNavigation';
import { repertorioMeta, shortDate } from '@/utils/repertorioMeta';
import {
  isPlaylist,
  type EventGroup,
  type Repertorio,
} from '@/services/repertorios';
import { useEventos } from '@/hooks/useEventos';
import ImportSheet from '@/components/playlist/ImportSheet';
import NewPlaylistSheet from '@/components/playlist/NewPlaylistSheet';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { h } from '@/utils/haptics';

type Row =
  | { kind: 'playlist'; rep: Repertorio }
  | { kind: 'event'; group: EventGroup };

interface Section {
  title: string;
  data: Row[];
}

/** «2026 · 1 repertorio» / «3 años» de un evento. */
export function eventRowMeta(
  g: EventGroup,
  currentYear?: number | null,
): string {
  const newest = g.editions[0];
  const shown =
    g.editions.find((e) => e.year === currentYear) ?? newest ?? null;
  const n = shown?.repertorios.length ?? 0;
  const parts = [
    shown?.year ? String(shown.year) : null,
    `${n} ${n === 1 ? 'repertorio' : 'repertorios'}`,
  ].filter(Boolean);
  const older = g.editions.filter((e) => e !== shown && e.year).length;
  if (older)
    parts.push(`${older} ${older === 1 ? 'año anterior' : 'años anteriores'}`);
  return parts.join(' · ');
}

export default function RepertoriosScreen() {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const insets = useSafeAreaInsets();
  const layout = useResponsiveLayout();
  const reps = useRepertorios();
  const v = useListVocab();
  const eventos = useEventos();
  const [creating, setCreating] = useState(false);
  const [importing, setImporting] = useState(false);
  const targetId = reps.playlistId;

  const sections = useMemo<Section[]>(() => {
    const playlists = reps.list.filter(isPlaylist);
    const target = playlists.find((r) => r.id === targetId);
    const mine = target
      ? [target, ...playlists.filter((r) => r.id !== target.id)]
      : playlists;
    const out: Section[] = [
      { title: v.yours, data: mine.map((rep) => ({ kind: 'playlist', rep })) },
    ];
    if (eventos.groups.length) {
      out.push({
        title: 'Eventos',
        data: eventos.groups.map((group) => ({ kind: 'event', group })),
      });
    }
    return out;
  }, [reps.list, targetId, eventos.groups, v.yours]);

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ title: v.Many }} />
      <SectionList
        sections={sections}
        keyExtractor={(r) =>
          r.kind === 'playlist' ? r.rep.id : `e:${r.group.id}`
        }
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{
          ...listWidthStyle(layout),
          padding: spacing.md,
          paddingBottom: BOTTOM_BAR_SPACE + insets.bottom + spacing.lg,
        }}
        stickySectionHeadersEnabled={false}
        renderSectionHeader={({ section }) => (
          <Text style={styles.sectionLabel} accessibilityRole="header">
            {section.title}
          </Text>
        )}
        renderItem={({ item: row, index, section }) => {
          const last = index === section.data.length - 1;
          if (row.kind === 'event') {
            const g = row.group;
            const current = eventos.current?.eventId === g.id;
            return (
              <PressableFeedback
                onPress={() => openCantoral('Evento', { id: g.id })}
                style={[
                  styles.row,
                  index === 0 && styles.first,
                  last && styles.last,
                ]}
                accessibilityRole="button"
                accessibilityLabel={`Evento ${g.title}${g.choir ? `, de ${g.choir.name}` : ''}`}
              >
                <PressableFeedback.Highlight />
                <MaterialIcons
                  name="event"
                  size={22}
                  color={current ? t.accentText : t.icon}
                />
                <View style={[styles.rowBody, !last && styles.divider]}>
                  <View style={styles.flex}>
                    <Text style={styles.rowTitle} numberOfLines={2}>
                      {g.title}
                    </Text>
                    <Text style={styles.rowMeta} numberOfLines={1}>
                      {[
                        g.choir?.name,
                        eventRowMeta(
                          g,
                          current ? eventos.current?.year : undefined,
                        ),
                      ]
                        .filter(Boolean)
                        .join(' · ')}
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
          }
          const item = row.rep;
          const d = reps.durationOf(item);
          const active = item.id === targetId;
          return (
            <PressableFeedback
              onPress={() => openCantoral('Repertorio', { id: item.id })}
              style={[
                styles.row,
                index === 0 && styles.first,
                last && styles.last,
              ]}
              accessibilityRole="button"
              accessibilityLabel={`${displayListName(item.name, v)}${active ? ', la que estás usando: lo que añades va aquí' : ''}`}
            >
              <PressableFeedback.Highlight />
              <MaterialIcons
                name="queue-music"
                size={22}
                color={active ? t.accentText : t.icon}
              />
              <View style={[styles.rowBody, !last && styles.divider]}>
                <View style={styles.flex}>
                  <Text style={styles.rowTitle} numberOfLines={2}>
                    {displayListName(item.name, v)}
                  </Text>
                  <Text style={styles.rowMeta} numberOfLines={1}>
                    {item.date ? `${shortDate(item.date)} · ` : ''}
                    {repertorioMeta(item, d.seconds, d.unknownSongs)}
                  </Text>
                </View>
                {active ? <Text style={styles.badge}>En uso</Text> : null}
                <MaterialIcons
                  name="chevron-right"
                  size={20}
                  color={t.textMuted}
                />
              </View>
            </PressableFeedback>
          );
        }}
        ListEmptyComponent={
          <EmptyState
            icon="queue-music"
            title={`Sin ${v.many}`}
            subtitle="Crea una para la misa, el ensayo o el directo."
          />
        }
      />
      <NewPlaylistSheet visible={creating} onClose={() => setCreating(false)} />
      <ImportSheet visible={importing} onClose={() => setImporting(false)} />
      <BottomBar
        items={[
          {
            key: 'new',
            icon: 'add',
            label: v.newOne,
            primary: true,
            grow: false,
            showLabel: true,
            onPress: () => {
              h.tap();
              setCreating(true);
            },
          },
          {
            key: 'import',
            icon: 'file-download',
            label: 'Traer',
            showLabel: true,
            onPress: () => setImporting(true),
          },
        ]}
      />
    </View>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: t.background },
    flex: { flex: 1 },
    sectionLabel: {
      ...typography.sectionLabel,
      color: t.textSecondary,
      marginTop: spacing.lg,
      marginBottom: spacing.sm,
      marginLeft: spacing.xs,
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
    divider: {
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: t.separator,
    },
    rowTitle: { ...typography.body, fontWeight: '600', color: t.text },
    rowMeta: { ...typography.caption, color: t.textMuted, marginTop: 2 },
    // En minúscula y sin cápsula: la fila ya lleva el icono en ámbar.
    badge: {
      ...typography.footnote,
      fontWeight: '600',
      color: t.accentText,
    },
  });
