/**
 * «¿Quieres los acordes?»: a quien SIGUE un directo y nunca ha dicho qué toca
 * (se saltó la bienvenida), una vez y a dos toques. Casi todo el que sigue
 * solo canta y se quedaba con los acordes puestos sin saber que se quitan
 * (concierto del 22/12/2026).
 *
 * No para nada: va con las cintas del directo, encima de la barra, y la letra
 * se corre. «Solo canto» quita los acordes; «Toco» los deja y pregunta qué
 * (lo mismo que «¿Qué tocas?» de Ajustes). Cerrarla cuenta como contestar.
 */
import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PressableFeedback } from 'heroui-native';
import { MaterialIcons } from '@/components/ui/icons';
import {
  InstrumentPicker,
  useMyInstrument,
} from '@/components/live/LivePrefsSettings';
import { useLive } from '@/contexts/LiveContext';
import { useSettings } from '@/contexts/SettingsContext';
import { useTheme } from '@/hooks/useTheme';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { h } from '@/utils/haptics';

/** ¿Hay que preguntárselo? (sigue, no ha contestado y ve acordes). */
export function useChordsAsk(): boolean {
  const { role, prefs } = useLive();
  const { settings } = useSettings();
  const mine = useMyInstrument();
  return (
    role === 'follower' &&
    !prefs.chordsAsked &&
    mine.id === null &&
    settings.chordsVisible
  );
}

export default function ChordsAsk() {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const { setPrefs } = useLive();
  const mine = useMyInstrument();
  const [playing, setPlaying] = useState(false);
  const close = () => setPrefs({ chordsAsked: true });

  return (
    <View style={styles.card} accessibilityLiveRegion="polite">
      <View style={styles.head}>
        <Text style={styles.title}>
          {playing ? '¿Qué tocas?' : '¿Cantas o tocas?'}
        </Text>
        <PressableFeedback
          onPress={() => {
            h.tap();
            close();
          }}
          style={styles.close}
          accessibilityRole="button"
          accessibilityLabel="Cerrar y dejar los acordes"
        >
          <PressableFeedback.Highlight />
          <MaterialIcons name="close" size={24} color={t.textSecondary} />
        </PressableFeedback>
      </View>
      {playing ? (
        <InstrumentPicker onPick={close} />
      ) : (
        <View style={styles.row}>
          <Option
            icon="lyrics"
            title="Solo canto"
            help="Sin acordes"
            onPress={() => {
              h.success();
              mine.choose('voz');
              close();
            }}
            styles={styles}
            t={t}
          />
          <Option
            icon="music-note"
            title="Toco"
            help="Con acordes"
            onPress={() => {
              h.select();
              setPlaying(true);
            }}
            styles={styles}
            t={t}
          />
        </View>
      )}
    </View>
  );
}

function Option({
  icon,
  title,
  help,
  onPress,
  styles,
  t,
}: {
  icon: keyof typeof MaterialIcons.glyphMap;
  title: string;
  help: string;
  onPress: () => void;
  styles: ReturnType<typeof createStyles>;
  t: ReturnType<typeof useTheme>;
}) {
  return (
    <PressableFeedback
      onPress={onPress}
      style={styles.option}
      accessibilityRole="button"
      accessibilityLabel={`${title}: ${help.toLowerCase()}`}
    >
      <PressableFeedback.Highlight />
      <MaterialIcons name={icon} size={24} color={t.accentText} />
      <View style={styles.flex}>
        <Text style={styles.optionTitle}>{title}</Text>
        <Text style={styles.help}>{help}</Text>
      </View>
    </PressableFeedback>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    flex: { flex: 1 },
    card: {
      borderRadius: radii.lg,
      backgroundColor: t.cardRaised,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: t.separator,
      padding: spacing.md,
      gap: spacing.sm,
    },
    head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    title: { ...typography.title, color: t.text, flex: 1 },
    close: {
      width: TouchTarget.min,
      height: TouchTarget.min,
      borderRadius: radii.pillFull,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    row: { flexDirection: 'row', gap: spacing.sm },
    option: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      minHeight: TouchTarget.live,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      borderRadius: radii.md,
      backgroundColor: t.card,
      overflow: 'hidden',
    },
    optionTitle: { ...typography.title, color: t.text },
    help: { ...typography.caption, color: t.textSecondary },
  });
