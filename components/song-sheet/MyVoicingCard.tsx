/**
 * «Tú» en la hoja de Tono y cejilla: cómo ves TÚ esta canción y tu
 * instrumento, a mano dentro de cada canción (antes solo en Ajustes).
 *
 *  · Plegado: tu instrumento y, si la canción lleva cejilla, «Con cejilla /
 *    Tono real» a un toque (el piano o la guitarra que cambian de idea).
 *  · Desplegado: «¿Qué tocas?» y, en los vientos, en qué está afinado.
 *
 * Es lo mismo que Ajustes → «¿Qué tocas?» (`utils/instrumentPresets.ts`):
 * vale para todas las canciones.
 */
import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PressableFeedback } from 'heroui-native';
import { MaterialIcons } from '@/components/ui/icons';
import { SheetCard, type SheetPalette } from '@/components/song-sheet/sheetKit';
import {
  CapoChoice,
  InstrumentPicker,
  TuningChoice,
  useMyInstrument,
} from '@/components/live/LivePrefsSettings';
import { TouchTarget } from '@/constants/theme';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { h } from '@/utils/haptics';

export default function MyVoicingCard({
  palette: p,
  youSee,
  hasCapo,
}: {
  palette: SheetPalette;
  /** «DO», «SOL C/5»: lo que ves tú. */
  youSee?: string;
  /** La canción lleva cejilla (si no, «Con cejilla» no cambia nada). */
  hasCapo: boolean;
}) {
  const mine = useMyInstrument();
  const [open, setOpen] = useState(false);
  const name = mine.preset
    ? [mine.preset.mark, mine.preset.label].filter(Boolean).join(' ')
    : '¿Qué tocas?';
  return (
    <SheetCard
      palette={p}
      label="Tú"
      status={youSee ? `Ves ${youSee}` : undefined}
    >
      <PressableFeedback
        onPress={() => {
          h.select();
          setOpen((o) => !o);
        }}
        style={styles.row}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`Tu instrumento: ${mine.preset?.label ?? 'sin elegir'}. Cambiar`}
      >
        <PressableFeedback.Highlight />
        <Text style={[styles.name, { color: p.text }]} numberOfLines={1}>
          {name}
        </Text>
        <Text style={[styles.change, { color: p.textSecondary }]}>Cambiar</Text>
        <MaterialIcons
          name={open ? 'expand-less' : 'expand-more'}
          size={22}
          color={p.textSecondary}
        />
      </PressableFeedback>
      {hasCapo || open ? <CapoChoice /> : null}
      {open ? (
        <View>
          <InstrumentPicker />
          <TuningChoice />
        </View>
      ) : null}
    </SheetCard>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: TouchTarget.min,
    overflow: 'hidden',
  },
  name: { ...typography.body, fontWeight: '600', flex: 1 },
  change: { ...typography.subhead, fontWeight: '600' },
});
