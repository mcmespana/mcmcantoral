/**
 * Lo de arriba de Inicio (`03-diseno-y-flujos.md` §4.1), encima de las
 * categorías del cantoral, en el orden de `09-directo-sencillo.md` §4:
 *
 *  1. **Tu directo**, si estás dentro.
 *  2. **Tu coro está en directo** (`choirs/<id>/live`): «Seguir» en 1 toque.
 *  3. **Evento** (modo Navidad, `songs/cantoralConfig`), UNA tarjeta como la
 *     maqueta: fecha y sitio, título, «● En directo · dirige David» (solo lo
 *     que se sabe), la nota de la wifi del coro y «Unirme al directo» (si aún
 *     no ha empezado, espera y entra solo) o, si ya estás dentro, «Volver al
 *     directo»; y, discreto, «Dirigir» con el código del evento.
 *  4. **Repertorios de hoy**: los de la edición de ahora del evento (NUNCA
 *     los de otros años: `services/repertorios/eventos.ts`) en un carrusel,
 *     con su hora y el que está «En curso» (`utils/eventBlocks.ts`), y «Ver
 *     evento» (sus años anteriores, archivados).
 *  5. **Tus playlists**: «+ Nueva» y la que recibe el «+» primero; «Ver
 *     todas». Las copias de trabajo de los repertorios no salen.
 *
 * El modo Navidad solo pone lo del evento ENCIMA (accesos directos): todo lo
 * demás es igual que en el modo normal (`12-playlists-y-eventos.md` §1).
 * Si el directo de tu coro o el tuyo ES el del evento, sale una sola tarjeta.
 * Funcional, no decorativo (T-08): en modo normal solo salen los directos (si
 * los hay) y los repertorios.
 */
import React, { useMemo, useRef, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ScrollViewInstance,
} from 'react-native';
import { PressableFeedback } from 'heroui-native';
import { MaterialIcons } from '@/components/ui/icons';
import { useTheme } from '@/hooks/useTheme';
import { useRepertorios } from '@/hooks/useRepertorios';
import { useCantoralConfig } from '@/hooks/useCantoralConfig';
import { useListVocab } from '@/hooks/useListVocab';
import { useChoirLive } from '@/hooks/useChoirLive';
import { displayListName } from '@/utils/vocab';
import { useChoirSession } from '@/contexts/ChoirSessionContext';
import { useLive } from '@/contexts/LiveContext';
import LiveJoinSheet from '@/components/live/LiveJoinSheet';
import LiveDot from '@/components/live/LiveDot';
import { useNow } from '@/hooks/useNow';
import { useLeaveLive } from '@/hooks/useLeaveLive';
import { useOpenLiveNow } from '@/hooks/useOpenLiveNow';
import { LOCAL_LIVE_AVAILABLE } from '@/services/live/local/native';
import { presenceSummary } from '@/services/live/protocol';
import { liveBannerText } from '@/utils/liveNowPlaying';
import {
  blockFocusIndex,
  blockSchedule,
  localDay,
  type BlockSlot,
} from '@/utils/eventBlocks';
import EventLeadSheet from '@/components/live/EventLeadSheet';
import { openCantoral } from '@/utils/cantoralNavigation';
import { formatDuration } from '@/utils/songCategories';
import { repertorioMeta, shortDate } from '@/utils/repertorioMeta';
import { hasEventLead } from '@/services/live/eventLead';
import {
  eventLiveStatus,
  eventWifiNote,
  homeLiveCards,
  type ChoirLive,
} from '@/services/live/forYou';
import { isPlaylist, type Repertorio } from '@/services/repertorios';
import type { CantoralEvent } from '@/utils/cantoralConfig';
import { EVENTOS_ANOTADOS } from '@/constants/eventosAnotados';
import { useEventos } from '@/hooks/useEventos';
import NewPlaylistSheet from '@/components/playlist/NewPlaylistSheet';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { h } from '@/utils/haptics';

export { repertorioMeta, shortDate } from '@/utils/repertorioMeta';

/** «Ver todas» mide ~18 pt de alto: se toca como 44 (`TouchTarget.min`). */
const SEE_ALL_SLOP = { top: 13, bottom: 13, left: 12, right: 12 };

