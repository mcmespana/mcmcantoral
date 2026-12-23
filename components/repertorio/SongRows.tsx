/**
 * Las filas de una lista: para tocar (`SongRow`), para ordenarla y quitar
 * (`EditRow`) y las pausas. La misma lista cambia de unas a otras al tocar
 * «Editar», sin salir de la pantalla.
 */
import React, { useMemo } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { PressableFeedback } from 'heroui-native';
import { useReorderableDrag } from 'react-native-reorderable-list';
import SungDots from '@/components/playlist/SungDots';
import VoicingLine from '@/components/song-detail/VoicingLine';
import { MaterialIcons } from '@/components/ui/icons';
import { useTheme } from '@/hooks/useTheme';
import type { SongHistory } from '@/utils/choirHistory';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { h } from '@/utils/haptics';

type Voicing = React.ComponentProps<typeof VoicingLine>;

export interface SongRowInfo {
  number: number;
  title: string;
  /** Está en el cantoral de este aparato. */
  known: boolean;
  notes?: string;
  voicing: Voicing;
  a11y: string;
  /** Lo cantado hace poco (`null`: sin puntos). */
  sung?: SongHistory | null;
}

function SongText({ info, styles }: { info: SongRowInfo; styles: Styles }) {
  return (
    <>
      <Text style={styles.num}>{info.number}</Text>
      <View style={styles.flex}>
        <Text
          style={[styles.songTitle, !info.known && styles.missing]}
          numberOfLines={2}
        >
          {info.title}
        </Text>
        <VoicingLine {...info.voicing} />
        {info.notes || !info.known ? (
          <Text style={styles.notes} numberOfLines={2}>
            {!info.known ? 'No está en tu cantoral · ' : ''}
            {info.notes ?? ''}
          </Text>
        ) : null}
        {info.sung !== null ? <SungDots history={info.sung} /> : null}
      </View>
    </>
  );
}

export function SongRow({
  info,
  onPress,
  onLongPress,
}: {
  info: SongRowInfo;
  onPress: () => void;
  /** Mantenerla pulsada empieza a editar. */
  onLongPress?: () => void;
}) {
  const styles = useStyles();
  return (
    <PressableFeedback
      onPress={onPress}
      onLongPress={onLongPress}
      style={styles.row}
      accessibilityRole="button"
      accessibilityLabel={info.a11y}
    >
      <PressableFeedback.Highlight />
      <SongText info={info} styles={styles} />
    </PressableFeedback>
  );
}

export function BreakRow({ text }: { text: string }) {
  const styles = useStyles();
  return (
    <View style={styles.breakRow} accessibilityRole="text">
      <View style={styles.breakLine} />
      <Text style={styles.breakText}>{text}</Text>
      <View style={styles.breakLine} />
    </View>
  );
}

interface EditRowProps {
  /** Una canción, o el texto de una pausa. */
  info: SongRowInfo | string;
  isFirst: boolean;
  isLast: boolean;
  onMove: (by: -1 | 1) => void;
  onRemove: () => void;
}

function EditRowBase({
  info,
  isFirst,
  isLast,
  onMove,
  onRemove,
  drag,
}: EditRowProps & { drag?: () => void }) {
  const t = useTheme();
  const styles = useStyles();
  const name = typeof info === 'string' ? info : info.title;
  const button = (
    icon: 'keyboard-arrow-up' | 'keyboard-arrow-down' | 'close',
    label: string,
    onPress: () => void,
    off = false,
  ) => (
    <PressableFeedback
      onPress={onPress}
      isDisabled={off}
      style={[styles.button, off && styles.off]}
      accessibilityRole="button"
      accessibilityLabel={`${label} «${name}»`}
    >
      <PressableFeedback.Highlight />
      <MaterialIcons
        name={icon}
        size={24}
        color={icon === 'close' ? t.danger : t.textSecondary}
      />
    </PressableFeedback>
  );
  return (
    <PressableFeedback
      onLongPress={
        drag
          ? () => {
              h.select();
              drag();
            }
          : undefined
      }
      delayLongPress={180}
      style={[styles.row, styles.editRow]}
      accessible={false}
    >
      {drag ? (
        <MaterialIcons name="drag-handle" size={24} color={t.textMuted} />
      ) : null}
      {typeof info === 'string' ? (
        <Text style={[styles.breakText, styles.flex]}>{info}</Text>
      ) : (
        <SongText info={info} styles={styles} />
      )}
      {drag ? null : (
        <>
          {button('keyboard-arrow-up', 'Subir', () => onMove(-1), isFirst)}
          {button('keyboard-arrow-down', 'Bajar', () => onMove(1), isLast)}
        </>
      )}
      {button('close', 'Quitar', onRemove)}
    </PressableFeedback>
  );
}

/** En el móvil se arrastra (`ReorderableList`); en la web, con ↑ y ↓. */
function DragRow(props: EditRowProps) {
  return <EditRowBase {...props} drag={useReorderableDrag()} />;
}
export const EditRow: React.FC<EditRowProps> =
  Platform.OS === 'web' ? EditRowBase : DragRow;

type Styles = ReturnType<typeof createStyles>;
function useStyles(): Styles {
  const t = useTheme();
  return useMemo(() => createStyles(t), [t]);
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    flex: { flex: 1, minWidth: 0 },
    row: {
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
    editRow: { paddingRight: spacing.xs, gap: spacing.sm },
    button: {
      width: TouchTarget.min,
      height: TouchTarget.min,
      borderRadius: radii.pillFull,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    off: { opacity: 0.3 },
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
