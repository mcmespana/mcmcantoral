/**
 * Una playlist o un repertorio: **la única pantalla** para verla, cambiarla,
 * compartirla y empezarla (`15-flujos-playlists-y-directo.md` §4).
 *
 * Arriba, su nombre, dónde está («En Coro X · al día») y tres botones con su
 * nombre: **Añadir**, **Editar** y **Compartir**. Abajo, **▶ Empezar** (yo
 * solo, pasando canciones) y **Dirigir**. «Editar» no lleva a otro sitio: las
 * filas de esta misma lista pasan a poderse arrastrar y quitar.
 *
 * **No hay «Guardar».** Cada cambio se guarda al momento y, si la lista ya
 * está en el coro o en el evento, sube sola.
 *
 * Dos cosas distintas (`12-playlists-y-eventos.md` §2, D-24):
 *
 *  - **Repertorio de un evento**: publicado, igual para todos. Se puede tocar
 *    y cambiar: se guarda en este aparato (una copia de trabajo) y quien
 *    administra puede «Guardar para todos». «Dirigir» es el directo DEL
 *    EVENTO si es de la edición de ahora; si es de otro año, uno tuyo.
 *  - **Playlist** (tuya): «Dirigir» abre SIEMPRE un directo tuyo.
 *
 * Al lado de cada título, quién empieza y quién tiene solo
 * (`utils/songLeads.ts`), y el tono como lo ve este aparato.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { FlatList, Platform, StyleSheet, View } from 'react-native';
import { ObserveInteractiveMarker } from 'expo-observe';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useHeaderHeight } from 'expo-router/react-navigation';
import ReorderableList from 'react-native-reorderable-list';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ContextMenuSheet, {
  type ContextMenuAction,
} from '@/components/ContextMenuSheet';
import EventLeadSheet from '@/components/live/EventLeadSheet';
import LiveBanner from '@/components/live/LiveBanner';
import LiveStartSheet from '@/components/live/LiveStartSheet';
import AddSongsSheet from '@/components/playlist/AddSongsSheet';
import ShareSheet from '@/components/playlist/ShareSheet';
import SundayReadingsSheet from '@/components/playlist/SundayReadingsSheet';
import { SungLegend } from '@/components/playlist/SungDots';
import ListHeader, {
  type HeaderAction,
  type HeaderChoice,
} from '@/components/repertorio/ListHeader';
import {
  BreakRow,
  EditRow,
  SongRow,
  type SongRowInfo,
} from '@/components/repertorio/SongRows';
import BottomBar, {
  BOTTOM_BAR_SPACE,
  type BottomBarItem,
} from '@/components/ui/BottomBar';
import EmptyState from '@/components/ui/EmptyState';
import { useLive } from '@/contexts/LiveContext';
import { useCantoralConfig } from '@/hooks/useCantoralConfig';
import { useCatalogSongs } from '@/hooks/useCatalog';
import { useChoirHistory } from '@/hooks/useChoirHistory';
import { useEventPlace } from '@/hooks/useEventPlace';
import { useEventos } from '@/hooks/useEventos';
import { useListEditor } from '@/hooks/useListEditor';
import { useListSyncStatus, useWho } from '@/hooks/useListSync';
import { useListVocab } from '@/hooks/useListVocab';
import { useOpenRepertorio } from '@/hooks/useOpenRepertorio';
import { useRepertorios } from '@/hooks/useRepertorios';
import { useRowVoicing } from '@/hooks/useRowVoicing';
import { useSongLeads } from '@/hooks/useSongLeads';
import { useTheme } from '@/hooks/useTheme';
import {
  listWidthStyle,
  useResponsiveLayout,
} from '@/hooks/useResponsiveLayout';
import { hasEventLead } from '@/services/live/eventLead';
import {
  cloudState,
  editionLabel,
  findEdition,
  isBreak,
  isEventCopy,
  isSong,
  itemKeys,
  listSync,
  semitonesBetween,
  type Repertorio,
  type RepertorioItem,
  type RepertorioSongItem,
} from '@/services/repertorios';
import { catalogCategory, catalogTitle } from '@/services/catalog/titles';
import { openCantoral } from '@/utils/cantoralNavigation';
import { confirmAsync } from '@/utils/confirmDialog';
import { h } from '@/utils/haptics';
import { cloudStatus, type StatusLine } from '@/utils/listStatus';
import { isoDateLocal, targetSunday } from '@/utils/liturgicalDay';
import { repertorioDurationLabel, shortDate } from '@/utils/repertorioMeta';
import { introMarks, leadsA11y, soloMarks } from '@/utils/songLeads';
import { songTitle } from '@/utils/songTitle';
import { cleanSongTitle } from '@/utils/songUtils';
import { SUNDAY_TITLE } from '@/utils/sundaySongs';
import { displayListName } from '@/utils/vocab';
import spacing from '@/constants/spacing';

const NATIVE = Platform.OS !== 'web';

const breakText = (it: { title: string; minutes?: number }) =>
  `${it.title}${it.minutes ? ` · ${it.minutes} min` : ''}`;

export default function RepertorioScreen() {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const insets = useSafeAreaInsets();
  const layout = useResponsiveLayout();
  const headerHeight = useHeaderHeight();
  const { id, hoja } = useLocalSearchParams<{ id?: string; hoja?: string }>();
  const reps = useRepertorios();
  const v = useListVocab();
  const live = useLive();
  const who = useWho();
  const config = useCantoralConfig();
  const eventos = useEventos();
  const navidad = config.effectiveMode === 'navidad';

  const found = reps.byId(typeof id === 'string' ? id : undefined);
  const { byId, working } = reps;
  // El publicado, tanto si se abre él como su copia de trabajo.
  const pack = !found
    ? undefined
    : found.readOnly
      ? found
      : isEventCopy(found)
        ? byId(`pack:${found.source?.ref}`)
        : undefined;
  // Lo que se ve es lo que suena aquí: tu copia, si la has cambiado.
  const rep = useMemo(
    () => (pack ? working(pack) : found),
    [pack, working, found],
  );
  const isEvent = !!found && (!!pack || isEventCopy(found));
  const edition = pack ? findEdition(eventos.groups, pack.id) : null;
  const ofCurrentEdition =
    !!pack && !!eventos.current?.repertorios.some((r) => r.id === pack.id);
  const event = config.event;
  const eventLeadable =
    ofCurrentEdition && !!event?.liveKey && hasEventLead(event);

  const editor = useListEditor(rep, pack, reps);
  const place = useEventPlace(rep, pack, reps);
  const { cloud } = useListSyncStatus(rep?.id);
  const sung = useChoirHistory();
  const { data: songsData } = useCatalogSongs();

  const [editing, setEditing] = useState(false);
  const [sheet, setSheet] = useState<
    'menu' | 'add' | 'share' | 'readings' | null
  >(hoja === 'compartir' ? 'share' : null);
  const [directing, setDirecting] = useState<Repertorio | null>(null);
  const [leadingEvent, setLeadingEvent] = useState(false);

  // Al abrirla, ¿la ha cambiado alguien en el coro? Si aquí no hay cambios,
  // entra sola; si los hay, se pregunta en la cabecera.
  const linked = !isEvent && !!rep?.link ? rep.id : null;
  useEffect(() => {
    if (linked && who.deviceId) void listSync.pull(linked, who);
  }, [linked, who]);

  const songs = rep?.items.filter(isSong) ?? [];
  const leads = useSongLeads(songs);
  // El tono de cada una como lo ve este aparato («SOL · C/3 · +5»).
  const voicings = useRowVoicing(
    songs.map((it) => {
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
  const openRep = useOpenRepertorio();

  if (!rep || !found) {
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

  const name = displayListName(rep.name, v);
  const start = (fromSong?: number) => openRep(pack ?? rep, fromSong);
  const direct = () => {
    h.tap();
    if (eventLeadable) return setLeadingEvent(true);
    setDirecting(reps.activate(pack ?? rep));
  };
  const toggleEdit = (on: boolean) => {
    h.tap();
    setEditing(on);
  };
  /** Los cantos de una misa, para ESTA lista. */
  const sundaySongs = () => {
    h.tap();
    // El «+» de cada canto, también aquí.
    reps.activate(rep);
    openCantoral('SundaySongs', {
      fecha: targetSunday(isoDateLocal()),
      lista: rep.id,
    });
  };
  const remove = async () => {
    const ok = await confirmAsync({
      title: `¿Borrar «${name}»?`,
      message: rep.link
        ? 'Se borra de este dispositivo. La del coro se queda.'
        : 'No se puede deshacer.',
      confirmLabel: 'Borrar',
      destructive: true,
    });
    if (!ok) return;
    reps.remove(rep.id);
    router.back();
  };

  // ─── Las filas ─────────────────────────────────────────────────────────────

  const keys = itemKeys(rep.items);
  // Con un `for`, no con `++` dentro de un `map`: eso dejaba la pantalla
  // entera fuera del React Compiler.
  let count = 0;
  const numbers: number[] = [];
  for (const it of rep.items) {
    if (!isBreak(it)) count += 1;
    numbers.push(isBreak(it) ? 0 : count);
  }
  const infoOf = (it: RepertorioSongItem, number: number): SongRowInfo => {
    const song = reps.findSong(it);
    const title = cleanSongTitle(songTitle(it.filename, song?.title, it.title));
    const vo = voicings[number - 1];
    const l = leads.get(it.filename);
    return {
      number,
      title,
      known: !!song,
      notes: it.notes,
      voicing: {
        intro: introMarks(l),
        tokens: vo?.tokens,
        solo: soloMarks(l),
      },
      a11y: `${number}. ${title}${vo ? `, ${vo.label}` : ''}${l ? `, ${leadsA11y(l)}` : ''}`,
      sung: sung.enabled ? sung.history?.get(it.filename) : null,
    };
  };
  const renderItem = ({
    item,
    index,
  }: {
    item: RepertorioItem;
    index: number;
  }) => {
    const info = isBreak(item) ? breakText(item) : infoOf(item, numbers[index]);
    if (editing)
      return (
        <EditRow
          info={info}
          isFirst={index === 0}
          isLast={index === rep.items.length - 1}
          onMove={(by) => editor.move(index, index + by)}
          onRemove={() => editor.removeAt(index)}
        />
      );
    return typeof info === 'string' ? (
      <BreakRow text={info} />
    ) : (
      <SongRow
        info={info}
        onPress={() => start(info.number - 1)}
        onLongPress={() => toggleEdit(true)}
      />
    );
  };

  // ─── La cabecera ───────────────────────────────────────────────────────────

  const duration = reps.durationOf(rep);
  const meta = [
    rep.date ? shortDate(rep.date) : null,
    rep.start ?? null,
    edition
      ? editionLabel(edition.group, edition.edition)
      : isEvent
        ? (rep.event ?? null)
        : null,
    count === 1 ? '1 canción' : `${count} canciones`,
    duration.seconds > 0
      ? `${duration.unknownSongs ? '~' : ''}${repertorioDurationLabel(duration.seconds)}`
      : null,
    rep.targetMinutes ? `previsto ${rep.targetMinutes} min` : null,
  ].filter(Boolean);

  const lines: StatusLine[] = [];
  if (!isEvent) lines.push(cloudStatus(rep, cloud));
  if (place.status) lines.push(place.status);
  if (place.dirty)
    lines.push({
      icon: 'edit',
      text: 'Con cambios tuyos, solo en este dispositivo',
    });

  const choices: HeaderChoice[] = [];
  if (!isEvent && cloud === 'conflict') {
    choices.push({
      key: 'theirs',
      label: 'Traer la suya',
      onPress: () => void listSync.pull(rep.id, who, { force: true }),
    });
    choices.push({
      key: 'mine',
      label: 'Dejar la mía',
      // La de otra persona pide la contraseña del coro (`ShareSheet`).
      onPress: () =>
        rep.link?.owned
          ? void listSync.upload(rep.id, who, { force: true })
          : setSheet('share'),
    });
  }
  if (!isEvent && rep.link?.owned && count && cloudState(rep) === 'manual')
    // Subida con una versión de antes: la primera vez, a mano.
    choices.push({
      key: 'push',
      label: 'Subir los cambios',
      onPress: () => void listSync.upload(rep.id, who),
    });
  if (place.dirty) {
    if (place.canPublish)
      choices.push({
        key: 'for-all',
        label: place.publishing ? 'Publicando…' : 'Guardar para todos',
        disabled: place.publishing || !count,
        onPress: () => void place.saveForAll(),
      });
    choices.push({
      key: 'revert',
      label: 'Volver al publicado',
      onPress: () => void place.revert(),
    });
  }

  if (editing && !navidad && count > 1)
    // En Navidad no hay momentos de la misa que ordenar.
    choices.push({
      key: 'sort',
      label: 'Ordenar por momentos',
      onPress: editor.sort,
    });
  if (editing && !isEvent && rep.items.length)
    choices.push({ key: 'clear', label: 'Vaciar', onPress: editor.clear });

  const actions: HeaderAction[] =
    !editing && rep.items.length
      ? [
          {
            key: 'add',
            icon: 'add',
            label: 'Añadir',
            onPress: () => setSheet('add'),
          },
          {
            key: 'edit',
            icon: 'edit',
            label: 'Editar',
            onPress: () => setEditing(true),
          },
          {
            key: 'share',
            icon: 'ios-share',
            label: 'Compartir',
            onPress: () => setSheet('share'),
          },
        ]
      : [];

  const header = (
    <ListHeader
      name={name}
      meta={meta.join(' · ')}
      onRename={editing && !isEvent ? (n) => reps.rename(rep.id, n) : undefined}
      lines={lines}
      choices={choices}
      actions={actions}
      link={
        edition && !editing
          ? {
              label: `Ver todo ${edition.group.title}`,
              onPress: () => openCantoral('Evento', { id: edition.group.id }),
            }
          : undefined
      }
    >
      {live.role !== 'off' ? <LiveBanner /> : null}
      {sung.enabled && count ? <SungLegend /> : null}
    </ListHeader>
  );

  const empty = (
    <View>
      <EmptyState
        icon="library-add"
        title={isEvent ? 'Repertorio vacío' : v.empty}
        subtitle={
          navidad || isEvent
            ? 'Busca canciones y tócalas para añadirlas.'
            : 'Busca canciones, o empieza por las que pegan con el Evangelio del domingo.'
        }
        actionLabel="Añadir canciones"
        onAction={() => setSheet('add')}
      />
      {navidad || isEvent ? null : (
        <EmptyState
          compact
          title=""
          actionLabel={SUNDAY_TITLE}
          onAction={sundaySongs}
        />
      )}
    </View>
  );

  const listProps = {
    data: rep.items,
    renderItem,
    keyExtractor: (_: RepertorioItem, i: number) => keys[i],
    ListHeaderComponent: header,
    ListEmptyComponent: empty,
    showsVerticalScrollIndicator: false,
    contentContainerStyle: {
      ...listWidthStyle(layout),
      padding: spacing.md,
      paddingBottom: BOTTOM_BAR_SPACE + insets.bottom + spacing.lg,
    },
  };

  // ─── Abajo y el «⋯» ────────────────────────────────────────────────────────

  const bar: BottomBarItem[] = editing
    ? [
        {
          key: 'add',
          icon: 'add',
          label: 'Añadir canciones',
          showLabel: true,
          onPress: () => setSheet('add'),
        },
        {
          key: 'done',
          icon: 'check',
          label: 'Listo',
          primary: true,
          showLabel: true,
          onPress: () => toggleEdit(false),
        },
      ]
    : [
        {
          key: 'start',
          icon: 'play-arrow',
          label: 'Empezar',
          primary: true,
          showLabel: true,
          disabled: !count,
          onPress: () => start(),
        },
        ...(live.role === 'off'
          ? [
              {
                key: 'direct',
                icon: 'sensors' as const,
                label: 'Dirigir',
                showLabel: true,
                disabled: !count,
                onPress: direct,
              },
            ]
          : []),
        {
          key: 'more',
          icon: 'more-horiz',
          label: 'Más opciones',
          pin: true,
          onPress: () => setSheet('menu'),
        },
      ];

  const menu: ContextMenuAction[] = [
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
            label: 'Cambiar el nombre',
            icon: 'edit' as const,
            onPress: () => setEditing(true),
          },
        ]),
    ...(isEvent || navidad
      ? []
      : [
          {
            key: 'sunday',
            label: SUNDAY_TITLE,
            icon: 'event' as const,
            onPress: sundaySongs,
          },
          {
            key: 'readings',
            label: 'Lecturas del domingo',
            icon: 'menu-book' as const,
            onPress: () => setSheet('readings'),
          },
          {
            key: 'sung',
            label: sung.enabled
              ? 'Ocultar lo cantado hace poco'
              : 'Ver lo cantado hace poco',
            icon: 'history' as const,
            onPress: () => sung.setEnabled(!sung.enabled),
          },
        ]),
    ...(place.canPublish &&
    pack &&
    !rep.published &&
    (pack.fromApp || pack.over)
      ? [
          {
            key: 'unpublish',
            label: pack.over
              ? 'Volver al del cantoral, para todos'
              : 'Quitar del evento',
            icon: 'event-busy' as const,
            destructive: true,
            onPress: async () => {
              if ((await place.takeOutPack()) && !pack.over) router.back();
            },
          },
        ]
      : []),
    ...(isEvent
      ? []
      : [
          {
            key: 'delete',
            label: 'Borrar',
            icon: 'delete-outline' as const,
            destructive: true,
            onPress: () => void remove(),
          },
        ]),
  ];

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ title: isEvent ? 'Repertorio' : v.One }} />
      {NATIVE ? (
        // Siempre la reordenable, también sin editar: así, al tocar «Editar»,
        // la lista no vuelve al principio. Solo se arrastra desde `EditRow`.
        <ReorderableList
          {...listProps}
          extraData={editing}
          onReorder={({ from, to }) => editor.move(from, to)}
          // No respeta el margen automático de la cabecera transparente de
          // iOS: se le da a mano.
          contentInsetAdjustmentBehavior="never"
          contentContainerStyle={{
            ...listProps.contentContainerStyle,
            paddingTop: spacing.md + (Platform.OS === 'ios' ? headerHeight : 0),
          }}
        />
      ) : (
        <FlatList {...listProps} extraData={editing} />
      )}
      <BottomBar items={bar} />

      <AddSongsSheet
        visible={sheet === 'add'}
        onClose={() => setSheet(null)}
        listName={name}
        inList={editor.has}
        onAdd={editor.add}
        onRemove={editor.removeSong}
        onBrowse={
          isEvent
            ? undefined
            : () => {
                // El «+» de todo el cantoral pasa a meter en esta.
                reps.activate(rep);
                openCantoral('Categories');
              }
        }
      />
      <ShareSheet
        visible={sheet === 'share'}
        onClose={() => setSheet(null)}
        rep={rep}
        isEvent={isEvent && !rep.published}
        place={place}
        findSong={reps.findSong}
      />
      <SundayReadingsSheet
        visible={sheet === 'readings'}
        onClose={() => setSheet(null)}
        songsData={songsData as never}
        isSelected={editor.has}
        onAdd={(filename) =>
          editor.add({
            filename,
            title: catalogTitle(filename) ?? '',
            categoryKey: catalogCategory(filename) ?? '',
          })
        }
        onRemove={editor.removeSong}
      />
      <LiveStartSheet
        visible={!!directing}
        onClose={() => setDirecting(null)}
        repertorio={directing}
        // Solo un repertorio de la edición de ahora va por la clave del
        // evento (si el evento no tiene código para dirigir: panel viejo).
        // Una playlist o un año anterior abren SIEMPRE un directo tuyo.
        eventBlock={ofCurrentEdition}
        onStarted={() => start()}
      />
      {eventLeadable && event?.liveKey ? (
        <EventLeadSheet
          visible={leadingEvent}
          onClose={() => setLeadingEvent(false)}
          event={{ ...event, liveKey: event.liveKey }}
          blocks={eventos.current?.repertorios ?? []}
          preselect={pack}
        />
      ) : null}
      <ContextMenuSheet
        visible={sheet === 'menu'}
        onClose={() => setSheet(null)}
        title={name}
        actions={menu}
      />
      <ObserveInteractiveMarker />
    </View>
  );
}

/** Para que la ruta pueda reutilizar el tipo en tests. */
export type { Repertorio };

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: t.background },
    centered: { justifyContent: 'center' },
  });
