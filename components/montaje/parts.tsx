/**
 * Piezas del área técnica (`10-material-y-montaje.md` §7): el check grande,
 * la barra de progreso, el icono de categoría y la línea de «añadir».
 *
 * - Todo lo que se toca mide ≥ 56 pt (`TouchTarget.live`): se usa de pie,
 *   con prisas y un cable en la otra mano.
 * - Ámbar = lo que falta por hacer (el aro del check). Hecho = el check en
 *   ámbar sobre ámbar suave, y la fila baja de tono. Sin rellenos ámbar.
 * - «No lo encuentro» en `danger`, con icono y sin fondo rojo.
 */
import React, { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { MaterialIcons } from '@/components/ui/icons';
import { useTheme } from '@/hooks/useTheme';
import { MaterialCategoryHues, TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import type { CategoryId, RowState, Trip, TripStats } from '@/services/montaje';
import { h } from '@/utils/haptics';

type Glyph = keyof typeof MaterialIcons.glyphMap;

export const CATEGORY_ICON: Record<CategoryId, Glyph> = {
  audio: 'mic',
  luces: 'lightbulb',
  cables: 'cable',
  video: 'videocam',
  escenario: 'theaters',
  instrumentos: 'music-note',
  otros: 'inventory-2',
};

export function CategoryIcon({ cat, dim }: { cat: CategoryId; dim?: boolean }) {
  const t = useTheme();
  const hue = MaterialCategoryHues[cat][t.isDark ? 'dark' : 'light'];
  return (
    <View
      style={[
        parts.catWrap,
        { backgroundColor: t.backgroundSunken },
        dim && parts.dim,
      ]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <MaterialIcons name={CATEGORY_ICON[cat]} size={22} color={hue} />
    </View>
  );
}

export type BarTone = 'accent' | 'success' | 'danger' | 'muted';

export function ProgressBar({
  pct,
  tone = 'accent',
  tall,
  style,
}: {
  pct: number;
  tone?: BarTone;
  tall?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const t = useTheme();
  const color =
    tone === 'success'
      ? t.success
      : tone === 'danger'
        ? t.danger
        : tone === 'muted'
          ? t.textMuted
          : t.accent;
  const w = `${Math.round(Math.min(1, Math.max(0, pct)) * 100)}%` as const;
  return (
    <View
      style={[
        parts.track,
        tall && parts.trackTall,
        { backgroundColor: t.backgroundSunken },
        style,
      ]}
      accessible={false}
    >
      <View style={[parts.fill, { width: w, backgroundColor: color }]} />
    </View>
  );
}

const STATE_A11Y: Record<RowState, string> = {
  pending: 'pendiente',
  ok: 'hecho',
  skip: 'no se lleva',
  lost: 'no lo encuentro',
};

/**
 * El check enorme de la derecha. Un toque: pendiente → hecho, y cualquier
 * otra cosa → pendiente (deshacer). Mantener: lo que pase el padre (más
 * opciones).
 */
export function CheckButton({
  state,
  onPress,
  onLongPress,
  label,
}: {
  state: RowState;
  onPress: () => void;
  onLongPress?: () => void;
  /** Qué se marca («Micro inalámbrico»). */
  label: string;
}) {
  const t = useTheme();
  const ring =
    state === 'pending'
      ? { borderColor: t.accent, borderWidth: 2.5 }
      : state === 'ok'
        ? { borderColor: t.accentSoft, backgroundColor: t.accentSoft }
        : state === 'lost'
          ? { borderColor: t.danger, borderWidth: 2 }
          : { borderColor: t.separator, borderWidth: 2 };
  const icon: Glyph | null =
    state === 'ok'
      ? 'check'
      : state === 'lost'
        ? 'search-off'
        : state === 'skip'
          ? 'remove'
          : null;
  const iconColor =
    state === 'ok' ? t.accentText : state === 'lost' ? t.danger : t.textMuted;
  return (
    <Pressable
      onPress={() => {
        if (state === 'pending') h.success();
        else h.tap();
        onPress();
      }}
      onLongPress={onLongPress}
      delayLongPress={350}
      style={parts.checkHit}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: state === 'ok' }}
      accessibilityLabel={`${label}: ${STATE_A11Y[state]}`}
      accessibilityHint={
        state === 'pending'
          ? 'Toca para marcarlo'
          : 'Toca para dejarlo pendiente otra vez'
      }
    >
      {({ pressed }) => (
        <View style={[parts.check, ring, pressed && parts.pressed]}>
          {icon ? (
            <MaterialIcons name={icon} size={26} color={iconColor} />
          ) : null}
        </View>
      )}
    </Pressable>
  );
}

/**
 * Una línea para añadir algo escribiendo («＋ Añadir algo que también he
 * cogido»): se toca, se escribe, Intro, y se queda abierta para otra.
 */
export function AddLine({
  label,
  placeholder,
  onSubmit,
}: {
  label: string;
  placeholder?: string;
  onSubmit: (text: string) => void;
}) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  if (!open) {
    return (
      <Pressable
        onPress={() => setOpen(true)}
        style={({ pressed }) => [
          parts.addRow,
          parts.addClosed,
          { borderColor: t.separator },
          pressed && parts.pressed,
        ]}
        accessibilityRole="button"
        accessibilityLabel={label}
      >
        <View style={[parts.addIcon, { backgroundColor: t.accentSoft }]}>
          <MaterialIcons name="add" size={20} color={t.accentText} />
        </View>
        <Text style={[parts.addText, { color: t.accentText }]}>{label}</Text>
      </Pressable>
    );
  }
  const submit = () => {
    const v = text.trim();
    if (v) {
      h.add();
      onSubmit(v);
    }
    setText('');
  };
  return (
    <View style={[parts.addRow, parts.addOpen, { borderColor: t.separator }]}>
      <MaterialIcons name="add" size={22} color={t.textMuted} />
      <TextInput
        autoFocus
        value={text}
        onChangeText={setText}
        onSubmitEditing={submit}
        onBlur={() => {
          if (!text.trim()) setOpen(false);
        }}
        placeholder={placeholder ?? label}
        placeholderTextColor={t.textMuted}
        returnKeyType="done"
        blurOnSubmit={false}
        style={[parts.addInput, { color: t.text }]}
        accessibilityLabel={label}
        maxLength={120}
      />
      {text.trim() ? (
        <Pressable
          onPress={submit}
          hitSlop={8}
          style={parts.addGo}
          accessibilityRole="button"
          accessibilityLabel="Añadir"
        >
          <MaterialIcons name="arrow-upward" size={22} color={t.accentText} />
        </Pressable>
      ) : null}
    </View>
  );
}

/** Iniciales de quien marcó, en pequeño. */
export function ByBadge({ by }: { by?: string }) {
  const t = useTheme();
  if (!by) return null;
  return (
    <View style={[parts.by, { backgroundColor: t.backgroundSunken }]}>
      <Text style={[parts.byText, { color: t.textSecondary }]}>{by}</Text>
    </View>
  );
}

/**
 * «6 por coger · 1 no encontrado · 1 no se lleva»: lo que falta en tinta,
 * lo que no aparece en `danger` con su icono (sin cápsula ni fondo) y lo que
 * no se lleva, apagado.
 */
export function MaterialCounts({
  stats,
  trip,
  large,
}: {
  stats: TripStats;
  trip: Trip;
  /** Del panel: a un metro. */
  large?: boolean;
}) {
  const t = useTheme();
  const ida = trip === 'ida';
  const base = large ? typography.title : typography.body;
  const lostWord = ida
    ? stats.lost === 1
      ? 'no encontrado'
      : 'no encontrados'
    : 'sin volver';
  const skipWord = ida
    ? stats.skip === 1
      ? 'no se lleva'
      : 'no se llevan'
    : stats.skip === 1
      ? 'no se recoge'
      : 'no se recogen';
  return (
    <View style={parts.counts} accessibilityRole="summary">
      {stats.pending ? (
        <Text style={[base, { color: t.text }]}>
          <Text style={parts.countNum}>{stats.pending}</Text>{' '}
          {ida ? 'por coger' : 'por recoger'}
        </Text>
      ) : stats.partial ? (
        <Text style={[base, { color: t.text }]}>
          <Text style={parts.countNum}>{stats.partial}</Text> a medias
        </Text>
      ) : (
        <Text style={[base, parts.countNum, { color: t.success }]}>
          {ida ? 'Todo cogido' : 'Todo recogido'}
        </Text>
      )}
      {stats.lost ? (
        <View style={parts.lost}>
          <MaterialIcons
            name="search-off"
            size={large ? 18 : 16}
            color={t.danger}
          />
          <Text
            style={[
              large ? typography.button : typography.subhead,
              parts.countNum,
              { color: t.danger },
            ]}
          >
            {stats.lost} {lostWord}
          </Text>
        </View>
      ) : null}
      {stats.skip ? (
        <Text style={[typography.subhead, { color: t.textMuted }]}>
          {stats.skip} {skipWord}
        </Text>
      ) : null}
    </View>
  );
}

const CHECK = 38;

export const parts = StyleSheet.create({
  counts: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: spacing.md,
    rowGap: spacing.xs,
  },
  countNum: { fontWeight: '700', fontVariant: ['tabular-nums'] },
  lost: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  // El mismo cuadrado que `CatIcon` del inventario: una fila de material se
  // ve igual en el montaje y en el inventario.
  catWrap: {
    width: 40,
    height: 40,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dim: { opacity: 0.5 },
  track: {
    height: 6,
    borderRadius: radii.pillFull,
    overflow: 'hidden',
  },
  trackTall: { height: 10 },
  fill: { height: '100%', borderRadius: radii.pillFull },
  checkHit: {
    width: TouchTarget.live,
    height: TouchTarget.live,
    alignItems: 'center',
    justifyContent: 'center',
  },
  check: {
    width: CHECK,
    height: CHECK,
    borderRadius: radii.pillFull,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.6 },
  addRow: {
    minHeight: TouchTarget.live,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: radii.md,
  },
  addOpen: { borderWidth: StyleSheet.hairlineWidth },
  addClosed: { borderWidth: 1.5, borderStyle: 'dashed' },
  addIcon: {
    width: 30,
    height: 30,
    borderRadius: radii.pillFull,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addText: { ...typography.button },
  addInput: { flex: 1, ...typography.body, minHeight: TouchTarget.live },
  addGo: {
    width: TouchTarget.min,
    height: TouchTarget.min,
    alignItems: 'center',
    justifyContent: 'center',
  },
  by: {
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: radii.sm,
  },
  byText: { ...typography.micro, fontWeight: '700' },
});
