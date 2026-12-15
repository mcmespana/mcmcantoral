/**
 * Piezas del inventario técnico (`13-inventario-tecnico.md` §5-§6): el icono
 * de categoría, el punto de color de la zona, la etiqueta de estado, el
 * contador (− n +), la tira de chips y la línea de «sin conexión».
 *
 * - El color de categoría va **solo en el icono**; el de la zona (la cinta
 *   de verdad) es un punto pequeño con borde, nunca un fondo.
 * - Lo que se toca, ≥ 44 pt; el contador, 56 (se usa con una mano).
 */
import React from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { MaterialIcons } from '@/components/ui/icons';
import { useTheme } from '@/hooks/useTheme';
import {
  InventoryCategoryHues,
  TouchTarget,
  ZoneTapeColors,
} from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import {
  categoryOf,
  estadoLabel,
  type Estado,
  type ZoneColor,
} from '@/services/inventario';
import { h } from '@/utils/haptics';

type Glyph = keyof typeof MaterialIcons.glyphMap;

export function CatIcon({
  cat,
  big,
  dim,
}: {
  cat: string;
  big?: boolean;
  dim?: boolean;
}) {
  const t = useTheme();
  const def = categoryOf(cat);
  const hues =
    InventoryCategoryHues[def.id as keyof typeof InventoryCategoryHues] ??
    InventoryCategoryHues.otros;
  const size = big ? 56 : 40;
  return (
    <View
      style={[
        parts.cat,
        {
          width: size,
          height: size,
          borderRadius: big ? radii.lg : radii.md,
          backgroundColor: t.backgroundSunken,
        },
        dim && parts.dim,
      ]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <MaterialIcons
        name={def.icon as Glyph}
        size={big ? 30 : 22}
        color={hues[t.isDark ? 'dark' : 'light']}
      />
    </View>
  );
}

/**
 * El color de la cinta de una zona: un punto con borde (sirve el blanco).
 * Con `reserve`, un sitio sin color deja su hueco: así los nombres de una
 * lista de sitios quedan alineados aunque alguno no lleve cinta.
 */
export function ZoneDot({
  color,
  size = 10,
  reserve,
}: {
  color?: ZoneColor;
  size?: number;
  reserve?: boolean;
}) {
  const t = useTheme();
  if (!color) {
    return reserve ? <View style={{ width: size, height: size }} /> : null;
  }
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: radii.pillFull,
        backgroundColor: ZoneTapeColors[color],
        borderWidth: StyleSheet.hairlineWidth * 2,
        borderColor: t.textMuted,
      }}
      accessibilityElementsHidden
    />
  );
}

const ESTADO_ICON: Record<Estado, Glyph> = {
  nuevo: 'fiber-new',
  bien: 'check-circle',
  probar: 'help-outline',
  averiado: 'report-problem',
  reparando: 'build',
  retirar: 'delete-outline',
  baja: 'block',
};

export function estadoTone(t: ReturnType<typeof useTheme>, st: Estado): string {
  switch (st) {
    case 'averiado':
    case 'retirar':
      return t.danger;
    case 'probar':
    case 'reparando':
      return t.accentText;
    case 'nuevo':
      return t.success;
    default:
      return t.textMuted;
  }
}

/** «⚠ Averiado»: icono y texto del color del estado, sin fondo. */
export function EstadoTag({ st, small }: { st: Estado; small?: boolean }) {
  const t = useTheme();
  const color = estadoTone(t, st);
  return (
    <View style={parts.tag}>
      <MaterialIcons
        name={ESTADO_ICON[st]}
        size={small ? 14 : 16}
        color={color}
      />
      <Text
        style={[
          small ? typography.footnote : typography.caption,
          parts.tagText,
          { color },
        ]}
      >
        {estadoLabel(st)}
      </Text>
    </View>
  );
}

export function estadoIcon(st: Estado): Glyph {
  return ESTADO_ICON[st];
}

/** − n + (56 pt): cantidades al dar de alta y al separar. */
export function Stepper({
  value,
  onChange,
  min = 1,
  max = 999,
  label,
}: {
  value: number;
  onChange: (n: number) => void;
  min?: number;
  max?: number;
  label: string;
}) {
  const t = useTheme();
  const btn = (delta: number, icon: Glyph, hint: string) => {
    const next = Math.min(max, Math.max(min, value + delta));
    const disabled = next === value;
    return (
      <Pressable
        onPress={() => {
          if (disabled) return;
          h.select();
          onChange(next);
        }}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={hint}
        style={({ pressed }) => [
          parts.stepBtn,
          { backgroundColor: t.cardRaised },
          pressed && { backgroundColor: t.accentSoft },
          disabled && parts.dim,
        ]}
      >
        <MaterialIcons name={icon} size={26} color={t.text} />
      </Pressable>
    );
  };
  return (
    <View
      style={parts.stepper}
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ now: value, min, max }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) =>
        onChange(
          Math.min(
            max,
            Math.max(
              min,
              value + (e.nativeEvent.actionName === 'increment' ? 1 : -1),
            ),
          ),
        )
      }
    >
      {btn(-1, 'remove', 'Uno menos')}
      <Text style={[parts.stepValue, { color: t.text }]}>{value}</Text>
      {btn(1, 'add', 'Uno más')}
    </View>
  );
}

