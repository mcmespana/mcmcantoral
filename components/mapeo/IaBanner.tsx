/**
 * La revisión con IA, a la vista de todos (`14-mapeo-de-direcciones.md` §4):
 *
 * - **pidiendo**: «La IA lo está mirando… · lo pidió DP hace 12 s», con un
 *   punto que late (sin animación si el sistema pide menos movimiento).
 *   Lo ve todo el equipo, no solo quien lo pidió: nadie la pide dos veces.
 * - **listo**: su resumen y cuántas cosas ha encontrado, con «Ver».
 * - **error**: qué ha pasado y «Reintentar».
 * - sin pedir: el botón «Revisar con IA».
 *
 * Es la tarjeta de arriba de Revisar; en la barra de abajo, «Revisar» lleva
 * un punto que late mientras la IA trabaja.
 */
import React, { useEffect } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { MaterialIcons } from '@/components/ui/icons';
import { useTheme } from '@/hooks/useTheme';
import { useNow } from '@/hooks/useNow';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { iaEstado, type RevisionIa } from '@/services/mapeo';
import { h } from '@/utils/haptics';

export function haceRato(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return `hace ${s} s`;
  const m = Math.round(s / 60);
  if (m < 60) return `hace ${m} min`;
  const hh = Math.round(m / 60);
  if (hh < 24) return `hace ${hh} h`;
  return `hace ${Math.round(hh / 24)} d`;
}

/** El punto que late mientras la IA trabaja. */
function Latido({ color }: { color: string }) {
  const reduce = useReducedMotion();
  const v = useSharedValue(0);
  useEffect(() => {
    if (reduce) return;
    v.set(
      withRepeat(
        withTiming(1, { duration: 900, easing: Easing.inOut(Easing.quad) }),
        -1,
        true,
      ),
    );
    return () => cancelAnimation(v);
  }, [v, reduce]);
  const style = useAnimatedStyle(() => ({
    opacity: 0.35 + 0.65 * v.get(),
    transform: [{ scale: 0.8 + 0.3 * v.get() }],
  }));
  return (
    <View style={styles.dotBox}>
      <Animated.View style={[styles.dot, { backgroundColor: color }, style]} />
    </View>
  );
}

