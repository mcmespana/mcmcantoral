/**
 * Lo de arriba de Inicio (`03-diseno-y-flujos.md` §4.1), encima de las
 * categorías del cantoral, en el orden de `09-directo-sencillo.md` §4:
 *
 *  1. **Tu directo**, si estás dentro.
 *  2. **Tu coro está en directo** (`choirs/<id>/live`): «Seguir» en 1 toque.
 *  3. **Evento** (modo Navidad, `songs/cantoralConfig`): título, sitio, fecha
 *     y sus bloques; «Unirme al directo» (si aún no ha empezado, espera y
 *     entra solo) y, discreto, «Dirigir» con el código del evento.
 *  4. **Repertorios**: el activo primero; «Ver todos».
 *
 * Si el directo de tu coro ES el del evento, sale una sola tarjeta. Funcional,
 * no decorativo (T-08): en modo normal solo salen los directos (si los hay) y
 * los repertorios.
 */
import React, { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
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
import EventLeadSheet from '@/components/live/EventLeadSheet';
import { openCantoral } from '@/utils/cantoralNavigation';
import { formatDuration } from '@/utils/songCategories';
import { repertorioMeta, shortDate } from '@/utils/repertorioMeta';
import { hasEventLead } from '@/services/live/eventLead';
import { homeLiveCards, type ChoirLive } from '@/services/live/forYou';
import type { Repertorio } from '@/services/repertorios';
import type { CantoralEvent } from '@/utils/cantoralConfig';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { h } from '@/utils/haptics';

export { repertorioMeta, shortDate } from '@/utils/repertorioMeta';

/**
 * Los bloques del evento en el orden del día. `shown` (la tarjeta) cae a
 * todos los bloques si el evento no nombra ninguno que case; `own` son solo
 * los suyos, los que se ofrecen al abrir su directo (`09` §3: un evento sin
 * `packs`, como el de los ensayos, se dirige con una lista propia).
 */
export function useEventBlocks(event: CantoralEvent | undefined): {
  shown: Repertorio[];
  own: Repertorio[];
} {
  const reps = useRepertorios();
  return useMemo(() => {
    if (!event) return { shown: [], own: [] };
    const byRef = new Map(reps.packs.map((p) => [p.source?.ref, p]));
    const listed = event.packs
      .map((id) => byRef.get(id))
      .filter((p): p is Repertorio => !!p);
    return { shown: listed.length ? listed : reps.packs, own: listed };
  }, [event, reps.packs]);
}

export default function HomeSections() {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const config = useCantoralConfig();
  const v = useListVocab();
  const choir = useChoirSession();
  const reps = useRepertorios();
  const live = useLive();
  const choirLive = useChoirLive();
  const [joinKey, setJoinKey] = useState<string | null>(null);
  const [leading, setLeading] = useState(false);

  const event = config.event;
  const navidad = config.effectiveMode === 'navidad' && !!event;
  const { shown: eventPacks, own: eventBlocks } = useEventBlocks(event);

  const ordered = useMemo(() => {
    const active = reps.list.find((r) => r.id === reps.activeId);
    return active
      ? [active, ...reps.list.filter((r) => r.id !== active.id)]
      : reps.list;
  }, [reps.list, reps.activeId]);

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
  const liveLabel =
    live.role === 'master'
      ? 'Estás dirigiendo'
      : `Sigues a ${live.view.state?.by.name || choir.session?.master?.name || 'quien dirige'}`;
  const liveTitle =
    live.view.state?.repertorio.name ||
    choir.session?.choirName ||
    `Directo ${choir.code ?? live.localSession?.key ?? ''}`;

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
              onPress={() => openCantoral('SelectedSongs')}
              style={[styles.card, styles.liveCard]}
              accessibilityRole="button"
              accessibilityLabel={`En directo. ${liveLabel}`}
            >
              <PressableFeedback.Highlight />
              <View style={styles.liveDot} />
              <View style={styles.flex}>
                <Text style={styles.kicker}>EN DIRECTO</Text>
                <Text style={styles.cardTitle} numberOfLines={1}>
                  {liveTitle}
                </Text>
                <Text style={styles.cardMeta}>{liveLabel}</Text>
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
              <View style={styles.liveDot} />
              <View style={styles.flex}>
                <Text style={styles.kicker}>TU CORO ESTÁ EN DIRECTO</Text>
                <Text style={styles.cardTitle} numberOfLines={1}>
                  {c.title}
                </Text>
                {c.by?.name ? (
                  <Text style={styles.cardMeta}>dirige {c.by.name}</Text>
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
        const canLead = hasEventLead(event) && !inLive;
        return (
          <View key="event" style={[styles.card, styles.eventCard]}>
            <Text style={styles.kicker}>
              {[shortDate(event.date), event.place]
                .filter(Boolean)
                .join(' · ')
                .toUpperCase()}
            </Text>
            <Text style={styles.eventTitle}>{event.title}</Text>
            {card.choirLive ? (
              <View style={styles.eventLive}>
                <View style={styles.liveDot} />
                <Text style={styles.cardMeta}>
                  Tu coro está en directo
                  {card.choirLive.by?.name
                    ? ` · dirige ${card.choirLive.by.name}`
                    : ''}
                </Text>
              </View>
            ) : null}
            {event.liveKey && !inLive ? (
              <PressableFeedback
                onPress={() => {
                  h.tap();
                  setJoinKey(event.liveKey ?? null);
                }}
                style={styles.joinButton}
                accessibilityRole="button"
                accessibilityLabel="Unirme al directo del evento"
              >
                <PressableFeedback.Highlight />
                <MaterialIcons name="sensors" size={22} color={t.onAccent} />
                <Text style={styles.joinText}>Unirme al directo</Text>
              </PressableFeedback>
            ) : null}
            {canLead ? (
              <PressableFeedback
                onPress={() => {
                  h.tap();
                  setLeading(true);
                }}
                style={styles.leadButton}
                accessibilityRole="button"
                accessibilityLabel="Dirigir el directo del evento (pide su código)"
              >
                <PressableFeedback.Highlight />
                <Text style={styles.leadText}>Dirigir</Text>
              </PressableFeedback>
            ) : null}
            {eventPacks.map((pack, i) => {
              const d = reps.durationOf(pack);
              return (
                <PressableFeedback
                  key={pack.id}
                  onPress={() => openCantoral('Repertorio', { id: pack.id })}
                  style={[styles.packRow, i > 0 && styles.packDivider]}
                  accessibilityRole="button"
                  accessibilityLabel={`Bloque ${pack.name}`}
                >
                  <PressableFeedback.Highlight />
                  <View style={styles.flex}>
                    <Text style={styles.packTitle} numberOfLines={1}>
                      {pack.name}
                    </Text>
                    <Text style={styles.cardMeta}>
                      {repertorioMeta(pack, d.seconds, d.unknownSongs)}
                    </Text>
                  </View>
                  <MaterialIcons
                    name="chevron-right"
                    size={20}
                    color={t.textMuted}
                  />
                </PressableFeedback>
              );
            })}
          </View>
        );
      })}

      <View style={styles.sectionHead}>
        <Text style={styles.sectionLabel} accessibilityRole="header">
          {v.Many}
        </Text>
        <PressableFeedback
          onPress={() => openCantoral('Repertorios')}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={`${v.seeAll} ${v.many === 'playlists' ? 'las' : 'los'} ${v.many}`}
        >
          <Text style={styles.seeAll}>{v.seeAll}</Text>
        </PressableFeedback>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.strip}
      >
        {ordered.map((rep) => {
          const d = reps.durationOf(rep);
          const active = rep.id === reps.activeId;
          return (
            <PressableFeedback
              key={rep.id}
              onPress={() => openCantoral('Repertorio', { id: rep.id })}
              style={[styles.repCard, active && styles.repCardActive]}
              accessibilityRole="button"
              accessibilityLabel={`${displayListName(rep.name, v)}${active ? ', el que estás usando' : ''}`}
            >
              <PressableFeedback.Highlight />
              <Text style={styles.repName} numberOfLines={2}>
                {displayListName(rep.name, v)}
              </Text>
              <Text style={styles.cardMeta} numberOfLines={1}>
                {rep.date ? `${shortDate(rep.date)} · ` : ''}
                {repertorioMeta(rep, d.seconds, d.unknownSongs)}
              </Text>
            </PressableFeedback>
          );
        })}
      </ScrollView>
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

/** Duración legible de un repertorio («38 min» o «1:02:05»). */
export function repertorioDurationLabel(seconds: number): string {
  return seconds >= 3600
    ? formatDuration(seconds)
    : `${Math.round(seconds / 60)} min`;
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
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
    liveDot: {
      width: 12,
      height: 12,
      borderRadius: radii.pillFull,
      backgroundColor: t.live,
    },
    kicker: {
      ...typography.overline,
      color: t.accentText,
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
    eventLive: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      marginTop: spacing.xs,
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
    packRow: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: TouchTarget.min,
      paddingVertical: spacing.sm,
    },
    packDivider: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: t.separator,
    },
    packTitle: {
      ...typography.body,
      fontWeight: '600',
      color: t.text,
    },
    sectionHead: {
      flexDirection: 'row',
      alignItems: 'baseline',
      justifyContent: 'space-between',
      marginTop: spacing.lg,
      marginBottom: spacing.sm,
      paddingHorizontal: spacing.xs,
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
    strip: {
      gap: spacing.sm,
      paddingRight: spacing.md,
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
    repCardActive: {
      borderColor: t.accent,
    },
    repName: {
      ...typography.title,
      color: t.text,
    },
  });
