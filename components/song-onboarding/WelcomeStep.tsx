/**
 * Bienvenida del cantoral: lo primero que se ve al abrir la app por primera
 * vez. Saluda, cuenta en tres líneas qué hay aquí y da dos caminos:
 * personalizar (las preguntas del onboarding, con la canción de muestra) o
 * quedarse con lo de serie y empezar ya.
 *
 * El saludo (hora del día, Navidad) es puro: `welcomeGreeting` en
 * `utils/cantoralOnboarding.ts`.
 */
import React, { useMemo } from 'react';
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { PressableFeedback } from 'heroui-native';
import { MaterialIcons } from '@/components/ui/icons';
import AppPrimaryButton from '@/components/ui/AppPrimaryButton';
import { useTheme } from '@/hooks/useTheme';
import { welcomeGreeting } from '@/utils/cantoralOnboarding';
import { durations } from '@/constants/animations';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { h } from '@/utils/haptics';

const ICON = require('@/assets/images/icon.png');

/** Tamaño del icono de la app en la bienvenida. */
const ICON_SIZE = 80;
/** Cada línea entra un poco después de la anterior. */
const STAGGER_MS = 70;

interface Feature {
  icon: keyof typeof MaterialIcons.glyphMap;
  title: string;
  desc: string;
}

const FEATURES: Feature[] = [
  {
    icon: 'library-music',
    title: 'Todo el cantoral, sin red',
    desc: 'Letra y acordes, transporte y cejilla. Funciona en modo avión.',
  },
  {
    icon: 'queue-music',
    title: 'Tus playlists',
    desc: 'Prepara la misa o el ensayo y compártela con un enlace o un QR.',
  },
  {
    icon: 'sensors',
    title: 'En directo con tu coro',
    desc: 'Quien dirige pasa las canciones y a ti te llegan solas.',
  },
];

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
  // El saludo se fija al montar: no cambia de «tardes» a «noches» delante.
  const greeting = useMemo(() => welcomeGreeting(new Date(), mode), [mode]);
  const enter = (i: number) =>
    FadeInDown.duration(durations.slow).delay(i * STAGGER_MS);

  return (
    <View style={styles.root}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.content}>
          <Animated.View entering={enter(0)} style={styles.iconWrap}>
            <View style={[styles.glow, { backgroundColor: t.accentSoft }]} />
            <Image
              source={ICON}
              style={styles.icon}
              accessibilityIgnoresInvertColors
              accessible={false}
            />
          </Animated.View>

          <Animated.Text
            entering={enter(1)}
            style={[styles.hello, { color: t.accentText }]}
          >
            {greeting.hello}
          </Animated.Text>
          <Animated.Text
            entering={enter(2)}
            style={[styles.title, { color: t.text }]}
            accessibilityRole="header"
          >
            {greeting.title}
          </Animated.Text>
          <Animated.Text
            entering={enter(3)}
            style={[styles.subtitle, { color: t.textSecondary }]}
          >
            {greeting.subtitle}
          </Animated.Text>

          <View style={styles.features}>
            {FEATURES.map((f, i) => (
              <Animated.View
                key={f.title}
                entering={enter(4 + i)}
                style={[styles.feature, { backgroundColor: t.card }]}
              >
                <View
                  style={[
                    styles.featureIcon,
                    { backgroundColor: t.accentSoft },
                  ]}
                >
                  <MaterialIcons name={f.icon} size={22} color={t.accentText} />
                </View>
                <View style={styles.featureText}>
                  <Text style={[styles.featureTitle, { color: t.text }]}>
                    {f.title}
                  </Text>
                  <Text
                    style={[styles.featureDesc, { color: t.textSecondary }]}
                  >
                    {f.desc}
                  </Text>
                </View>
              </Animated.View>
            ))}
          </View>
        </View>
      </ScrollView>

      <Animated.View entering={enter(8)} style={styles.actions}>
        <Text style={[styles.question, { color: t.text }]}>
          ¿Cantas o tocas?
        </Text>
        <AppPrimaryButton
          label="Decir qué toco"
          icon="music-note"
          iconPosition="left"
          color={t.accent}
          textColor={t.onAccent}
          onPress={onCustomize}
          accessibilityLabel={`Decir qué toco o si canto: una pregunta (hasta ${questions} si quieres más ajustes)`}
        />
        <Text style={[styles.hint, { color: t.textMuted }]}>
          Una pregunta y listo: con la voz, solo la letra; con un instrumento,
          sus acordes y su cejilla.
        </Text>
        <PressableFeedback
          onPress={() => {
            h.tap();
            onSkip();
          }}
          style={styles.skip}
          accessibilityRole="button"
          accessibilityLabel="Quedarme como viene y empezar"
        >
          <PressableFeedback.Highlight />
          <Text style={[styles.skipText, { color: t.accentText }]}>
            Así me vale, ¡vamos allá!
          </Text>
        </PressableFeedback>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flexGrow: 1, justifyContent: 'center' },
  content: {
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
    alignItems: 'center',
  },
  iconWrap: {
    width: ICON_SIZE * 1.5,
    height: ICON_SIZE * 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  glow: {
    position: 'absolute',
    width: ICON_SIZE * 1.5,
    height: ICON_SIZE * 1.5,
    borderRadius: radii.pillFull,
  },
  icon: {
    width: ICON_SIZE,
    height: ICON_SIZE,
    borderRadius: radii.xl,
  },
  hello: {
    ...typography.sectionLabel,
    marginBottom: spacing.sm,
  },
  title: {
    ...typography.h1,
    textAlign: 'center',
  },
  subtitle: {
    ...typography.body,
    textAlign: 'center',
    marginTop: spacing.sm,
  },
  features: {
    alignSelf: 'stretch',
    gap: spacing.sm,
    marginTop: spacing.md,
  },
  feature: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm + spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: radii.lg,
  },
  featureIcon: {
    width: TouchTarget.min,
    height: TouchTarget.min,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureText: { flex: 1 },
  featureTitle: { ...typography.title },
  featureDesc: { ...typography.subhead, marginTop: 2 },
  actions: {
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
    gap: spacing.sm,
  },
  question: {
    ...typography.h3,
    textAlign: 'center',
    marginBottom: spacing.xs,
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
  },
  skipText: { ...typography.button },
});
