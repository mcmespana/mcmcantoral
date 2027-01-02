/**
 * «Canciones para esta semana»: se parte del Evangelio del domingo y se
 * rellenan, o no, las casillas de la misa, que son las categorías del
 * cantoral. Cada una enseña una sugerencia que pega con las lecturas y el
 * tiempo litúrgico; nada entra sin marcarlo. Tocar una canción la abre y
 * «Cambiar» abre el cantoral por esa categoría (`PickSongScreen`).
 * Doc viva: `docs/funcionalidades/CANTOS_DOMINGO.md`.
 *
 * La lógica está en `utils/sundaySongs.ts` y `hooks/useSundaySongs.ts`; aquí
 * solo se pinta.
 */
import React, { useCallback, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PressableFeedback } from 'heroui-native';
import ContextMenuSheet from '@/components/ContextMenuSheet';
import ListSkeleton from '@/components/ListSkeleton';
import SundayReadingsSheet from '@/components/playlist/SundayReadingsSheet';
import GospelCard from '@/components/song-sunday/GospelCard';
import MomentRow from '@/components/song-sunday/MomentRow';
import ReadingBody, { hasReadings } from '@/components/song-sunday/ReadingBody';
import BottomBar, {
  BOTTOM_BAR_SPACE,
  type BottomBarItem,
} from '@/components/ui/BottomBar';
import EmptyState from '@/components/ui/EmptyState';
import PressableScale from '@/components/ui/PressableScale';
import { MaterialIcons } from '@/components/ui/icons';
import type { MassMomentId } from '@/constants/massMoments';
import spacing from '@/constants/spacing';
import { TouchTarget } from '@/constants/theme';
import typography from '@/constants/typography';
import { radii } from '@/constants/uiStyles';
import { useToast } from '@/contexts/AppToastContext';
import { useChoirHistory } from '@/hooks/useChoirHistory';
import { useMyChoir } from '@/hooks/useMyChoir';
import { useRepertorios } from '@/hooks/useRepertorios';
import {
  listWidthStyle,
  useResponsiveLayout,
} from '@/hooks/useResponsiveLayout';
import { useSundaySongs } from '@/hooks/useSundaySongs';
import { useTheme } from '@/hooks/useTheme';
import {
  applySelection,
  isPlaylist,
  listSync,
  newRepertorio,
  repertoriosStore,
} from '@/services/repertorios';
import { openCantoral } from '@/utils/cantoralNavigation';
import { cantoralHref } from '@/utils/cantoralRoutes';
import { shortSongHistory } from '@/utils/choirHistory';
import { h } from '@/utils/haptics';
import {
  addDays,
  isIsoDate,
  isoDateLocal,
  longDateEs,
  shortDateEs,
  targetSunday,
} from '@/utils/liturgicalDay';
import { shortDate } from '@/utils/repertorioMeta';
import { songNavItemFromEntry, songRouteParams } from '@/utils/songNavList';
import {
  SUNDAY_TITLE,
  massToSelection,
  type MomentSuggestion,
  type SundayCandidate,
} from '@/utils/sundaySongs';
import { displayListName, listVocab } from '@/utils/vocab';

/** Cuánto dura el «Deshacer» al pasar la misa a la playlist. */
const UNDO_MS = 10_000;
/** Lo que tarda en marcarse cada casilla tras la anterior, al rellenar. */
const STEP_MS = 35;
/** Alto a la vista de «Volver a esta semana», que se toca con 44. */
const BACK_H = 28;
const BACK_SLOP = (TouchTarget.min - BACK_H) / 2;
/** Tamaño del punto del color litúrgico. */
const DOT = 12;
/** Por debajo no caben los dos textos en la barra (iPhone SE, 320). */
const NARROW = 360;

