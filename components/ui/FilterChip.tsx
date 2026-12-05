/**
 * Un chip de filtro o de atajo («⭐ Clásicos», «Todas»): el de las
 * subcategorías en la fila de Navidad de Inicio y en la lista de canciones.
 *
 * - 36 pt de alto que se tocan como 44 (`hitSlop`): el mínimo de design.md.
 * - Texto de 14 (`subhead`), nunca por debajo de 13 (es para leer).
 * - Elegido = invertido (texto sobre fondo de texto), como los filtros de
 *   iOS; sin ámbar: el ámbar es de la acción de la pantalla.
 * - `onCard`: va sobre una fila o tarjeta (fondo hundido) y no sobre el
 *   fondo de la pantalla (fondo de tarjeta).
 */
import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useTheme } from '@/hooks/useTheme';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';

const CHIP_H = 36;
const SLOP = Math.ceil((TouchTarget.min - CHIP_H) / 2);

export default function FilterChip({
  label,
  emoji,
  selected = false,
  onPress,
  onCard = false,
  accessibilityRole = 'button',
  accessibilityLabel,
}: {
  label: string;
  emoji?: string;
  selected?: boolean;
  onPress: () => void;
  onCard?: boolean;
  accessibilityRole?: 'button' | 'tab';
  accessibilityLabel?: string;
}) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  return (
    <Pressable
      onPress={onPress}
      hitSlop={{ top: SLOP, bottom: SLOP }}
      accessibilityRole={accessibilityRole}
      accessibilityState={selected ? { selected: true } : undefined}
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [
        styles.chip,
        onCard && styles.chipOnCard,
        selected && styles.chipSelected,
        pressed && !selected && styles.chipPressed,
      ]}
    >
      <Text
        style={[styles.text, selected && styles.textSelected]}
        numberOfLines={1}
        maxFontSizeMultiplier={1.4}
      >
        {emoji ? `${emoji} ` : ''}
        {label}
      </Text>
    </Pressable>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    chip: {
      minHeight: CHIP_H,
      paddingHorizontal: spacing.md - 2,
      borderRadius: radii.pillFull,
      justifyContent: 'center',
      backgroundColor: t.card,
    },
    chipOnCard: {
      backgroundColor: t.backgroundSunken,
    },
    chipSelected: {
      backgroundColor: t.text,
    },
    chipPressed: {
      opacity: 0.7,
    },
    text: {
      ...typography.subhead,
      fontWeight: '500',
      color: t.text,
    },
    textSelected: {
      color: t.background,
      fontWeight: '600',
    },
  });