/**
 * Los repertorios de la edición de ahora del evento, en el orden del día:
 * los que nombre la config o, si no, los de su evento y su año. Antes, sin
 * nombrar ninguno, salían TODOS los publicados (los de 2025 en 2026).
 */
export function useEventBlocks(event: CantoralEvent | undefined): {
  shown: Repertorio[];
  own: Repertorio[];
} {
  const { current } = useEventos();
  return useMemo(() => {
    if (!event || !current) return { shown: [], own: [] };
    return { shown: current.repertorios, own: current.repertorios };
  }, [event, current]);
}

export default function HomeSections({
  gutter = spacing.md,
}: {
  /**
   * Margen lateral de la lista que nos contiene: los carruseles salen hasta
   * el borde (sin cortarse a 16 pt de él) y arrancan alineados con el resto.
   */
  gutter?: number;
} = {}) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t, gutter), [t, gutter]);
  const config = useCantoralConfig();
  const v = useListVocab();
  const choir = useChoirSession();
  const reps = useRepertorios();
  const live = useLive();
  const choirLive = useChoirLive();
  const liveNow = useOpenLiveNow();
  const [joinKey, setJoinKey] = useState<string | null>(null);
  const [leading, setLeading] = useState(false);
  const leaveLive = useLeaveLive();

  const event = config.event;
  const navidad = config.effectiveMode === 'navidad' && !!event;
  const { shown: eventPacks, own: eventBlocks } = useEventBlocks(event);
  const eventos = useEventos();
  const currentGroup = eventos.current
    ? eventos.groups.find((g) => g.id === eventos.current?.eventId)
    : undefined;
  const [creating, setCreating] = useState(false);
  const isMaster = live.role === 'master';
  // Un reloj lento: cuántos te siguen (la presencia caduca) y qué bloque
  // está en curso. Solo late si hay algo que recontar.
  const now = useNow(navidad || isMaster, isMaster ? 15_000 : 60_000);
  const today = localDay(new Date(now));

  // Tus playlists: la que recibe el «+» primero; sin las copias de trabajo de
  // los repertorios de evento (son un detalle interno).
  const ordered = useMemo(() => {
    const playlists = reps.list.filter(isPlaylist);
    const target = playlists.find((r) => r.id === reps.playlistId);
    return target
      ? [target, ...playlists.filter((r) => r.id !== target.id)]
      : playlists;
  }, [reps.list, reps.playlistId]);

  const inLive = live.role !== 'off';
  const myKey = inLive
    ? (choir.code ?? live.localSession?.key ?? 'local')
    : null;
  const cards = homeLiveCards({
    mine: myKey,
    choir: choirLive,
    eventKey: event?.liveKey ?? null,
    event: navidad,
  });
  const presence = isMaster ? presenceSummary(live.presence, now) : null;
  const state = live.view.state;
  const liveText = liveBannerText({
    role: isMaster ? 'master' : 'follower',
    free: live.free,
    name: state?.repertorio.name || choir.session?.choirName,
    masterName: state?.by.name || choir.session?.master?.name,
    nowTitle: state?.song?.title ?? live.remote?.title,
    following: presence?.total ?? 0,
  });

  const openMine = () => {
    h.tap();
    if (liveNow.canOpen) liveNow.open();
    else openCantoral('SelectedSongs');
  };

  const follow = async (c: ChoirLive) => {
    h.tap();
    // Quien sigue otro directo cambia a este (quien dirige no ve el botón).
    if (live.role === 'follower') await live.end();
    await choir.joinAsSlave(c.key);
    h.success();
  };

  return (
    <View>
      {cards.map((card) => {
        if (card.kind === 'mine') {
          return (
            <PressableFeedback
              key="mine"
              onPress={openMine}
              style={[styles.card, styles.liveCard]}
              accessibilityRole="button"
              accessibilityLabel={liveText.a11y}
              accessibilityHint={
                liveNow.canOpen ? 'Abre la canción que suena' : undefined
              }
            >
              <PressableFeedback.Highlight />
              <LiveDot />
              <View style={styles.flex}>
                <Text style={styles.context}>En directo</Text>
                <Text style={styles.cardTitle} numberOfLines={1}>
                  {liveText.title}
                </Text>
                <Text style={styles.cardMeta} numberOfLines={1}>
                  {liveText.detail}
                </Text>
              </View>
              <MaterialIcons
                name="chevron-right"
                size={22}
                color={t.textMuted}
              />
            </PressableFeedback>
          );
        }
        if (card.kind === 'choir') {
          const c = card.live;
          return (
            <View key="choir" style={[styles.card, styles.liveCard]}>
              <LiveDot />
              <View style={styles.flex}>
                <Text style={styles.context}>Tu coro está en directo</Text>
                <Text style={styles.cardTitle} numberOfLines={1}>
                  {c.title}
                </Text>
                {c.by?.name ? (
                  <Text style={styles.cardMeta} numberOfLines={1}>
                    dirige {c.by.name}
                  </Text>
                ) : null}
              </View>
              {live.role !== 'master' ? (
                <PressableFeedback
                  onPress={() => void follow(c)}
                  style={styles.followButton}
                  accessibilityRole="button"
                  accessibilityLabel={`Seguir el directo de tu coro: ${c.title}`}
                >
                  <PressableFeedback.Highlight />
                  <Text style={styles.followText}>Seguir</Text>
                </PressableFeedback>
              ) : null}
            </View>
          );
        }
        if (!event) return null;
        return (
          <EventCard
            key="event"
            event={event}
            choirName={currentGroup?.choir?.name ?? event.choir?.name}
            mine={card.mine}
            status={eventLiveStatus({
              role: live.role,
              mine: card.mine,
              masterName: state?.by.name || choir.session?.master?.name,
              choirLive: card.choirLive,
              following: presence?.total,
            })}
            wifi={eventWifiNote({
              local: LOCAL_LIVE_AVAILABLE && event.liveTransport !== 'cloud',
              byVia: card.mine ? presence?.byVia : null,
            })}
            canLead={hasEventLead(event) && !inLive}
            leaveLabel={card.mine ? leaveLive.label : undefined}
            onLeave={() => void leaveLive.leave()}
            onJoin={() => {
              h.tap();
              setJoinKey(event.liveKey ?? null);
            }}
            onOpenLive={openMine}
            onLead={() => {
              h.tap();
              setLeading(true);
            }}
            styles={styles}
          />
        );
      })}

      {/* Un concierto suelto de hoy (`constants/eventosAnotados.ts`): lo suyo,
          delante de lo del evento grande. */}
      {EVENTOS_ANOTADOS.filter(
        // El de la configuración ya sale abajo: no dos veces.
        (n) => n.date === today && n.id !== eventos.current?.eventId,
      ).map((n) => {
        const edition = eventos.groups.find((g) => g.id === n.id)?.editions[0];
        return edition?.repertorios.length ? (
          <EventBlocks
            key={n.id}
            title={n.title}
            blocks={edition.repertorios}
            eventDate={n.date}
            year={edition.year}
            eventId={n.id}
            liveRepId={inLive ? (state?.repertorio.id ?? null) : null}
            now={now}
            styles={styles}
          />
        ) : null;
      })}

      {navidad && eventos.current ? (
        <EventBlocks
          blocks={eventPacks}
          eventDate={event?.date}
          year={eventos.current.year}
          eventId={eventos.current.eventId}
          liveRepId={inLive ? (state?.repertorio.id ?? null) : null}
          now={now}
          styles={styles}
        />
      ) : null}

      <View style={styles.sectionHead}>
        <Text style={styles.sectionLabel} accessibilityRole="header">
          {v.yours}
        </Text>
        <PressableFeedback
          onPress={() => openCantoral('Repertorios')}
          hitSlop={SEE_ALL_SLOP}
          accessibilityRole="button"
          accessibilityLabel={`${v.seeAll}: ${v.yours.toLowerCase()} y los eventos`}
        >
          <Text style={styles.seeAll}>{v.seeAll}</Text>
        </PressableFeedback>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.stripScroll}
        contentContainerStyle={styles.strip}
      >
        {/* Invitación solo mientras no hay más que la de serie: luego crear
            vive en el «+» de la barra y en «Ver todas», y la tarjeta solo
            empujaba las playlists de verdad fuera de la pantalla. */}
        {ordered.length < 2 ? (
          <PressableFeedback
            onPress={() => {
              h.tap();
              setCreating(true);
            }}
            style={[styles.repCard, styles.newCard]}
            accessibilityRole="button"
            accessibilityLabel={v.newOne}
          >
            <PressableFeedback.Highlight />
            {/* Neutra: el ámbar de Inicio es el «+» de la barra (la acción
                principal). */}
            <MaterialIcons name="add" size={24} color={t.textSecondary} />
            <Text style={styles.newCardText} numberOfLines={2}>
              {v.newOne}
            </Text>
          </PressableFeedback>
        ) : null}
        {ordered.map((rep) => {
          const d = reps.durationOf(rep);
          // Con una sola no hay nada que distinguir.
          const active = rep.id === reps.playlistId && ordered.length > 1;
          return (
            <PressableFeedback
              key={rep.id}
              onPress={() => openCantoral('Repertorio', { id: rep.id })}
              style={styles.repCard}
              accessibilityRole="button"
              accessibilityLabel={`${displayListName(rep.name, v)}${rep.id === reps.playlistId ? `, ${v.theOne} donde se añaden las canciones` : ''}`}
            >
              <PressableFeedback.Highlight />
              <View>
                <Text style={styles.repName} numberOfLines={2}>
                  {displayListName(rep.name, v)}
                </Text>
                {/* La fecha, en su línea: con ella delante, la de abajo
                    juntaba tres datos con dos puntitos. */}
                {rep.date ? (
                  <Text style={styles.cardMeta} numberOfLines={1}>
                    {shortDate(rep.date)}
                  </Text>
                ) : null}
              </View>
              <View style={styles.repMetaRow}>
                {/* La que recibe el «+» de las canciones: un icono discreto,
                    no un borde ámbar (el ámbar es de la acción principal). */}
                {active ? (
                  <MaterialIcons
                    name="playlist-add-check"
                    size={16}
                    color={t.textSecondary}
                  />
                ) : null}
                <Text
                  style={[styles.cardMeta, styles.repMeta]}
                  numberOfLines={1}
                >
                  {repertorioMeta(rep, d.seconds, d.unknownSongs)}
                </Text>
              </View>
            </PressableFeedback>
          );
        })}
      </ScrollView>
      <NewPlaylistSheet visible={creating} onClose={() => setCreating(false)} />
      <LiveJoinSheet
        visible={!!joinKey}
        onClose={() => setJoinKey(null)}
        presetKey={joinKey}
        onLead={
          event && hasEventLead(event)
            ? () => {
                setJoinKey(null);
                setLeading(true);
              }
            : undefined
        }
      />
      {event && hasEventLead(event) ? (
        <EventLeadSheet
          visible={leading}
          onClose={() => setLeading(false)}
          event={event}
          blocks={eventBlocks}
        />
      ) : null}
    </View>
  );
}