export default function SundaySongsScreen() {
  const params = useLocalSearchParams<{ fecha?: string; lista?: string }>();
  const [fecha, setFecha] = useState(() =>
    isIsoDate(params.fecha) ? params.fecha : targetSunday(isoDateLocal()),
  );
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const insets = useSafeAreaInsets();
  const layout = useResponsiveLayout();
  const narrow = layout.width < NARROW;
  const { toast } = useToast();

  const sunday = useSundaySongs(fecha);
  const { day, mass, picks, readings, choose, clear } = sunday;
  // La playlist desde la que se ha venido (sin ella, se crea una).
  const { byId } = useRepertorios();
  const asked = byId(params.lista);
  const target = asked && isPlaylist(asked) ? asked : undefined;
  const { choir } = useMyChoir();
  const { history } = useChoirHistory({ always: true });
  const [sheet, setSheet] = useState<'readings' | 'menu' | null>(null);
  /** Lo último que tuvo cada casilla: desmarcar y volver a marcar no cambia. */
  const [last, setLast] = useState<{
    fecha: string;
    picks: Partial<Record<MassMomentId, SundayCandidate>>;
  }>({ fecha, picks: {} });

  // La hora al entrar (no en cada pintado): basta para «hace N semanas».
  const [now] = useState(Date.now);
  const sungText = useCallback(
    (filename: string) => shortSongHistory(history?.get(filename), now),
    [history, now],
  );

  const chosen = mass.flatMap((m) => (m.chosen ? [m.chosen] : []));
  const canFill = mass.some((m) => m.usual && !m.chosen && m.suggestion);
  // «Rellenar» se queda en su sitio, apagado, cuando ya no hay nada que poner:
  // si se quitaba, «Crear la playlist» caía justo debajo del dedo.
  const fillable = canFill || mass.some((m) => m.usual && m.chosen);

  /** Abre la letra; si ya está en la misa, pasando por las demás elegidas. */
  const openSong = (m: MomentSuggestion, song: SundayCandidate) => {
    const at = chosen.findIndex((c) => c.filename === song.filename);
    const list = at >= 0 ? chosen : [song];
    openCantoral('SongDetail', {
      ...songRouteParams({
        filename: song.filename,
        // Con su letra: sin ella la canción se quedaba en «Cargando…».
        list: list.map((c) =>
          songNavItemFromEntry({ ...c.song, filename: c.filename }),
        ),
        currentIndex: Math.max(at, 0),
        source: 'category',
        firebaseCategory: song.categoryKey,
      }),
      // Aún sin marcar: desde la canción se puede elegir y volver aquí.
      ...(at < 0 && { fecha, momento: m.moment, lista: params.lista }),
    });
  };
  /** El cantoral, por la categoría de la casilla. */
  const openPicker = (m: MomentSuggestion) =>
    openCantoral('PickSong', {
      fecha,
      momento: m.moment,
      lista: params.lista,
    });

  /** La que se ofrece con la casilla vacía: la que tuvo o la sugerida. */
  const offerOf = (m: MomentSuggestion) => {
    const had = last.fecha === fecha ? last.picks[m.moment] : undefined;
    // Si entretanto se ha puesto en otro momento, no se ofrece dos veces.
    const free = had && !chosen.some((c) => c.filename === had.filename);
    return free ? had : m.suggestion;
  };
  /** Las recién rellenadas, en orden: se marcan una detrás de otra. */
  const [filled, setFilled] = useState<MassMomentId[]>([]);
  const fill = () => {
    setFilled(
      mass
        .filter((m) => m.usual && !m.chosen && m.suggestion)
        .map((m) => m.moment),
    );
    sunday.fill();
  };
  const empty = (m: MomentSuggestion) => {
    if (!m.chosen) return;
    const song = m.chosen;
    setLast((l) => ({
      fecha,
      picks: { ...(l.fecha === fecha ? l.picks : {}), [m.moment]: song },
    }));
    clear(m.moment);
  };
  const toggle = (m: MomentSuggestion, offer: SundayCandidate) => {
    // A mano, al momento.
    setFilled([]);
    if (m.chosen) empty(m);
    else choose(m.moment, offer.filename);
  };

  const emptyAll = () => {
    const before = picks;
    h.remove();
    setFilled([]);
    sunday.setPicks({});
    toast.show({
      label: 'Casillas vacías',
      duration: UNDO_MS,
      actionLabel: 'Deshacer',
      onActionPress: ({ hide }) => {
        hide();
        sunday.setPicks(before);
      },
    });
  };

  /** Dos toques seguidos no crean dos playlists. */
  const passed = useRef(false);

  /**
   * La misa, a su sitio: a la playlist desde la que se ha venido (`lista`,
   * con 10 s de «Deshacer») o, si no se viene de ninguna, a una NUEVA. Nunca
   * encima de la que estuviera abierta sin pedirlo.
   */
  const pass = (hoja?: string) => {
    const songs = massToSelection(mass);
    if (songs.length === 0 || passed.current) return;
    passed.current = true;
    const now = Date.now();
    let id = target?.id;
    h.add();
    if (target) {
      // Otra misa es otra lista: se suelta del coro y del evento, que se
      // quedan con la que tenían.
      listSync.release(target.id, { cloud: true, event: true }, (r) => ({
        ...applySelection(r, songs, now),
        date: fecha,
      }));
      toast.show({
        label: `Canciones del ${shortDateEs(fecha)} en «${displayListName(target.name, listVocab())}»`,
        variant: 'success',
        duration: UNDO_MS,
        actionLabel: 'Deshacer',
        onActionPress: ({ hide }) => {
          hide();
          repertoriosStore.update(target.id, () => target);
        },
      });
    } else {
      id = repertoriosStore.create({
        ...applySelection(
          newRepertorio(`Misa · ${shortDate(fecha)}`, now),
          songs,
          now,
        ),
        date: fecha,
      }).id;
    }
    const href = cantoralHref('Repertorio', { id, hoja });
    // Desde la playlist, se vuelve a ella en vez de apilar otra.
    if (target && !hoja) router.dismissTo(href);
    else router.replace(href);
  };

  const thisSunday = targetSunday(isoDateLocal());
  const goTo = (next: string) => {
    h.select();
    setFecha(next);
  };

  const subtitle = [
    day.name,
    day.feastName && day.feastName !== day.name ? day.feastName : null,
    `ciclo ${day.cycle}`,
  ]
    .filter(Boolean)
    .join(', ');
  const gospel = readings?.evangelio;
  const readable = hasReadings(readings);
  // Con sitio, las lecturas se quedan al lado mientras se elige.
  const sideBySide = layout.isExtraWide && readable;

  const header = (
    <View style={styles.header}>
      <View style={styles.dateNav}>
        <NavButton
          icon="chevron-left"
          label="Domingo anterior"
          onPress={() => goTo(addDays(fecha, -7))}
        />
        <View style={styles.date}>
          <Text
            style={[styles.dateText, narrow && styles.dateNarrow]}
            accessibilityRole="header"
          >
            {longDateEs(fecha)}
          </Text>
          <View style={styles.dayRow}>
            <View
              style={[styles.dot, { backgroundColor: day.colorHex }]}
              accessibilityElementsHidden
              importantForAccessibility="no"
            />
            <Text style={styles.day}>{subtitle}</Text>
          </View>
          {fecha !== thisSunday ? (
            <PressableFeedback
              onPress={() => goTo(thisSunday)}
              style={styles.back}
              hitSlop={BACK_SLOP}
              accessibilityRole="button"
            >
              <Text style={styles.backText}>Volver a esta semana</Text>
            </PressableFeedback>
          ) : null}
        </View>
        <NavButton
          icon="chevron-right"
          label="Domingo siguiente"
          onPress={() => goTo(addDays(fecha, 7))}
        />
      </View>

      {(readable || sunday.readingsLoading) && !sideBySide ? (
        <GospelCard
          loading={!readable}
          cita={gospel?.cita ?? ''}
          texto={gospel?.texto ?? ''}
          onPress={() => setSheet('readings')}
        />
      ) : null}
      <Text style={styles.help}>
        {readable || sunday.readingsLoading
          ? 'Las sugerencias salen de estas lecturas. Marca solo lo que vayáis a cantar.'
          : 'Aún no están las lecturas. De momento, las sugerencias van por el tiempo litúrgico.'}
      </Text>
    </View>
  );

  const bar: BottomBarItem[] = [
    ...(fillable
      ? [
          {
            key: 'fill',
            icon: 'playlist-add-check' as const,
            label: 'Rellenar',
            // Con algo elegido sale «⋯» y los dos textos no caben en un móvil
            // (se cortaba «Crear la…»): el sitio, para la principal.
            showLabel: layout.isWide || (!narrow && chosen.length === 0),
            disabled: !canFill,
            onPress: fill,
          },
        ]
      : []),
    {
      key: 'pass',
      icon: 'queue-music',
      label: target ? 'Pasar a la playlist' : 'Crear la playlist',
      showLabel: true,
      primary: true,
      disabled: chosen.length === 0,
      onPress: () => pass(),
    },
    ...(chosen.length
      ? [
          {
            key: 'more',
            icon: 'more-horiz' as const,
            label: 'Más opciones',
            pin: true,
            onPress: () => setSheet('menu'),
          },
        ]
      : []),
  ];

  if ((sunday.loading && !sunday.hasSongs) || !sunday.ready) {
    return (
      <ListSkeleton
        isDark={t.isDark}
        label="Preparando las canciones"
        maxWidth={layout.isWide ? layout.contentMaxWidth : undefined}
      />
    );
  }

  if (!sunday.hasSongs) {
    return (
      <View style={[styles.container, styles.centered]}>
        <EmptyState
          icon={sunday.offline ? 'cloud-off' : 'library-music'}
          title={sunday.offline ? 'Sin conexión' : 'No hay canciones'}
          subtitle="El cantoral se descarga la primera vez que hay internet. Después funciona sin conexión."
          actionLabel={sunday.offline ? undefined : 'Reintentar'}
          onAction={sunday.offline ? undefined : () => void sunday.refresh()}
        />
      </View>
    );
  }

  const bottom = BOTTOM_BAR_SPACE + insets.bottom + spacing.lg;

  return (
    <View style={styles.container}>
      <View style={[styles.container, sideBySide && styles.columns]}>
        {sideBySide ? (
          <ScrollView
            key={fecha}
            style={styles.readings}
            contentInsetAdjustmentBehavior="automatic"
            contentContainerStyle={[styles.content, { paddingBottom: bottom }]}
          >
            <ReadingBody readings={readings} />
          </ScrollView>
        ) : null}
        <ScrollView
          style={styles.slots}
          contentInsetAdjustmentBehavior="automatic"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.content,
            listWidthStyle(layout),
            { paddingBottom: bottom },
          ]}
        >
          {header}
          <View style={styles.card}>
            {mass.map((m, i) => {
              const offer = m.chosen ?? offerOf(m);
              return (
                <MomentRow
                  key={m.moment}
                  moment={m}
                  offer={offer}
                  sung={offer && sungText(offer.filename)}
                  first={i === 0}
                  delay={Math.max(0, filled.indexOf(m.moment)) * STEP_MS}
                  onToggle={toggle}
                  onChoose={openPicker}
                  onOpen={openSong}
                />
              );
            })}
          </View>
        </ScrollView>
      </View>
      <BottomBar items={bar} />

      <SundayReadingsSheet
        visible={sheet === 'readings'}
        onClose={() => setSheet(null)}
        date={fecha}
        readingsOnly
        songsData={null}
        isSelected={() => false}
        onAdd={() => {}}
        onRemove={() => {}}
      />
      <ContextMenuSheet
        visible={sheet === 'menu'}
        onClose={() => setSheet(null)}
        title={SUNDAY_TITLE}
        actions={[
          ...(choir
            ? [
                {
                  key: 'choir',
                  label: `Subir a ${choir.name}`,
                  icon: 'cloud-upload' as const,
                  onPress: () => pass('compartir'),
                },
              ]
            : []),
          {
            key: 'clear',
            label: 'Vaciar las casillas',
            icon: 'clear-all' as const,
            destructive: true,
            onPress: emptyAll,
          },
        ]}
      />
    </View>
  );
}