export default function IaBanner({
  ia,
  onPedir,
  disabled,
  vistos,
}: {
  ia?: RevisionIa;
  /**
   * Lo de la IA que de verdad se enseña (sin lo que repite de la app): el
   * número de la tarjeta tiene que cuadrar con lo que hay debajo.
   */
  vistos?: number;
  onPedir: () => void;
  /** Sin conexión: no se puede pedir. */
  disabled?: boolean;
}) {
  const t = useTheme();
  const pidiendo = ia?.estado === 'pidiendo';
  const now = useNow(pidiendo, 1000);
  const estado = iaEstado(ia, now);
  const quien = ia?.by ? `lo pidió ${ia.by}` : 'pedida';

  const card = [styles.card, { backgroundColor: t.card }];

  if (estado === 'pidiendo') {
    return (
      <View
        style={[...card, { backgroundColor: t.accentSoft }]}
        accessibilityLiveRegion="polite"
        accessible
        accessibilityLabel={`La IA está revisando el mapeo. ${quien} ${haceRato(now - (ia?.pedido ?? now))}. Suele tardar menos de un minuto.`}
      >
        <View style={styles.head}>
          <Latido color={t.accentText} />
          <Text style={[styles.title, { color: t.text }]}>
            La IA lo está mirando…
          </Text>
          <ActivityIndicator color={t.accentText} />
        </View>
        <Text style={[styles.body, { color: t.textSecondary }]}>
          {quien[0].toUpperCase() + quien.slice(1)}{' '}
          {haceRato(now - (ia?.pedido ?? now))}. Suele tardar un minuto;
          contesta aunque cierres la app.
        </Text>
      </View>
    );
  }

  if (estado === 'error') {
    const colgada = ia?.estado === 'pidiendo';
    return (
      <View style={card} accessibilityLiveRegion="polite">
        <View style={styles.head}>
          <MaterialIcons name="cloud-off" size={22} color={t.danger} />
          <Text style={[styles.title, { color: t.text }]}>
            La IA no ha contestado
          </Text>
        </View>
        <Text style={[styles.body, { color: t.textSecondary }]}>
          {colgada
            ? 'Se ha quedado sin respuesta. Puedes volver a pedirla.'
            : (ia?.error ?? 'Algo ha fallado. Puedes volver a pedirla.')}
        </Text>
        <Boton
          icon="refresh"
          label="Reintentar"
          onPress={onPedir}
          disabled={disabled}
        />
      </View>
    );
  }

  if (estado === 'listo' && ia) {
    const n = vistos ?? ia.items.length;
    return (
      <View style={card}>
        <View style={styles.head}>
          <MaterialIcons name="auto-awesome" size={22} color={t.accentText} />
          <Text style={[styles.title, { color: t.text }]}>
            {n
              ? `La IA ha visto ${n} cosa${n === 1 ? '' : 's'} más`
              : 'La IA no ha visto nada más'}
          </Text>
        </View>
        {ia.resumen ? (
          <Text style={[styles.body, { color: t.text }]}>{ia.resumen}</Text>
        ) : null}
        <Text style={[styles.meta, { color: t.textMuted }]}>
          {[ia.by && `Pedida por ${ia.by}`, ia.at && haceRato(now - ia.at)]
            .filter(Boolean)
            .join(' · ')}
          {n ? ' · Lo suyo lleva «IA»' : ''}
        </Text>
        <Boton
          icon="refresh"
          label="Volver a revisar"
          onPress={onPedir}
          disabled={disabled}
          quiet
        />
      </View>
    );
  }

  return (
    <View style={card}>
      <View style={styles.head}>
        <MaterialIcons name="auto-awesome" size={22} color={t.accentText} />
        <Text style={[styles.title, { color: t.text }]}>Revisar con IA</Text>
      </View>
      <Text style={[styles.body, { color: t.textSecondary }]}>
        Lo lee entero como un técnico y propone arreglos. No cambia nada:
        decides tú.
      </Text>
      <Boton
        icon="auto-awesome"
        label={disabled ? 'Hace falta conexión' : 'Pedir revisión'}
        onPress={onPedir}
        disabled={disabled}
      />
    </View>
  );
}

function Boton({
  icon,
  label,
  onPress,
  disabled,
  quiet,
}: {
  icon: 'refresh' | 'auto-awesome';
  label: string;
  onPress: () => void;
  disabled?: boolean;
  quiet?: boolean;
}) {
  const t = useTheme();
  return (
    <Pressable
      onPress={() => {
        h.tap();
        onPress();
      }}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [
        styles.btn,
        {
          backgroundColor: quiet ? t.backgroundSunken : t.text,
          opacity: disabled ? 0.5 : 1,
        },
        pressed && styles.pressed,
      ]}
    >
      <MaterialIcons
        name={icon}
        size={18}
        color={quiet ? t.text : t.background}
      />
      <Text style={[styles.btnText, { color: quiet ? t.text : t.background }]}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.7 },
  dotBox: {
    width: 14,
    height: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: { width: 10, height: 10, borderRadius: radii.pillFull },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 32,
    paddingHorizontal: spacing.sm + 2,
    borderRadius: radii.pillFull,
    alignSelf: 'flex-start',
  },
  pillText: { ...typography.caption, fontWeight: '700' },
  card: {
    borderRadius: radii.lg,
    padding: spacing.md,
    gap: spacing.sm,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  title: { ...typography.title, flex: 1 },
  body: { ...typography.subhead },
  meta: { ...typography.caption },
  btn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    minHeight: TouchTarget.min,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    alignSelf: 'flex-start',
  },
  btnText: { ...typography.button },
});