type Styles = ReturnType<typeof createStyles>;

/**
 * La tarjeta del evento: una sola (maqueta del 21/11). Arriba, cuándo y
 * dónde; el título; lo que se sabe del directo; la wifi; y UNA acción grande
 * (el único relleno ámbar de Inicio).
 */
function EventCard({
  event,
  choirName,
  mine,
  status,
  wifi,
  canLead,
  leaveLabel,
  onJoin,
  onOpenLive,
  onLead,
  onLeave,
  styles,
}: {
  event: CantoralEvent;
  /** El coro dueño del evento («Coro Consolación Castellón»), si se sabe. */
  choirName?: string;
  mine: boolean;
  status: string | null;
  wifi: string | null;
  canLead: boolean;
  /** Estás en el directo del evento: cómo se sale (discreto, debajo). */
  leaveLabel?: string;
  onJoin: () => void;
  onOpenLive: () => void;
  onLead: () => void;
  onLeave: () => void;
  styles: Styles;
}) {
  const t = useTheme();
  const action = mine
    ? { label: 'Volver al directo', icon: 'play-arrow' as const }
    : { label: 'Unirme al directo', icon: 'sensors' as const };
  const showAction = mine || !!event.liveKey;
  return (
    <View style={[styles.card, styles.eventCard]}>
      <Text style={styles.context} numberOfLines={1}>
        {[shortDate(event.date), event.place].filter(Boolean).join(' · ')}
      </Text>
      <Text style={styles.eventTitle} accessibilityRole="header">
        {event.title}
      </Text>
      {choirName ? (
        <Text style={styles.eventChoir} numberOfLines={1}>
          {choirName}
        </Text>
      ) : null}
      {status ? (
        <View style={styles.eventLine}>
          <LiveDot size={8} />
          <Text style={styles.eventStatus} numberOfLines={2}>
            {status}
          </Text>
        </View>
      ) : null}
      {wifi ? (
        <View style={styles.eventLine}>
          <View style={styles.wifiIcon}>
            <MaterialIcons name="wifi" size={16} color={t.textSecondary} />
          </View>
          <Text style={styles.eventNote} numberOfLines={2}>
            {wifi}
          </Text>
        </View>
      ) : null}
      {showAction ? (
        <PressableFeedback
          onPress={mine ? onOpenLive : onJoin}
          style={styles.joinButton}
          accessibilityRole="button"
          accessibilityLabel={
            mine
              ? 'Volver al directo del evento'
              : 'Unirme al directo del evento'
          }
        >
          <PressableFeedback.Highlight />
          <MaterialIcons name={action.icon} size={22} color={t.onAccent} />
          <Text style={styles.joinText}>{action.label}</Text>
        </PressableFeedback>
      ) : null}
      {canLead ? (
        <PressableFeedback
          onPress={onLead}
          style={styles.leadButton}
          accessibilityRole="button"
          accessibilityLabel="Dirigir el directo del evento (pide su código)"
        >
          <PressableFeedback.Highlight />
          <Text style={styles.leadText}>Dirigir</Text>
        </PressableFeedback>
      ) : null}
      {/* Se ve, pero no compite con «Volver al directo» (usuario, 5/12:
          «que se vea bien pero no hace falta que esté súper a la vista»). */}
      {leaveLabel ? (
        <PressableFeedback
          onPress={onLeave}
          style={styles.leadButton}
          accessibilityRole="button"
          accessibilityLabel={leaveLabel}
        >
          <PressableFeedback.Highlight />
          <Text style={styles.leaveText}>{leaveLabel}</Text>
        </PressableFeedback>
      ) : null}
    </View>
  );
}

