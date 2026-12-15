/**
 * Un repertorio (`03-diseno-y-flujos.md` §4.3): cada canción con su tono,
 * cejilla y notas del día, las pausas («homilía», «presentación de la
 * hucha») y la duración total. Abajo, **▶ Empezar** (yo solo, pasando
 * canciones) y **Editar** (la pantalla de la selección de siempre); en el
 * «⋯», duplicar, renombrar y borrar.
 *
 * Al lado de cada título, **quién empieza y quién tiene solo** (🎺 delante,
 * 🎸 detrás, `utils/songLeads.ts`): sale de la canción (su `.cho` y sus
 * apuntes), como en el Atril.
 *
 * Dos cosas distintas (`12-playlists-y-eventos.md` §2, D-24):
 *
 *  - **Repertorio de un evento** (`songs/packs`): de solo lectura. Al
 *    empezarlo se usa una copia de trabajo con el tono del día (no sale en
 *    tus playlists). «Dirigir» es el directo DEL EVENTO si es de la edición
 *    de ahora (con su código); si es de un año anterior, un directo tuyo.
 *    Para cambiar canciones: «Guardar copia como playlist».
 *  - **Playlist** (tuya): se edita, se le añaden canciones y «Dirigir» abre
 *    SIEMPRE un directo tuyo, nunca el del evento.
 */
