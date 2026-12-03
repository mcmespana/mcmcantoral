import React, { useEffect, useState } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Modal,
  StyleSheet,
  Text,
} from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import PressableScale from '@/components/ui/PressableScale';
import OTADancingNotes from '@/components/OTADancingNotes';
import { themeColors } from '@/constants/colors';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { durations, easings } from '@/constants/animations';
import useAnimatedValue from '@/hooks/useAnimatedValue';
import { useCantoralConfig } from '@/hooks/useCantoralConfig';
import useUpdatePhrases from '@/hooks/useUpdatePhrases';
import { useColorScheme } from '@/hooks/useColorScheme';
import { h } from '@/utils/haptics';

interface Props {
  visible: boolean;
  /**
   * «Cerrar y hacer más tarde». El botón sale a los `LATER_AFTER_MS`: antes, la
   * pantalla no tiene salida (la recarga suele tardar un par de segundos); si
   * pasado ese rato sigue, es que la conexión va justa y la persona no tiene
   * por qué esperar mirándola.
   */
  onDismiss?: () => void;
}

/** Cuánto se queda una frase antes de dar paso a la siguiente (ms). */
export const PHRASE_MS = 2600;
/** A los cuántos segundos aparece «cerrar y hacer más tarde». */
export const LATER_AFTER_MS = 5000;
/** Lo que sube la frase al entrar (pt). */
const PHRASE_RISE = spacing.sm;

/**
 * Pantalla que tapa la app mientras se aplica una actualización OTA: una
 * frasecita musical en grande y notas que bailan por detrás. Sustituye al
 * modal de «¿te actualizas?» (`OTAUpdatePrompt`): ahora la app se actualiza
 * sola, y esto es lo que se ve durante los pocos segundos que dura la recarga.
 *
 * Es opaca a propósito (la recarga deja la UI congelada un instante y así no
 * se nota). El texto va con el `Animated` de core, que es lo que funciona
 * dentro de un `Modal` (ver `components/BottomSheet.tsx`); las notas
 * (`OTADancingNotes`) van con Reanimated, que en un Modal opaco como este sí
 * se aplica y, si no lo hiciera, se quedarían quietas: son decoración.
 */
export default function OTAUpdatingOverlay({ visible, onDismiss }: Props) {
  const isDark = useColorScheme() === 'dark';
  const theme = themeColors(isDark);
  // El `Animated` de core no hereda «reducir movimiento»: se lee a mano.
  const reducedMotion = useReducedMotion();
  const { effectiveMode } = useCantoralConfig();

  const phrase = useUpdatePhrases(visible, PHRASE_MS, effectiveMode);

  const fade = useAnimatedValue(0);
  const phraseOpacity = useAnimatedValue(1);
  const laterOpacity = useAnimatedValue(0);

  // «Cerrar y hacer más tarde» sale a los 5 s de estar la pantalla puesta.
  const [canDismiss, setCanDismiss] = useState(false);
  const [wasVisible, setWasVisible] = useState(visible);
  // Al cerrarse la pantalla, el botón se re-arma. Se ajusta durante el render
  // (como `useUpdatePhrases`) y no en un efecto.
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (!visible) setCanDismiss(false);
  }
  useEffect(() => {
    if (!visible) {
      laterOpacity.setValue(0);
      return;
    }
    const timer = setTimeout(() => {
      setCanDismiss(true);
      AccessibilityInfo.announceForAccessibility(
        'Si tarda mucho, puedes cerrar y actualizar más tarde',
      );
      Animated.timing(laterOpacity, {
        toValue: 1,
        duration: durations.slow,
        easing: easings.standard,
        useNativeDriver: true,
      }).start();
    }, LATER_AFTER_MS);
    return () => clearTimeout(timer);
  }, [visible, laterOpacity]);

  useEffect(() => {
    if (!visible) {
      fade.setValue(0);
      return;
    }
    h.success();
    AccessibilityInfo.announceForAccessibility(
      'Actualizando la app, un momento',
    );
    Animated.timing(fade, {
      toValue: 1,
      duration: durations.slow,
      easing: easings.standard,
      useNativeDriver: true,
    }).start();
  }, [visible, fade]);

  // Cada frase nueva entra con un fundido corto (y, sin «reducir movimiento»,
  // subiendo un poquito).
  useEffect(() => {
    if (!visible) return;
    phraseOpacity.setValue(0);
    Animated.timing(phraseOpacity, {
      toValue: 1,
      duration: durations.slow,
      easing: easings.standard,
      useNativeDriver: true,
    }).start();
  }, [phrase, visible, phraseOpacity]);

  const phraseStyle = {
    opacity: phraseOpacity,
    transform: reducedMotion
      ? []
      : [
          {
            translateY: phraseOpacity.interpolate({
              inputRange: [0, 1],
              outputRange: [PHRASE_RISE, 0],
            }),
          },
        ],
  };

  return (
    <Modal
      testID="ota-updating-overlay"
      visible={visible}
      animationType="none"
      statusBarTranslucent
      // Sin salida mientras la recarga va a tiro; pasados `LATER_AFTER_MS`,
      // atrás en Android hace lo mismo que el botón.
      onRequestClose={() => {
        if (canDismiss) onDismiss?.();
      }}
    >
      <Animated.View
        accessibilityViewIsModal
        style={[
          styles.root,
          { backgroundColor: theme.background, opacity: fade },
        ]}
      >
        <OTADancingNotes />

        {/* Las frases rotan: a un lector de pantalla se le avisa una vez arriba
            y no se le recita cada una. */}
        <Animated.Text
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[styles.phrase, { color: theme.text }, phraseStyle]}
        >
          {phrase}
        </Animated.Text>

        {/* El hueco está siempre reservado: al aparecer el botón no se mueve
            nada. Hasta entonces no se puede tocar ni lo lee el lector. */}
        <Animated.View
          style={[styles.later, { opacity: laterOpacity }]}
          pointerEvents={canDismiss ? 'auto' : 'none'}
          accessibilityElementsHidden={!canDismiss}
          importantForAccessibility={canDismiss ? 'yes' : 'no-hide-descendants'}
        >
          <PressableScale
            onPress={() => {
              h.tap();
              onDismiss?.();
            }}
            disabled={!canDismiss}
            accessibilityRole="button"
            accessibilityLabel="Cerrar y actualizar más tarde"
            style={styles.laterButton}
          >
            <Text style={[styles.laterLabel, { color: theme.link }]}>
              Cerrar y hacer más tarde
            </Text>
          </PressableScale>
          <Text style={[styles.laterHint, { color: theme.textMuted }]}>
            Sigue sonando en segundo plano
          </Text>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    gap: spacing.md,
  },
  phrase: {
    ...typography.h1,
    textAlign: 'center',
    maxWidth: 340,
    // Dos líneas de alto reservadas: al cambiar de frase el resto no salta.
    minHeight: 72,
  },
  later: {
    alignItems: 'center',
    gap: spacing.xs,
    // Alto del botón (44) + la ayuda, reservado desde el principio.
    minHeight: 72,
    marginTop: spacing.lg,
  },
  laterButton: {
    minHeight: 44,
    minWidth: 44,
    paddingHorizontal: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  laterLabel: {
    ...typography.button,
  },
  laterHint: {
    ...typography.caption,
    textAlign: 'center',
  },
});