const BLOCK_CARD_W = 168;

/**
 * «Repertorios de hoy»: un carrusel con la hora de cada uno, el que está
 * «En curso» marcado y los que ya han pasado apagados. Se abre por el que
 * toca (`blockFocusIndex`). Solo los de la edición de ahora; si aún no hay
 * ninguno, lo dice, y «Ver evento» lleva a los de años anteriores.
 */
function EventBlocks({
  title,
  blocks,
  eventDate,
  year,
  eventId,
  liveRepId,
  now,
  styles,
}: {
  /** Nombre del evento, si no es el de la configuración. */
  title?: string;
  blocks: Repertorio[];
  eventDate?: string;
  year: number | null;
  eventId: string;
  liveRepId: string | null;
  now: number;
  styles: Styles;
}) {
  const reps = useRepertorios();
  const scroller = useRef<ScrollViewInstance>(null);
  const focused = useRef(false);
  const slots = useMemo(
    () =>
      blockSchedule(blocks, {
        now: new Date(now),
        eventDate,
        liveRepId,
      }),
    [blocks, eventDate, liveRepId, now],
  );
  const focus = blockFocusIndex(slots);
  const today = eventDate === localDay(new Date(now));
  return (
    <>
      <View style={styles.sectionHead}>
        <Text style={styles.sectionLabel} accessibilityRole="header">
          {title ??
            (today
              ? 'Repertorios de hoy'
              : year
                ? `Repertorios ${year}`
                : 'Repertorios')}
        </Text>
        <PressableFeedback
          onPress={() => openCantoral('Evento', { id: eventId })}
          hitSlop={SEE_ALL_SLOP}
          accessibilityRole="button"
          accessibilityLabel="Ver el evento: todos sus repertorios y años anteriores"
        >
          <Text style={styles.seeAll}>Ver evento</Text>
        </PressableFeedback>
      </View>
      {blocks.length === 0 ? (
        <PressableFeedback
          onPress={() => openCantoral('Evento', { id: eventId })}
          style={[styles.card, styles.emptyBlocks]}
          accessibilityRole="button"
          accessibilityLabel={`Aún no hay repertorios${year ? ` de ${year}` : ''}. Ver el evento`}
        >
          <PressableFeedback.Highlight />
          <Text style={styles.cardMeta}>
            Aún no hay repertorios{year ? ` de ${year}` : ''}. Los de años
            anteriores están en «Ver evento».
          </Text>
        </PressableFeedback>
      ) : null}
      <ScrollView
        ref={scroller}
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.stripScroll}
        contentContainerStyle={styles.strip}
        onContentSizeChange={() => {
          // Una vez: abrir por el bloque que toca, sin animar.
          if (focused.current || focus === 0) return;
          focused.current = true;
          scroller.current?.scrollTo({
            x: focus * (BLOCK_CARD_W + spacing.sm),
            animated: false,
          });
        }}
      >
        {blocks.map((pack, i) => {
          const slot: BlockSlot = slots[i];
          const d = reps.durationOf(pack);
          const isNow = slot.status === 'now';
          const done = slot.status === 'done';
          return (
            <PressableFeedback
              key={pack.id}
              onPress={() => openCantoral('Repertorio', { id: pack.id })}
              style={[
                styles.repCard,
                styles.blockCard,
                isNow && styles.blockNow,
              ]}
              accessibilityRole="button"
              accessibilityLabel={`Repertorio ${pack.name}, ${slot.a11y}, ${repertorioMeta(pack, d.seconds, d.unknownSongs)}`}
            >
              <PressableFeedback.Highlight />
              <Text
                style={[
                  styles.blockKicker,
                  isNow && styles.blockKickerNow,
                  done && styles.blockDone,
                ]}
                numberOfLines={1}
              >
                {slot.label}
              </Text>
              <Text
                style={[styles.repName, done && styles.blockDone]}
                numberOfLines={2}
              >
                {pack.name}
              </Text>
              <Text style={styles.cardMeta} numberOfLines={1}>
                {repertorioMeta(pack, d.seconds, d.unknownSongs)}
              </Text>
            </PressableFeedback>
          );
        })}
      </ScrollView>
    </>
  );
}

