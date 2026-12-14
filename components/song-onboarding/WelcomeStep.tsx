/**
 * Bienvenida del cantoral: lo primero que se ve al abrir la app por primera
 * vez. «El atril de noche»: un saludo grande, una frase, tres líneas de lo
 * que hay aquí y, abajo, a mano del pulgar, la única pregunta que importa
 * (¿cantas o tocas?) o empezar ya.
 *
 * Sin tarjetas ni iconos en cuadraditos: una lista con filetes finos, como
 * las de iOS. Alineado a la izquierda (se lee como un texto, no como un
 * cartel). El saludo (hora del día) sale de `welcomeGreeting`
 * (`utils/cantoralOnboarding.ts`), sin su emoji.
 */
import React, { useMemo } from 'react';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { PressableFeedback } from 'heroui-native';
import { MaterialIcons } from '@/components/ui/icons';
import AppPrimaryButton from '@/components/ui/AppPrimaryButton';
import { useTheme } from '@/hooks/useTheme';
import { useListVocab } from '@/hooks/useListVocab';
import { welcomeGreeting } from '@/utils/cantoralOnboarding';
import { extractTrailingEmoji } from '@/utils/songUtils';
import { durations, motionEasings } from '@/constants/animations';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { h } from '@/utils/haptics';

const ICON = require('@/assets/images/icon.png');

/** Tamaño del icono de la app en la bienvenida. */
const ICON_SIZE = 64;
/** Tres bloques (saludo, lista, acciones), uno detrás de otro. */
const STAGGER_MS = 60;
/** Lo que suben al entrar: poco, es un texto que aparece, no una caída. */
const RISE = 12;
/** Ancho de lectura de la columna en el iPad. */
const MAX_WIDTH = 480;

export default function WelcomeStep({
  mode,
  questions,
  onCustomize,
  onSkip,
}: {
  mode: 'normal' | 'navidad';
  /** Cuántas preguntas vienen después (para no prometer de más). */
  questions: number;
  onCustomize: () => void;
  onSkip: () => void;
}) {
  const t = useTheme();
  const v = useListVocab();
  // El saludo se fija al montar: no cambia de «tardes» a «noches» delante.
  const hello = useMemo(
    () =>
      extractTrailingEmoji(welcomeGreeting(new Date(), mode).hello).cleanText,
    [mode],
  );
  const lines: { icon: keyof typeof MaterialIcons.glyphMap; text: string }[] = [
    { icon: 'library-music', text: 'Letra y acordes, también sin red' },
    { icon: 'queue-music', text: `${v.Many} que se comparten con un QR` },
    { icon: 'sensors', text: 'En directo, las canciones te llegan solas' },
  ];
  const enter = (i: number) =>
    FadeInDown.duration(durations.slow)
      .easing(motionEasings.out)
      .withInitialValues({ opacity: 0, transform: [{ translateY: RISE }] })
      .delay(i * STAGGER_MS);

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <Animated.View entering={enter(0)} style={styles.column}>
          <Image
            source={ICON}
            style={[styles.icon, { borderColor: t.separator }]}
            accessibilityIgnoresInvertColors
            accessible={false}
          />
          <Text
            style={[styles.title, { color: t.text }]}
            accessibilityRole="header"
          >
            {hello}
          </Text>
          <Text style={[styles.lead, { color: t.textSecondary }]}>
            {mode === 'navidad'
              ? 'El cantoral de MCM, listo para los Villancicos Solidarios.'
              : 'El cantoral de MCM, para estudiar, preparar la misa y cantar en directo.'}
          </Text>
        </Animated.View>

        <Animated.View
          entering={enter(1)}
          style={[styles.column, styles.list, { borderColor: t.separator }]}
        >
          {lines.map((l, i) => (
            <View
              key={l.icon}
              style={[
                styles.line,
                i > 0 && styles.lineDivider,
                { borderColor: t.separator },
              ]}
            >
              <MaterialIcons name={l.icon} size={20} color={t.icon} />
              <Text style={[styles.lineText, { color: t.text }]}>{l.text}</Text>
            </View>
          ))}
        </Animated.View>
      </ScrollView>

      <Animated.View entering={enter(2)} style={styles.actionsWrap}>
        <View style={[styles.column, styles.actions]}>
          <AppPrimaryButton
            label="Elegir voz o instrumento"
            icon="music-note"
            iconPosition="left"
            color={t.accent}
            textColor={t.onAccent}
            onPress={onCustomize}
            accessibilityLabel={`Decir si cantas o qué tocas: una pregunta (hasta ${questions} si quieres más ajustes)`}
          />
          <Text style={[styles.hint, { color: t.textMuted }]}>
            Con la voz, solo la letra; con un instrumento, sus acordes.
          </Text>
          <PressableFeedback
            onPress={() => {
              h.tap();
              onSkip();
            }}
            style={styles.skip}
            accessibilityRole="button"
            accessibilityLabel="Empezar con lo de serie"
          >
            <PressableFeedback.Highlight />
            <Text style={[styles.skipText, { color: t.text }]}>Empezar ya</Text>
          </PressableFeedback>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  // El contenido se queda en el tercio de arriba-centro; si no cabe (letra
  // del sistema enorme), se desplaza.
  scroll: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
  },
  column: {
    width: '100%',
    maxWidth: MAX_WIDTH,
    alignSelf: 'center',
  },
  icon: {
    width: ICON_SIZE,
    height: ICON_SIZE,
    borderRadius: radii.lg,
    // Un filete fino: el icono es oscuro y sobre la tinta del fondo no se
    // veía dónde acababa.
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: spacing.lg,
  },
  title: { ...typography.h0 },
  lead: {
    ...typography.body,
    lineHeight: 22,
    marginTop: spacing.sm,
  },
  list: {
    marginTop: spacing.xl,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: TouchTarget.min + spacing.xs,
    paddingVertical: spacing.sm,
  },
  lineDivider: { borderTopWidth: StyleSheet.hairlineWidth },
  lineText: { ...typography.body, flex: 1 },
  // Las acciones, en la misma columna que el texto (también en el iPad).
  actionsWrap: { paddingHorizontal: spacing.lg },
  actions: {
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
    gap: spacing.sm,
  },
  hint: {
    ...typography.footnote,
    textAlign: 'center',
  },
  skip: {
    minHeight: TouchTarget.min,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.pillFull,
    overflow: 'hidden',
  },
  skipText: { ...typography.button },
});