function NavButton({
  icon,
  label,
  onPress,
}: {
  icon: 'chevron-left' | 'chevron-right';
  label: string;
  onPress: () => void;
}) {
  const t = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      style={navStyles.button}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <MaterialIcons name={icon} size={28} color={t.accentText} />
    </PressableScale>
  );
}

const navStyles = StyleSheet.create({
  button: {
    width: TouchTarget.min,
    height: TouchTarget.min,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: t.background },
    centered: { justifyContent: 'center' },
    columns: { flexDirection: 'row' },
    readings: { flex: 1 },
    slots: { flex: 1 },
    content: { padding: spacing.md },
    header: { gap: spacing.md },
    dateNav: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      marginHorizontal: -spacing.sm,
    },
    date: { flex: 1, alignItems: 'center', paddingTop: spacing.sm },
    dateText: { ...typography.h2, color: t.text, textAlign: 'center' },
    // «Domingo 10 de enero» en una línea también a 320.
    dateNarrow: { ...typography.h3 },
    dayRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      marginTop: spacing.xs,
    },
    dot: {
      width: DOT,
      height: DOT,
      borderRadius: radii.pillFull,
      borderWidth: 1,
      borderColor: t.textMuted,
    },
    day: { ...typography.subhead, color: t.textSecondary, flexShrink: 1 },
    back: {
      minHeight: BACK_H,
      justifyContent: 'center',
      paddingHorizontal: spacing.md,
      marginTop: spacing.xs,
    },
    backText: { ...typography.button, color: t.accentText },
    help: { ...typography.subhead, lineHeight: 20, color: t.textSecondary },
    card: {
      marginTop: spacing.lg,
      backgroundColor: t.card,
      borderRadius: radii.xl,
      overflow: 'hidden',
    },
  });