/** Duración legible de un repertorio («38 min» o «1:02:05»). */
export function repertorioDurationLabel(seconds: number): string {
  return seconds >= 3600
    ? formatDuration(seconds)
    : `${Math.round(seconds / 60)} min`;
}

const createStyles = (t: ReturnType<typeof useTheme>, gutter: number) =>
  StyleSheet.create({
    flex: { flex: 1 },
    card: {
      backgroundColor: t.card,
      borderRadius: radii.lg,
      padding: spacing.md,
      marginTop: spacing.md,
      overflow: 'hidden',
    },
    liveCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      minHeight: TouchTarget.live,
    },
    // El contexto encima del título («En directo», «sáb 19 dic · Auditorio»):
    // en minúsculas y en gris. Antes, mayúsculas con tracking en ámbar
    // (kicker): el ámbar ya lo lleva la acción y el rojo, el punto.
    context: {
      ...typography.caption,
      fontWeight: '600',
      color: t.textSecondary,
    },
    cardTitle: {
      ...typography.title,
      color: t.text,
    },
    cardMeta: {
      ...typography.caption,
      color: t.textMuted,
      marginTop: 2,
    },
    eventCard: {
      borderWidth: 1,
      borderColor: t.accentSoft,
    },
    eventTitle: {
      ...typography.h2,
      color: t.text,
      marginTop: spacing.xs,
      marginBottom: spacing.xs,
    },
    eventChoir: {
      ...typography.subhead,
      color: t.textSecondary,
      marginTop: -spacing.xs,
      marginBottom: spacing.xs,
    },
    emptyBlocks: {
      marginTop: 0,
    },
    // «● En directo · dirige David» y la wifi: icono en una columna de 20 pt
    // para que los textos arranquen alineados.
    eventLine: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      marginTop: spacing.xs,
    },
    eventStatus: {
      ...typography.subhead,
      fontWeight: '600',
      color: t.text,
      flex: 1,
      fontVariant: ['tabular-nums'],
    },
    wifiIcon: {
      width: 16,
      marginHorizontal: 2,
      alignItems: 'center',
    },
    eventNote: {
      ...typography.caption,
      color: t.textSecondary,
      flex: 1,
      fontVariant: ['tabular-nums'],
    },
    joinButton: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.sm,
      backgroundColor: t.accent,
      borderRadius: radii.pillFull,
      minHeight: TouchTarget.live,
      marginTop: spacing.md,
      marginBottom: spacing.xs,
      overflow: 'hidden',
    },
    joinText: {
      ...typography.title,
      color: t.onAccent,
      fontWeight: '700',
    },
    leadButton: {
      alignSelf: 'center',
      minHeight: TouchTarget.min,
      paddingHorizontal: spacing.lg,
      justifyContent: 'center',
      borderRadius: radii.pillFull,
      marginBottom: spacing.xs,
      overflow: 'hidden',
    },
    leadText: {
      ...typography.button,
      color: t.accentText,
    },
    leaveText: {
      ...typography.subhead,
      color: t.textSecondary,
    },
    followButton: {
      minHeight: TouchTarget.live,
      paddingHorizontal: spacing.lg,
      justifyContent: 'center',
      borderRadius: radii.pillFull,
      backgroundColor: t.accentSoft,
      overflow: 'hidden',
    },
    followText: {
      ...typography.title,
      color: t.accentText,
      fontWeight: '700',
    },
    sectionHead: {
      flexDirection: 'row',
      alignItems: 'baseline',
      justifyContent: 'space-between',
      marginTop: spacing.lg,
      marginBottom: spacing.sm,
      // La columna de las etiquetas es la del contenido de las tarjetas
      // (`spacing.md` dentro de su borde), igual que «Categorías».
      paddingHorizontal: spacing.md,
    },
    sectionLabel: {
      ...typography.sectionLabel,
      color: t.textSecondary,
    },
    seeAll: {
      ...typography.subhead,
      color: t.accentText,
      fontWeight: '600',
    },
    // El carrusel sale del margen de la lista hasta el borde de la pantalla
    // (antes se cortaba a 16 pt del borde, con un canto duro).
    stripScroll: {
      marginHorizontal: -gutter,
    },
    strip: {
      gap: spacing.sm,
      paddingHorizontal: gutter,
    },
    repCard: {
      width: 168,
      minHeight: 88,
      backgroundColor: t.card,
      borderRadius: radii.lg,
      padding: spacing.md,
      justifyContent: 'space-between',
      borderWidth: 1,
      borderColor: 'transparent',
      overflow: 'hidden',
    },
    // El repertorio EN CURSO del evento: lo que está vivo va en ámbar.
    blockNow: {
      borderColor: t.accent,
    },
    newCard: {
      width: 120,
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.xs,
      backgroundColor: 'transparent',
      borderColor: t.separator,
    },
    newCardText: {
      ...typography.subhead,
      fontWeight: '600',
      color: t.textSecondary,
      textAlign: 'center',
    },
    repMetaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      marginTop: 2,
    },
    repMeta: {
      flexShrink: 1,
      marginTop: 0,
    },
    repName: {
      ...typography.title,
      color: t.text,
    },
    blockCard: {
      minHeight: 104,
      gap: spacing.xs,
      justifyContent: 'flex-start',
    },
    // En frase, no en mayúsculas: es dato («En curso · 11:00»), no rótulo.
    blockKicker: {
      ...typography.caption,
      fontWeight: '600',
      color: t.textSecondary,
      fontVariant: ['tabular-nums'],
    },
    blockKickerNow: {
      color: t.accentText,
    },
    // Lo que ya pasó, apagado (no tachado: se puede volver a abrir).
    blockDone: {
      color: t.textMuted,
    },
  });
