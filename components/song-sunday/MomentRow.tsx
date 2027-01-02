/**
 * La casilla de una categoría de la misa. Arriba, la categoría y «Cambiar»,
 * que abre el cantoral por ella. Debajo, la canción como en cualquier lista
 * del cantoral: tocarla la abre, y la casilla la pone o la quita. A la
 * izquierda solo hay casillas: entornando los ojos se ve una lista de marcar.
 *
 * Sin marcar, la canción es una sugerencia y se lee en gris; marcada, en tinta.
 */
import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { PressableFeedback } from 'heroui-native';
import KeyTag from '@/components/song-sunday/KeyTag';
import SongNotes from '@/components/song-sunday/SongNotes';
import PressableScale from '@/components/ui/PressableScale';
import { MaterialIcons } from '@/components/ui/icons';
import { TouchTarget } from '@/constants/theme';
import { cssEasings, durations } from '@/constants/animations';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import useLargeText, { CHROME_MAX_FONT_SCALE } from '@/hooks/useLargeText';
import { useTheme } from '@/hooks/useTheme';
import { h } from '@/utils/haptics';
import { cleanSongTitle } from '@/utils/songUtils';
import {
  candidateWhy,
  type MomentSuggestion,
  type SundayCandidate,
} from '@/utils/sundaySongs';

const BOX = 26;
/** La columna de la casilla; la categoría y el título empiezan tras ella. */
const COL = TouchTarget.min + spacing.sm;
/** Alto a la vista de la línea de la categoría («Cambiar» se toca con 44). */
const HEAD = 28;
const REACH = (TouchTarget.min - HEAD) / 2;

interface Props {
  moment: MomentSuggestion;
  /** La que enseña con la casilla vacía (la última que tuvo, si tuvo). */
  offer?: SundayCandidate;
  /** Cuánto se ha cantado la que enseña («2 veces este curso…»). */
  sung?: string | null;
  first?: boolean;
  /** Al rellenarlas todas, se marcan una detrás de otra (ms de espera). */
  delay?: number;
  onToggle: (moment: MomentSuggestion, offer: SundayCandidate) => void;
  onChoose: (moment: MomentSuggestion) => void;
  onOpen: (moment: MomentSuggestion, song: SundayCandidate) => void;
}

function MomentRow({
  moment,
  offer,
  sung,
  first,
  delay = 0,
  onToggle,
  onChoose,
  onOpen,
}: Props) {
  const t = useTheme();
  const large = useLargeText();
  const still = useReducedMotion();
  const styles = useMemo(() => createStyles(t), [t]);
  const on = !!moment.chosen;
  const shown = moment.chosen ?? offer;
  const title = shown ? cleanSongTitle(shown.title) : null;
  const why = shown ? candidateWhy(shown) : null;
  const action = shown ? 'Cambiar' : 'Elegir';

  return (
    <View style={[styles.slot, !first && styles.line]}>
      <View style={styles.head}>
        <Text
          style={styles.label}
          numberOfLines={large ? 2 : 1}
          accessibilityRole="header"
          accessibilityLabel={moment.label}
        >
          {moment.emoji} {moment.label}
        </Text>
        <PressableFeedback
          onPress={() => {
            h.tap();
            onChoose(moment);
          }}
          style={styles.action}
          accessibilityRole="button"
          accessibilityLabel={`${action}, ${moment.label}`}
        >
          <PressableFeedback.Highlight />
          <Text
            style={styles.actionText}
            maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
          >
            {action}
          </Text>
        </PressableFeedback>
      </View>

      {shown && title ? (
        <View style={styles.songRow}>
          <PressableScale
            onPress={() => {
              if (on) h.remove();
              else h.add();
              onToggle(moment, shown);
            }}
            scaleTo={0.95}
            style={styles.boxTouch}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on }}
            accessibilityLabel={`${moment.label}: ${title}`}
          >
            <View
              style={[styles.box, { borderColor: on ? t.text : t.textMuted }]}
            >
              <Animated.View
                style={[
                  styles.fill,
                  // Cambia de estado, sin dedo encima: transición corta. Con
                  // «reducir movimiento», solo se funde.
                  {
                    opacity: on ? 1 : 0,
                    transform: [{ scale: on || still ? 1 : 0.9 }],
                    transitionProperty: ['opacity', 'transform'],
                    transitionDuration: durations.quick,
                    transitionDelay: still ? 0 : delay,
                    transitionTimingFunction: cssEasings.out,
                  },
                ]}
              >
                <MaterialIcons name="check" size={20} color={t.background} />
              </Animated.View>
            </View>
          </PressableScale>

          <PressableFeedback
            onPress={() => {
              h.tap();
              onOpen(moment, shown);
            }}
            style={styles.song}
            accessibilityRole="button"
            accessibilityLabel={`Ver ${[title, why, sung].filter(Boolean).join(', ')}`}
          >
            <PressableFeedback.Highlight />
            <View style={styles.text}>
              <Text
                style={[styles.title, on && styles.titleOn]}
                numberOfLines={large ? undefined : 4}
              >
                {title}
              </Text>
              <SongNotes note={why} sung={sung} />
            </View>
            <KeyTag songKey={shown.song.key} />
            <MaterialIcons name="chevron-right" size={20} color={t.textMuted} />
          </PressableFeedback>
        </View>
      ) : (
        <Text style={styles.empty}>{moment.emptyReason}</Text>
      )}
    </View>
  );
}

export default React.memo(MomentRow);

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    slot: { paddingTop: REACH, paddingBottom: REACH },
    line: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: t.separator,
    },
    head: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: HEAD,
      paddingLeft: COL,
      // Por encima de la canción: el toque de «Cambiar» baja un poco a ella.
      zIndex: 1,
    },
    label: {
      ...typography.subhead,
      fontWeight: '600',
      flex: 1,
      color: t.text,
    },
    action: {
      minHeight: TouchTarget.min,
      marginVertical: -REACH,
      justifyContent: 'center',
      paddingHorizontal: spacing.md,
      borderRadius: radii.md,
      overflow: 'hidden',
    },
    // Sin ámbar: son once, y el ámbar es de la acción de la pantalla.
    actionText: {
      ...typography.subhead,
      fontWeight: '500',
      color: t.textSecondary,
    },
    songRow: { flexDirection: 'row', alignItems: 'stretch' },
    boxTouch: {
      width: COL,
      minHeight: TouchTarget.min,
      alignItems: 'center',
      justifyContent: 'center',
    },
    box: {
      width: BOX,
      height: BOX,
      borderRadius: radii.sm,
      borderWidth: 2,
    },
    fill: {
      ...StyleSheet.absoluteFill,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: t.text,
    },
    song: {
      flex: 1,
      minWidth: 0,
      minHeight: TouchTarget.min,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingTop: spacing.xs,
      paddingBottom: spacing.sm - 2,
      paddingRight: spacing.sm + spacing.xs,
      borderRadius: radii.md,
      overflow: 'hidden',
    },
    text: { flex: 1, minWidth: 0, gap: 2 },
    // El mismo peso marcada o sin marcar: si cambia, el título se parte por
    // otro sitio y la fila salta justo al tocarla.
    title: {
      ...typography.title,
      fontWeight: '500',
      color: t.textSecondary,
    },
    titleOn: { color: t.text },
    empty: {
      ...typography.subhead,
      color: t.textMuted,
      paddingLeft: COL,
      paddingRight: spacing.md,
      paddingBottom: spacing.sm,
    },
  });
