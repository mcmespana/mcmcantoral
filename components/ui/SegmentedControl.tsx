import { Palette, TouchTarget } from '@/constants/theme';
import React from 'react';
import { StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { PressableFeedback } from 'heroui-native';
import { MaterialIcons } from '@/components/ui/icons';

import { useColorScheme } from '@/hooks/useColorScheme';
import useLargeText from '@/hooks/useLargeText';
import { themeColors } from '@/constants/colors';
import { onColor } from '@/utils/colorUtils';
import { h } from '@/utils/haptics';
import typography from '@/constants/typography';
import { radii, shadows } from '@/constants/uiStyles';

/**
 * Conmutador de 2-3 opciones (Fase 2 de PLAN_UI_NATIVA).
 *
 * Recoge el patrón que se reimplementaba a mano en varias pantallas —píldora de
 * fondo gris, botón activo relleno de color, etiqueta blanca— y lo deja en un
 * solo sitio. La forma sale del conmutador Calendario/Agenda, que es el que
 * mejor estaba resuelto.
 *
 * No usa el `Tabs` de heroui a propósito: aquí no se navega, se cambia una vista
 * dentro de la misma pantalla, y `Tabs` arrastra su propia gestión de foco y
 * accesibilidad de navegación que aquí sobra y confunde a los lectores de
 * pantalla.
 *
 * `accentColor` permite que Contigo (warm) y los eventos (color por evento)
 * mantengan su paleta sin dejar de compartir la forma.
 *
 * **El color del texto NO se elige aquí, lo decide el contraste** (2026-09-10).
 * La primera versión pintaba la etiqueta activa de `#FFFFFF` fijo pasara lo que
 * pasara con `accentColor`, y eso es ilegible en cuanto el acento es claro: con
 * el celeste de marca —que es el DEFECTO, el del conmutador Mes/Agenda del
 * calendario— daba **2,64:1**, y con el dorado de Contigo 2,80:1. Ahora lo
 * resuelve `onColor()`, que compara los dos candidatos por contraste real: con
 * el celeste elige negro (7,95:1). Es el mismo arreglo del §H4/§A6-bis de
 * PLAN_DISENO, que ya había pasado en cinco pantallas.
 *
 * La etiqueta inactiva tampoco es un gris a mano: era `#8E8E93`, que sobre la
 * pista clara da 2,60:1 (por debajo incluso del 3:1 de elementos no
 * textuales). Ahora sale de `textSecondary`, que llega a 4,77:1 en claro y
 * 6,30:1 en oscuro.
 */
export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  /** Icono opcional a la izquierda de la etiqueta. */
  icon?: keyof typeof MaterialIcons.glyphMap;
}

interface SegmentedControlProps<T extends string> {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  /**
   * Relleno del segmento activo. Por defecto, ninguno de color: una superficie
   * un escalón más clara (`cardSelected`) con la letra normal, como el
   * conmutador de iOS. Así el ámbar no compite con la acción principal de la
   * pantalla (`design.md` §3: un relleno ámbar por pantalla). Pásalo solo si
   * el conmutador ES lo importante de la pantalla.
   */
  accentColor?: string;
  /** Háptica al cambiar (por defecto sí). */
  haptic?: boolean;
  /** Versión baja, para sitios con poco alto (p. ej. dentro de un header). */
  compact?: boolean;
  style?: ViewStyle;
  /** Etiqueta del grupo para lectores de pantalla. */
  accessibilityLabel?: string;
}

export default function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  accentColor,
  haptic = true,
  compact = false,
  style,
  accessibilityLabel,
}: SegmentedControlProps<T>) {
  const isDark = useColorScheme() === 'dark';
  // Letra del sistema grande: la etiqueta puede ir en dos líneas y sin icono
  // (a una línea «Sin leer (3)» perdía el número), con algo de margen lateral.
  const large = useLargeText();
  const roles = themeColors(isDark);
  const pal = isDark ? Palette.dark : Palette.light;
  const activeBg = accentColor ?? pal.cardSelected;
  // Sobre un relleno de color manda el contraste; sobre la superficie
  // neutra, la letra de siempre.
  const activeInk = accentColor ? onColor(accentColor) : roles.text;
  const inactiveInk = roles.textSecondary;

  return (
    <View
      style={[
        styles.track,
        {
          backgroundColor: isDark
            ? Palette.dark.cardRaised
            : Palette.light.backgroundSunken,
        },
        style,
      ]}
      accessibilityRole="tablist"
      accessibilityLabel={accessibilityLabel}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <PressableFeedback
            key={option.value}
            onPress={() => {
              if (active) return;
              if (haptic) h.select();
              onChange(option.value);
            }}
            style={[
              styles.segment,
              compact && styles.segmentCompact,
              large && styles.segmentLarge,
              active && { backgroundColor: activeBg },
              active && !accentColor && !isDark && styles.segmentLift,
            ]}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={option.label}
          >
            {option.icon && !large ? (
              <MaterialIcons
                name={option.icon}
                size={16}
                color={active ? activeInk : inactiveInk}
              />
            ) : null}
            <Text
              style={[
                styles.label,
                compact && styles.labelCompact,
                { color: active ? activeInk : inactiveInk },
                large && styles.labelLarge,
              ]}
              numberOfLines={large ? 2 : 1}
            >
              {option.label}
            </Text>
          </PressableFeedback>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  // Sin `flex: 1` (2026-12-03): dentro de una columna —una hoja, un bloque de
  // Ajustes— `flex: 1` es `flexBasis: 0` y la pista se aplastaba a alto 0
  // (en iOS y en Android): quedaba una raya y la píldora activa encima del
  // texto de debajo, sin etiquetas. Ahora ocupa el ancho de su columna con
  // `alignSelf: 'stretch'`; quien la pone en una FILA le pasa `style={{ flex: 1 }}`.
  // Lo vigila __tests__/segmentedControlLayout.test.ts.
  track: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'stretch',
    borderRadius: radii.md,
    padding: 2,
  },
  segment: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 6,
    // Alto mínimo propio: aunque el padre se equivoque, nunca menos que un dedo.
    minHeight: TouchTarget.min - 4,
    borderRadius: radii.sm,
  },
  // En claro, el blanco sobre la pista crema necesita un filo para verse
  // (en oscuro basta el escalón de luz).
  segmentLift: shadows.card as object,
  segmentCompact: {
    paddingVertical: 4,
    minHeight: 32,
    gap: 5,
  },
  label: {
    ...typography.subhead,
    fontWeight: '600',
  },
  labelCompact: {
    ...typography.caption,
  },
  segmentLarge: { paddingHorizontal: 4 },
  labelLarge: { textAlign: 'center', flexShrink: 1 },
});
