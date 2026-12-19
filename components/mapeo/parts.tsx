/**
 * Piezas del mapeo de direcciones (`14-mapeo-de-direcciones.md` §6): el
 * icono del tipo de señal, el botón de estado (por conectar → conectado →
 * probado), las «placas» de canal (D2, IP22, F2) y los DCA.
 *
 * - El color del tipo va **solo en el icono** (`SignalHues`): el dibujo y,
 *   muy suave, su cuadradito de fondo. El dibujo afina más que el tipo
 *   (`iconoDe`: guitarra, bajo, teclado, violín…).
 * - El botón de estado mide 56 pt: se usa de pie, con un cable en la mano.
 * - Por conectar = aro gris vacío; conectado = ámbar con el cable;
 *   probado = verde; falla = rojo con su icono. Se distingue también sin
 *   color (icono).
 */
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialIcons } from '@/components/ui/icons';
import { useTheme } from '@/hooks/useTheme';
import { SignalHues, TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { getNativeFontFamily } from '@/utils/fontUtils';
import {
  estadoLabel,
  type Estado,
  type Icono,
  type Nivel,
  type Tipo,
} from '@/services/mapeo';
import { h } from '@/utils/haptics';
import { Dibujo, type DibujoK } from './glyphs';

export type Glyph = keyof typeof MaterialIcons.glyphMap;

export const TIPO_ICON: Record<Tipo, Glyph> = {
  voz: 'mic',
  bateria: 'album',
  ambiente: 'surround-sound',
  instrumento: 'music-note',
  playback: 'queue-music',
  dca: 'tune',
  pa: 'speaker',
  monitor: 'speaker-group',
  salida: 'output',
  libre: 'radio-button-unchecked',
  otro: 'settings-input-component',
};

/** El dibujo de cada `Icono`: de Material o de los nuestros (`glyphs.tsx`). */
const ICONO: Record<Icono, Glyph | { d: DibujoK }> = {
  ...TIPO_ICON,
  bateria: { d: 'bateria' },
  diadema: 'headset-mic',
  guitarra: { d: 'guitarra' },
  bajo: { d: 'bajo' },
  teclado: 'piano',
  violin: { d: 'violin' },
  viento: { d: 'viento' },
  percusion: { d: 'bateria' },
  ordenador: 'laptop',
};

export function SignalIcon({
  tipo,
  icono = tipo,
  size = 40,
  dim,
  wireless,
}: {
  /** El color sale del tipo. */
  tipo: Tipo;
  /** El dibujo (`iconoDe`); sin él, el del tipo. */
  icono?: Icono;
  size?: number;
  dim?: boolean;
  /** Un inalámbrico lleva la antena encima. */
  wireless?: boolean;
}) {
  const t = useTheme();
  const hue = SignalHues[tipo][t.isDark ? 'dark' : 'light'];
  const g = ICONO[icono];
  const px = Math.round(size * 0.58);
  return (
    <View
      style={[
        parts.icon,
        {
          width: size,
          height: size,
          borderRadius: size >= 48 ? radii.lg : radii.md,
          // El color del tipo, muy suave: que cada fila se distinga de un
          // vistazo sin pintar la tarjeta entera.
          backgroundColor: tipo === 'libre' ? t.backgroundSunken : hue + '24',
        },
        dim && parts.dim,
      ]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {typeof g === 'string' ? (
        <MaterialIcons name={g} size={px} color={hue} />
      ) : (
        <Dibujo k={g.d} size={px} color={hue} />
      )}
      {wireless ? (
        <View style={[parts.badge, { backgroundColor: t.card }]}>
          <MaterialIcons
            name="settings-input-antenna"
            size={Math.max(12, Math.round(size * 0.26))}
            color={t.textSecondary}
          />
        </View>
      ) : null}
    </View>
  );
}

export function estadoTono(t: ReturnType<typeof useTheme>, e: Estado): string {
  if (e === 'ok') return t.success;
  if (e === 'falla') return t.danger;
  if (e === 'con') return t.accentText;
  return t.textMuted;
}

export const ESTADO_ICON: Record<Estado, Glyph> = {
  pend: 'radio-button-unchecked',
  con: 'cable',
  ok: 'check-circle',
  falla: 'report-problem',
};

/**
 * El botón de estado de la derecha. Un toque avanza (por conectar →
 * conectado → probado); en probado o con falla, abre las opciones (lo que
 * pase el padre). Mantener: las opciones siempre.
 */
export function EstadoBoton({
  estado,
  onPress,
  onLongPress,
  label,
  big,
}: {
  estado: Estado;
  onPress: () => void;
  onLongPress?: () => void;
  /** Qué se marca («F2 Unidireccional 2»). */
  label: string;
  big?: boolean;
}) {
  const t = useTheme();
  const size = big ? 64 : TouchTarget.live;
  const ring =
    // Por conectar, en gris: con 40 canales por hacer, 40 aros ámbar
    // gritaban. El color queda para lo que ya ha pasado.
    estado === 'pend'
      ? { borderColor: t.textMuted, borderWidth: 2 }
      : estado === 'con'
        ? {
            borderColor: t.accent,
            borderWidth: 2.5,
            backgroundColor: t.accentSoft,
          }
        : estado === 'ok'
          ? { borderColor: t.success, borderWidth: 2.5 }
          : { borderColor: t.danger, borderWidth: 2.5 };
  const next =
    estado === 'pend'
      ? 'Toca para marcar conectado'
      : estado === 'con'
        ? 'Toca para marcar probado'
        : 'Toca para ver opciones';
  return (
    <Pressable
      onPress={() => {
        if (estado === 'pend' || estado === 'con') h.success();
        else h.menuOpen();
        onPress();
      }}
      onLongPress={
        onLongPress
          ? () => {
              h.menuOpen();
              onLongPress();
            }
          : undefined
      }
      hitSlop={4}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${estadoLabel(estado)}`}
      accessibilityHint={next}
      style={({ pressed }) => [
        parts.estado,
        { width: size, height: size },
        pressed && parts.pressed,
      ]}
    >
      <View style={[parts.ring, { width: size - 12, height: size - 12 }, ring]}>
        {estado === 'pend' ? null : (
          <MaterialIcons
            name={ESTADO_ICON[estado]}
            size={big ? 30 : 24}
            color={estadoTono(t, estado)}
          />
        )}
      </View>
    </Pressable>
  );
}

/** «Conectado · DP»: el estado en texto, con su icono y color. */
export function EstadoTexto({
  estado,
  by,
  small,
}: {
  estado: Estado;
  by?: string;
  small?: boolean;
}) {
  const t = useTheme();
  const color = estadoTono(t, estado);
  return (
    <View style={parts.estadoTexto}>
      <MaterialIcons
        name={ESTADO_ICON[estado]}
        size={small ? 14 : 16}
        color={color}
      />
      <Text
        style={[
          small ? typography.caption : typography.subhead,
          { color, fontWeight: '600' },
        ]}
        numberOfLines={1}
      >
        {estadoLabel(estado)}
        {by ? ` · ${by}` : ''}
      </Text>
    </View>
  );
}

/**
 * Una placa de canal: «D2», «IP22», «F2». La etiqueta encima en pequeño
 * («Caja», «Mesa»), el valor en grande y en letra de ancho fijo. En duda,
 * con borde discontinuo.
 */
export function Placa({
  label,
  value,
  hero,
  duda,
  muted,
}: {
  label?: string;
  value: string;
  hero?: boolean;
  duda?: boolean;
  muted?: boolean;
}) {
  const t = useTheme();
  return (
    <View
      style={[
        parts.placa,
        hero && parts.placaHero,
        {
          backgroundColor: hero ? t.cardRaised : t.backgroundSunken,
          borderColor: duda ? t.accentText : 'transparent',
          borderStyle: duda ? 'dashed' : 'solid',
        },
      ]}
    >
      {label ? (
        <Text
          style={[parts.placaLabel, { color: t.textMuted }]}
          numberOfLines={1}
        >
          {label}
        </Text>
      ) : null}
      <Text
        style={[
          hero ? parts.placaHeroValue : parts.placaValue,
          { color: muted ? t.textSecondary : t.text },
        ]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.6}
      >
        {value}
      </Text>
    </View>
  );
}

/** Los DCA a los que va: «5 6», en pastillas pequeñas. */
export function DcaChips({ dcas }: { dcas: number[] }) {
  const t = useTheme();
  if (!dcas.length) return null;
  return (
    <View style={parts.dcas} accessibilityLabel={`DCA ${dcas.join(' y ')}`}>
      {dcas.map((d) => (
        <View
          key={d}
          style={[parts.dca, { backgroundColor: t.backgroundSunken }]}
        >
          <Text style={[parts.dcaText, { color: t.textSecondary }]}>
            DCA {d}
          </Text>
        </View>
      ))}
    </View>
  );
}

export const NIVEL_ICON: Record<Nivel, Glyph> = {
  error: 'error-outline',
  aviso: 'warning-amber',
  duda: 'help-outline',
  mejora: 'lightbulb-outline',
};

export function nivelTono(t: ReturnType<typeof useTheme>, n: Nivel): string {
  if (n === 'error') return t.danger;
  if (n === 'aviso' || n === 'mejora') return t.accentText;
  return t.textSecondary;
}

export const NIVEL_LABEL: Record<Nivel, string> = {
  error: 'Error',
  aviso: 'Revisar',
  duda: 'Por confirmar',
  mejora: 'Idea',
};

export const mono = getNativeFontFamily('monospace');

export const parts = StyleSheet.create({
  dim: { opacity: 0.45 },
  pressed: { opacity: 0.7 },
  icon: { alignItems: 'center', justifyContent: 'center' },
  badge: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    borderRadius: radii.pillFull,
    padding: 2,
  },
  estado: { alignItems: 'center', justifyContent: 'center' },
  ring: {
    borderRadius: radii.pillFull,
    alignItems: 'center',
    justifyContent: 'center',
  },
  estadoTexto: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  placa: {
    borderRadius: radii.sm,
    borderWidth: 1.5,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    minWidth: 52,
    alignItems: 'center',
  },
  placaHero: { minWidth: 64, paddingVertical: spacing.xs },
  placaLabel: { ...typography.micro, fontWeight: '600' },
  placaValue: {
    ...typography.subhead,
    fontWeight: '700',
    fontFamily: mono,
    fontVariant: ['tabular-nums'],
  },
  placaHeroValue: {
    ...typography.h3,
    fontFamily: mono,
    fontVariant: ['tabular-nums'],
  },
  dcas: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  dca: {
    borderRadius: radii.xs,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  dcaText: { ...typography.micro, fontWeight: '700' },
});