/** Una tira de chips que se desliza (sin barra). */
export function ChipStrip({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[parts.strip, style]}
    >
      {children}
    </ScrollView>
  );
}

/**
 * Un chip para elegir (categoría, tipo, largo…): elegido = invertido, como
 * `FilterChip`, con icono opcional. 44 pt.
 */
export function Choice({
  label,
  selected,
  onPress,
  icon,
  dot,
  onCard,
  accessibilityLabel,
}: {
  label: string;
  selected?: boolean;
  onPress: () => void;
  icon?: Glyph;
  dot?: ZoneColor;
  onCard?: boolean;
  accessibilityLabel?: string;
}) {
  const t = useTheme();
  const bg = selected ? t.text : onCard ? t.cardRaised : t.card;
  const ink = selected ? t.background : t.text;
  return (
    <Pressable
      onPress={() => {
        h.select();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityState={{ selected: !!selected }}
      accessibilityLabel={accessibilityLabel ?? label}
      style={({ pressed }) => [
        parts.choice,
        { backgroundColor: bg, borderColor: selected ? t.text : t.separator },
        pressed && !selected && { backgroundColor: t.accentSoft },
      ]}
    >
      {dot ? <ZoneDot color={dot} /> : null}
      {icon ? <MaterialIcons name={icon} size={18} color={ink} /> : null}
      <Text style={[parts.choiceText, { color: ink }]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

/**
 * «Sin conexión · 3 cambios se mandan al volver». Nada si todo va bien. La
 * usan todas las pantallas del área técnica (inventario y montajes), con
 * `offline` para decir otra cosa cuando no hay red ni nada pendiente.
 */
export function SyncLine({
  online,
  pending,
  offline = 'Sin conexión · ves lo último que tenía este móvil',
}: {
  online: boolean;
  pending: number;
  offline?: string;
}) {
  const t = useTheme();
  if (online && !pending) return null;
  const n = `${pending} cambio${pending === 1 ? '' : 's'}`;
  return (
    <View style={parts.sync} accessibilityLiveRegion="polite">
      <MaterialIcons
        name={online ? 'cloud-upload' : 'cloud-off'}
        size={18}
        color={t.textSecondary}
      />
      <Text
        style={[typography.caption, parts.flex, { color: t.textSecondary }]}
      >
        {online
          ? `Mandando ${n}…`
          : pending
            ? `Sin conexión · ${n} se mandan al volver`
            : offline}
      </Text>
    </View>
  );
}

/** Título de un bloque: «LUGARES», con acción opcional a la derecha. */
export function BlockTitle({
  title,
  action,
  onAction,
}: {
  title: string;
  action?: string;
  onAction?: () => void;
}) {
  const t = useTheme();
  return (
    <View style={parts.blockHead}>
      <Text
        style={[
          typography.sectionLabel,
          parts.flex,
          { color: t.textSecondary },
        ]}
        accessibilityRole="header"
      >
        {title}
      </Text>
      {action && onAction ? (
        <Pressable
          onPress={onAction}
          hitSlop={spacing.sm}
          accessibilityRole="button"
          style={parts.blockAction}
        >
          <Text style={[typography.button, { color: t.accentText }]}>
            {action}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export const parts = StyleSheet.create({
  flex: { flex: 1 },
  dim: { opacity: 0.45 },
  cat: { alignItems: 'center', justifyContent: 'center' },
  tag: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  tagText: { fontWeight: '600' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  stepBtn: {
    width: TouchTarget.live,
    height: TouchTarget.live,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepValue: {
    ...typography.h3,
    minWidth: 48,
    textAlign: 'center',
    fontVariant: ['tabular-nums'],
  },
  strip: { gap: spacing.sm, paddingVertical: spacing.xs },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: TouchTarget.min,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pillFull,
    borderWidth: StyleSheet.hairlineWidth,
  },
  choiceText: { ...typography.subhead, fontWeight: '600' },
  sync: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  blockHead: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.md,
    marginBottom: spacing.xs,
    minHeight: TouchTarget.min,
  },
  blockAction: { minHeight: TouchTarget.min, justifyContent: 'center' },
});