import React, { useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, TextInput, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { PressableFeedback } from 'heroui-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import BottomBar, { BOTTOM_BAR_SPACE } from '@/components/ui/BottomBar';
import EmptyState from '@/components/ui/EmptyState';
import ContextMenuSheet, {
  type ContextMenuAction,
} from '@/components/ContextMenuSheet';
import { useListVocab } from '@/hooks/useListVocab';
import { displayListName } from '@/utils/vocab';
import { confirmAsync } from '@/utils/confirmDialog';
import { useTheme } from '@/hooks/useTheme';
import { useRepertorios } from '@/hooks/useRepertorios';
import { useOpenRepertorio } from '@/hooks/useOpenRepertorio';
import { useSongLeads } from '@/hooks/useSongLeads';
import { introMarks, leadsA11y, soloMarks } from '@/utils/songLeads';
import { useRowVoicing } from '@/hooks/useRowVoicing';
import VoicingLine from '@/components/song-detail/VoicingLine';
import { useLive } from '@/contexts/LiveContext';
import LiveStartSheet from '@/components/live/LiveStartSheet';
import EventLeadSheet from '@/components/live/EventLeadSheet';
import { MaterialIcons } from '@/components/ui/icons';
import { openCantoral, openSongSearch } from '@/utils/cantoralNavigation';
import {
  editionLabel,
  findEdition,
  isBreak,
  isEventCopy,
  isSong,
  semitonesBetween,
  type Repertorio,
} from '@/services/repertorios';
import { useEventos } from '@/hooks/useEventos';
import { useCantoralConfig } from '@/hooks/useCantoralConfig';
import { hasEventLead } from '@/services/live/eventLead';
import { isoDateLocal, targetSunday } from '@/utils/liturgicalDay';
import { h } from '@/utils/haptics';
import {
  repertorioDurationLabel,
  shortDate,
} from '@/components/home/HomeSections';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';

export default function RepertorioScreen() {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const reps = useRepertorios();
  const v = useListVocab();
  const found = reps.byId(typeof id === 'string' ? id : undefined);
  // La copia de trabajo de un repertorio de evento se enseña como el
  // repertorio (lo de tocar va igual: `activate` reutiliza la copia).
  const rep =
    found && isEventCopy(found)
      ? (reps.byId(`pack:${found.source?.ref}`) ?? found)
      : found;
  const isEvent = !!rep && (!!rep.readOnly || isEventCopy(rep));
  const eventos = useEventos();
  const config = useCantoralConfig();
  const edition = rep && isEvent ? findEdition(eventos.groups, rep.id) : null;
  // ¿Es de la edición de ahora (la de la config)? Entonces su directo es el
  // del evento.
  const ofCurrentEdition =
    !!rep && !!eventos.current?.repertorios.some((r) => r.id === rep.id);
  const event = config.event;
  const eventLeadable =
    ofCurrentEdition && !!event?.liveKey && hasEventLead(event);
  const [menu, setMenu] = useState(false);
  const [directing, setDirecting] = useState<Repertorio | null>(null);
  const [leadingEvent, setLeadingEvent] = useState(false);
  const live = useLive();
  const [renaming, setRenaming] = useState<string | null>(null);
  const leads = useSongLeads(rep?.items.filter(isSong));
  // El tono de cada una como lo ve este aparato («SOL · C/3 · +5»).
  const voicings = useRowVoicing(
    rep?.items.filter(isSong).map((it) => {
      const song = reps.findSong(it);
      return {
        filename: it.filename,
        category: it.category,
        key: song?.key ?? it.key ?? '',
        capo: song?.capo,
        // Un tono del día escrito («Am» en un bloque) cuenta como transporte.
        transpose:
          it.transpose ??
          (it.key && song?.key ? semitonesBetween(song.key, it.key) : 0),
        capoOverride: it.capo ?? null,
        parts: it.parts,
      };
    }),
  );

  const duration = rep ? reps.durationOf(rep) : null;
  // Número de canción de cada elemento (las pausas no cuentan).
  const songNumbers: number[] = [];
  {
    let n = 0;
    for (const it of rep?.items ?? []) songNumbers.push(isBreak(it) ? -1 : n++);
  }

  /** Abre la canción `index` (de las canciones) con el repertorio activo. */
  const openRep = useOpenRepertorio();
  const start = (fromSong = 0) => {
    if (rep) openRep(rep, fromSong);
  };

  const edit = () => {
    if (!rep) return;
    reps.activate(rep);
    openCantoral('SelectedSongs');
  };

  /** Esta playlist pasa a recibir el «+» y se abre el buscador. */
  const addSongs = () => {
    if (!rep || isEvent) return;
    h.tap();
    reps.activate(rep);
    openSongSearch();
  };

  /** Rellenarla con los cantos del domingo que viene. */
  const sundaySongs = () => {
    if (!rep || isEvent) return;
    h.tap();
    reps.activate(rep);
    openCantoral('SundaySongs', { fecha: targetSunday(isoDateLocal()) });
  };

  const direct = () => {
    if (!rep) return;
    if (isEvent && eventLeadable) {
      setLeadingEvent(true);
      return;
    }
    setDirecting(reps.activate(rep));
  };

  if (!rep) {
    return (
      <View style={[styles.container, styles.centered]}>
        <Stack.Screen options={{ title: v.One }} />
        <EmptyState
          icon="queue-music"
          title="No lo encontramos"
          subtitle={`Puede que se haya borrado. Vuelve a ${v.Many}.`}
        />
      </View>
    );
  }

  const menuActions: ContextMenuAction[] = [
    {
      key: 'duplicate',
      label: isEvent ? 'Guardar copia como playlist' : 'Duplicar',
      icon: 'content-copy',
      onPress: () => {
        const copy = reps.duplicate(rep);
        router.replace({
          pathname: '/cancionero/repertorio',
          params: { id: copy.id },
        });
      },
    },
    ...(isEvent
      ? []
      : [
          {
            key: 'rename',
            label: 'Renombrar',
            icon: 'edit' as const,
            onPress: () => setRenaming(rep.name),
          },
          {
            key: 'delete',
            label: 'Borrar',
            icon: 'delete-outline' as const,
            destructive: true,
            onPress: async () => {
              // En web también se pregunta (antes se borraba sin aviso).
              const ok = await confirmAsync({
                title: `¿Borrar «${displayListName(rep.name, v)}»?`,
                message: 'No se puede deshacer.',
                confirmLabel: 'Borrar',
                destructive: true,
              });
              if (!ok) return;
              reps.remove(rep.id);
              router.back();
            },
          },
        ]),
  ];

  const songCount = rep.items.filter(isSong).length;
  const meta = [
    rep.date ? shortDate(rep.date) : null,
    rep.start ?? null,
    isEvent
      ? edition
        ? editionLabel(edition.group, edition.edition)
        : (rep.event ?? null)
      : (rep.choir?.name ?? rep.event ?? null),
    songCount === 1 ? '1 canción' : `${songCount} canciones`,
    duration && duration.seconds > 0
      ? `${duration.unknownSongs ? '~' : ''}${repertorioDurationLabel(duration.seconds)}`
      : null,
    rep.targetMinutes ? `previsto ${rep.targetMinutes} min` : null,
  ].filter(Boolean);

  return (
    <View style={styles.container}>
      <Stack.Screen
        options={{
          title: isEvent ? 'Repertorio' : v.One,
        }}
      />
      <FlatList
        data={rep.items}
        keyExtractor={(it, i) => (isBreak(it) ? `b${i}` : `${it.filename}${i}`)}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{
          padding: spacing.md,
          paddingBottom: BOTTOM_BAR_SPACE + insets.bottom + spacing.lg,
        }}
        ListHeaderComponent={
          <View style={styles.head}>
            {renaming !== null ? (
              <TextInput
                autoFocus
                value={renaming}
                onChangeText={setRenaming}
                onSubmitEditing={() => {
                  // Un nombre vacío no borra el que había.
                  const name = renaming.trim();
                  if (name) reps.rename(rep.id, name);
                  setRenaming(null);
                }}
                onBlur={() => setRenaming(null)}
                style={styles.renameInput}
                returnKeyType="done"
                accessibilityLabel="Nuevo nombre"
              />
            ) : (
              <Text style={styles.title} accessibilityRole="header">
                {displayListName(rep.name, v)}
              </Text>
            )}
            <Text style={styles.meta}>{meta.join(' · ')}</Text>
            {isEvent ? (
              <Text style={styles.readOnly}>
                {ofCurrentEdition && event?.liveKey
                  ? 'Repertorio del evento: «Dirigir» abre el directo del evento. '
                  : 'Repertorio de un evento: se toca tal cual. '}
                Lo que cambies de tono se queda en este aparato; para cambiar
                canciones, guarda una copia como playlist.
              </Text>
            ) : null}
            {isEvent && edition ? (
              <PressableFeedback
                onPress={() => openCantoral('Evento', { id: edition.group.id })}
                style={styles.eventLink}
                accessibilityRole="button"
                accessibilityLabel={`Ver todo ${edition.group.title}`}
              >
                <PressableFeedback.Highlight />
                <Text style={styles.eventLinkText}>
                  Ver todo {edition.group.title} ›
                </Text>
              </PressableFeedback>
            ) : null}
          </View>
        }
        renderItem={({ item, index: itemIndex }) => {
          if (isBreak(item)) {
            return (
              <View style={styles.breakRow} accessibilityRole="text">
                <View style={styles.breakLine} />
                <Text style={styles.breakText}>
                  {item.title}
                  {item.minutes ? ` · ${item.minutes} min` : ''}
                </Text>
                <View style={styles.breakLine} />
              </View>
            );
          }
          const index = songNumbers[itemIndex];
          const song = reps.findSong(item);
          const title = song?.title ?? item.title ?? item.filename;
          const vo = voicings.get(item.filename);
          const l = leads.get(item.filename);
          const intro = introMarks(l);
          const solo = soloMarks(l);
          return (
            <PressableFeedback
              onPress={() => start(index)}
              style={styles.songRow}
              accessibilityRole="button"
              accessibilityLabel={`${index + 1}. ${title}${vo ? `, ${vo.label}` : ''}${l ? `, ${leadsA11y(l)}` : ''}`}
            >
              <PressableFeedback.Highlight />
              <Text style={styles.num}>{index + 1}</Text>
              <View style={styles.flex}>
                <Text
                  style={[styles.songTitle, !song && styles.missing]}
                  numberOfLines={2}
                >
                  {title.replace(/^\d+\.\s*/, '')}
                </Text>
                <VoicingLine intro={intro} tokens={vo?.tokens} solo={solo} />
                {item.notes || !song ? (
                  <Text style={styles.notes} numberOfLines={2}>
                    {!song ? 'No está en tu cantoral · ' : ''}
                    {item.notes ?? ''}
                  </Text>
                ) : null}
              </View>
            </PressableFeedback>
          );
        }}
        ListEmptyComponent={
          isEvent ? (
            <EmptyState icon="library-music" title="Repertorio vacío" />
          ) : (
            <View>
              <EmptyState
                icon="library-add"
                title={v.empty}
                subtitle="Busca canciones y añádelas con «+», o empieza por los cantos del domingo."
                actionLabel="Buscar canciones"
                onAction={addSongs}
              />
              <PressableFeedback
                onPress={sundaySongs}
                style={styles.addRow}
                accessibilityRole="button"
                accessibilityLabel="Rellenarla con los cantos del domingo"
              >
                <PressableFeedback.Highlight />
                <MaterialIcons name="event" size={22} color={t.accentText} />
                <Text style={styles.addText}>Cantos del domingo</Text>
              </PressableFeedback>
            </View>
          )
        }
        ListFooterComponent={
          !isEvent && rep.items.length ? (
            <PressableFeedback
              onPress={addSongs}
              style={styles.addRow}
              accessibilityRole="button"
              accessibilityLabel={`Añadir canciones a «${displayListName(rep.name, v)}»`}
            >
              <PressableFeedback.Highlight />
              <MaterialIcons name="add" size={22} color={t.accentText} />
              <Text style={styles.addText}>Añadir canciones</Text>
            </PressableFeedback>
          ) : undefined
        }
      />
      <BottomBar
        items={[
          {
            key: 'start',
            icon: 'play-arrow',
            label: 'Empezar',
            primary: true,
            showLabel: true,
            disabled: !rep.items.some(isSong),
            onPress: () => start(0),
          },
          ...(live.role === 'off'
            ? [
                {
                  key: 'direct',
                  icon: 'sensors' as const,
                  label: 'Dirigir',
                  showLabel: true,
                  disabled: !rep.items.some(isSong),
                  onPress: direct,
                },
              ]
            : []),
          ...(isEvent
            ? []
            : [
                {
                  key: 'edit',
                  icon: 'edit' as const,
                  label: 'Editar',
                  showLabel: true,
                  onPress: edit,
                },
              ]),
          {
            key: 'more',
            icon: 'more-horiz',
            label: 'Más opciones',
            // Fijo al final: con cuatro botones en un móvil estrecho la tira
            // se desplaza y el «⋯» se quedaba fuera de la pantalla.
            pin: true,
            onPress: () => setMenu(true),
          },
        ]}
      />
      <LiveStartSheet
        visible={!!directing}
        onClose={() => setDirecting(null)}
        repertorio={directing}
        // Solo un repertorio de la edición de ahora va por la clave del
        // evento (si el evento no tiene código para dirigir: panel viejo).
        // Una playlist o un año anterior abren SIEMPRE un directo tuyo.
        eventBlock={isEvent && ofCurrentEdition}
        onStarted={() => start(0)}
      />
      {eventLeadable && event?.liveKey ? (
        <EventLeadSheet
          visible={leadingEvent}
          onClose={() => setLeadingEvent(false)}
          event={{ ...event, liveKey: event.liveKey }}
          blocks={eventos.current?.repertorios ?? []}
          preselect={rep}
        />
      ) : null}
      <ContextMenuSheet
        visible={menu}
        onClose={() => setMenu(false)}
        title={displayListName(rep.name, v)}
        actions={menuActions}
      />
    </View>
  );
}

