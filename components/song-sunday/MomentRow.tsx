/**
 * La casilla de un momento de la misa. Tres zonas, siempre las mismas:
 *
 *  - la **casilla**: marca la sugerencia o la deja vacía;
 *  - el **centro**: abre la lista para elegir otra;
 *  - la **letra**: abre la canción, también antes de elegirla.
 *
 * Vacía, la sugerencia se lee en gris; marcada, en tinta.
 */
import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { PressableFeedback } from 'heroui-native';
import PressableScale from '@/components/ui/PressableScale';
import { MaterialIcons } from '@/components/ui/icons';
import { TouchTarget } from '@/constants/theme';
import { durations } from '@/constants/animations';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { useTheme } from '@/hooks/useTheme';
import { h } from '@/utils/haptics';
import { cleanSongTitle } from '@/utils/songUtils';
import {
  candidateWhy,
  type MomentSuggestion,
  type SundayCandidate,
} from '@/utils/sundaySongs';

const BOX = 26;

interface Props {
  moment: MomentSuggestion;
  /** La que enseña con la casilla vacía (la última que tuvo, si tuvo). */
  offer?: SundayCandidate;
  /** Cuánto se ha cantado la que enseña («2 veces este curso…»). */
  sung?: string | null;
  first?: boolean;
  onToggle: (moment: MomentSuggestion, offer?: SundayCandidate) => void;
  onChoose: (moment: MomentSuggestion) => void;
  onOpen: (song: SundayCandidate) => void;
}

function MomentRow({
  moment,
  offer,
  sung,
  first,
  onToggle,
  onChoose,
  onOpen,
}: Props) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const on = !!moment.chosen;
  const shown = moment.chosen ?? offer;
  const title = shown ? cleanSongTitle(shown.title) : null;
  const details = shown ? [candidateWhy(shown), sung].filter(Boolean) : [];

  return (
    <View style={[styles.row, !first && styles.line]}>
      <PressableScale
        onPress={() => {
          if (on) h.remove();
          else if (shown) h.add();
          else h.tap();
          onToggle(moment, shown);
        }}
        scaleTo={0.95}
        style={styles.boxTouch}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: on }}
        accessibilityLabel={
          title ? `${moment.label}: ${title}` : `${moment.label}, vacía`
        }
      >
        <View style={[styles.box, { borderColor: on ? t.text : t.textMuted }]}>
          <Animated.View
            style={[
              styles.fill,
              // Cambia de estado, sin dedo encima: transición corta.
              {
                opacity: on ? 1 : 0,
                transform: [{ scale: on ? 1 : 0.9 }],
                transitionProperty: ['opacity', 'transform'],
                transitionDuration: durations.quick,
                transitionTimingFunction: 'ease-out',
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
          onChoose(moment);
        }}
        style={styles.center}
        accessibilityRole="button"
        accessibilityLabel={`${moment.label}: elegir ${on ? 'otra' : 'canción'}`}
      >
        <PressableFeedback.Highlight />
        <Text style={styles.label}>{moment.label}</Text>
        <Text
          style={[styles.title, on ? styles.titleOn : styles.titleOff]}
          numberOfLines={2}
        >
          {title ?? 'Elegir canción'}
        </Text>
        {details.length || (!shown && moment.emptyReason) ? (
          <Text style={styles.why} numberOfLines={2}>
            {details.length ? details.join('\n') : moment.emptyReason}
          </Text>
        ) : null}
      </PressableFeedback>

      {shown ? (
        <PressableFeedback
          onPress={() => {
            h.tap();
            onOpen(shown);
          }}
          style={styles.open}
          accessibilityRole="button"
          accessibilityLabel={`Ver la letra de ${title}`}
        >
          <MaterialIcons name="lyrics" size={22} color={t.textSecondary} />
        </PressableFeedback>
      ) : null}
    </View>
  );
}

export default React.memo(MomentRow);

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center' },
    line: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: t.separator,
    },
    boxTouch: {
      width: TouchTarget.min + spacing.sm,
      alignSelf: 'stretch',
      minHeight: TouchTarget.live,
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
    center: {
      flex: 1,
      minWidth: 0,
      minHeight: TouchTarget.live,
      justifyContent: 'center',
      paddingVertical: spacing.sm + spacing.xs,
      gap: 2,
    },
    label: { ...typography.caption, color: t.textSecondary },
    title: { ...typography.title },
    titleOn: { color: t.text },
    titleOff: { fontWeight: '400', color: t.textSecondary },
    why: { ...typography.caption, color: t.textMuted },
    open: {
      width: TouchTarget.min + spacing.xs,
      alignSelf: 'stretch',
      minHeight: TouchTarget.min,
      alignItems: 'center',
      justifyContent: 'center',
    },
  });
