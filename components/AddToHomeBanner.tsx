/**
 * «Instala el cantoral» (solo web). Una tarjeta pequeña con el icono de la
 * app, para qué sirve instalarla y un botón:
 *
 * - Chrome/Edge/Android: el aviso nativo de instalación (`beforeinstallprompt`).
 * - Safari de iPhone/iPad: no hay aviso que lanzar, así que se explica el
 *   gesto (Compartir → «Añadir a pantalla de inicio»).
 *
 * En el móvil va abajo, por encima de la barra inferior; en escritorio, en la
 * esquina de abajo a la derecha, con ancho de tarjeta (antes era una franja
 * centrada con el texto montado sobre la ✕). Se cierra para siempre con la ✕
 * o al instalar (`localStorage`).
 */
import React, { useEffect, useState } from 'react';
import { Image, Platform, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { PressableFeedback } from 'heroui-native';
import { MaterialIcons } from '@/components/ui/icons';
import { BOTTOM_BAR_SPACE } from '@/components/ui/BottomBar';
import { useTheme } from '@/hooks/useTheme';
import { useResponsiveLayout } from '@/hooks/useResponsiveLayout';
import { durations } from '@/constants/animations';
import { TouchTarget } from '@/constants/theme';
import { radii, shadows } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';

const ICON = require('@/assets/images/icon-192.png');
const DISMISS_KEY = 'addToHomeDismissed';
/** Lado del icono de la app en la tarjeta. */
const ICON_SIZE = 48;
/** Espera antes de enseñar la ayuda de Safari. */
const SHOW_AFTER_MS = 2500;
/** Ancho de la tarjeta en escritorio / tablet. */
const CARD_WIDTH = 380;

interface InstallPromptEvent extends Event {
  prompt: () => void;
  userChoice: Promise<unknown>;
}

function readDismissed(): boolean {
  try {
    return window.localStorage.getItem(DISMISS_KEY) === 'true';
  } catch {
    return false;
  }
}

function saveDismissed() {
  try {
    window.localStorage.setItem(DISMISS_KEY, 'true');
  } catch {
    // Navegación privada: se volverá a ver la próxima vez, sin más.
  }
}

export default function AddToHomeScreenPrompt() {
  const [visible, setVisible] = useState(false);
  const [installEvent, setInstallEvent] = useState<InstallPromptEvent | null>(
    null,
  );
  const t = useTheme();
  const { isWide } = useResponsiveLayout();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const ua = window.navigator.userAgent;
    const isIOS =
      /iPhone|iPad|iPod/i.test(ua) ||
      // iPadOS se presenta como Mac: se reconoce por la pantalla táctil.
      (/Macintosh/.test(ua) && window.navigator.maxTouchPoints > 1);
    const isSafari = /Safari/i.test(ua) && !/CriOS|FxiOS|OPiOS|EdgiOS/.test(ua);
    const inStandalone =
      (window.navigator as { standalone?: boolean }).standalone === true ||
      window.matchMedia('(display-mode: standalone)').matches;
    if (inStandalone || readDismissed()) return;

    if (isIOS && isSafari) {
      // Un momento después de abrir, no encima de lo primero que se ve (y,
      // con el render estático, después de hidratar).
      const timer = setTimeout(() => setVisible(true), SHOW_AFTER_MS);
      return () => clearTimeout(timer);
    }
    const promptHandler = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e as InstallPromptEvent);
      setVisible(true);
    };
    window.addEventListener('beforeinstallprompt', promptHandler);
    return () =>
      window.removeEventListener('beforeinstallprompt', promptHandler);
  }, []);

  if (!visible) return null;

  const close = () => {
    saveDismissed();
    setVisible(false);
  };

  const install = () => {
    if (!installEvent) return close();
    installEvent.prompt();
    installEvent.userChoice.finally(() => {
      setInstallEvent(null);
      close();
    });
  };

  const isIOSHelp = !installEvent;

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.overlay,
        isWide
          ? styles.overlayWide
          : {
              bottom:
                BOTTOM_BAR_SPACE +
                Math.max(insets.bottom, spacing.sm) +
                spacing.sm,
            },
      ]}
    >
      <Animated.View
        entering={FadeInDown.duration(durations.slow)}
        exiting={FadeOutDown.duration(durations.base)}
        accessibilityRole="alert"
        style={[
          styles.card,
          shadows.raised,
          isWide && styles.cardWide,
          { backgroundColor: t.cardRaised, borderColor: t.separator },
        ]}
      >
        <Image source={ICON} style={styles.icon} accessible={false} />
        <View style={styles.text}>
          <Text style={[styles.title, { color: t.text }]} numberOfLines={1}>
            Instala MCM Cantoral
          </Text>
          {isIOSHelp ? (
            <Text style={[styles.desc, { color: t.textSecondary }]}>
              Toca{' '}
              <MaterialIcons name="ios-share" size={14} color={t.accentText} />{' '}
              Compartir y luego «Añadir a pantalla de inicio».
            </Text>
          ) : (
            <Text style={[styles.desc, { color: t.textSecondary }]}>
              Se abre como una app y funciona sin internet.
            </Text>
          )}
        </View>
        {isIOSHelp ? null : (
          <PressableFeedback
            onPress={install}
            style={[styles.installBtn, { backgroundColor: t.accent }]}
            accessibilityRole="button"
            accessibilityLabel="Instalar MCM Cantoral"
          >
            <PressableFeedback.Highlight />
            <Text style={[styles.installText, { color: t.onAccent }]}>
              Instalar
            </Text>
          </PressableFeedback>
        )}
        <PressableFeedback
          onPress={close}
          style={styles.close}
          accessibilityRole="button"
          accessibilityLabel="No, gracias"
        >
          <PressableFeedback.Highlight />
          <MaterialIcons name="close" size={20} color={t.textMuted} />
        </PressableFeedback>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
    zIndex: 1000,
  },
  overlayWide: {
    left: undefined,
    bottom: spacing.lg,
    right: spacing.lg,
    paddingHorizontal: 0,
  },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    width: '100%',
    maxWidth: CARD_WIDTH + spacing.xl,
    paddingVertical: spacing.sm,
    paddingLeft: spacing.sm,
    paddingRight: spacing.xs,
    borderRadius: radii.xl,
    borderWidth: StyleSheet.hairlineWidth,
  },
  cardWide: { width: CARD_WIDTH },
  icon: {
    width: ICON_SIZE,
    height: ICON_SIZE,
    borderRadius: radii.md,
  },
  text: { flex: 1, minWidth: 0 },
  title: { ...typography.title },
  desc: { ...typography.footnote, marginTop: 2 },
  installBtn: {
    minHeight: TouchTarget.min - spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pillFull,
    alignItems: 'center',
    justifyContent: 'center',
  },
  installText: { ...typography.button, fontWeight: '700' },
  close: {
    width: TouchTarget.min,
    height: TouchTarget.min,
    borderRadius: radii.pillFull,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