/** Para que la ruta pueda reutilizar el tipo en tests. */
export type { Repertorio };

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: t.background },
    centered: { justifyContent: 'center' },
    flex: { flex: 1 },
    head: { marginBottom: spacing.md },
    title: { ...typography.h1, color: t.text },
    renameInput: {
      ...typography.h1,
      color: t.text,
      borderBottomWidth: 1,
      borderBottomColor: t.accent,
      paddingVertical: spacing.xs,
    },
    meta: { ...typography.subhead, color: t.textSecondary, marginTop: 4 },
    readOnly: {
      ...typography.caption,
      color: t.textMuted,
      marginTop: spacing.sm,
    },
    eventLink: {
      alignSelf: 'flex-start',
      minHeight: TouchTarget.min,
      justifyContent: 'center',
      borderRadius: radii.md,
      overflow: 'hidden',
    },
    eventLinkText: {
      ...typography.subhead,
      color: t.accentText,
      fontWeight: '600',
    },
    addRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.sm,
      minHeight: TouchTarget.min,
      marginTop: spacing.sm,
      borderRadius: radii.pillFull,
      backgroundColor: t.accentSoft,
      overflow: 'hidden',
    },
    addText: {
      ...typography.button,
      color: t.accentText,
    },
    songRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      minHeight: TouchTarget.min + spacing.md,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      backgroundColor: t.card,
      borderRadius: radii.md,
      marginBottom: spacing.xs,
      overflow: 'hidden',
    },
    num: {
      ...typography.title,
      color: t.accentText,
      minWidth: 22,
      textAlign: 'right',
      fontVariant: ['tabular-nums'],
    },
    songTitle: { ...typography.body, fontWeight: '600', color: t.text },
    missing: { color: t.textMuted },
    notes: { ...typography.caption, color: t.textSecondary, marginTop: 2 },
    breakRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingVertical: spacing.sm,
    },
    breakLine: {
      flex: 1,
      height: StyleSheet.hairlineWidth,
      backgroundColor: t.separator,
    },
    breakText: {
      ...typography.caption,
      color: t.textMuted,
      fontStyle: 'italic',
    },
  });
