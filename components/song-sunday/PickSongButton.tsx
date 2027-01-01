/**
 * «Elegir» en la cabecera de una canción abierta desde «Canciones para esta
 * semana»: la pone en su casilla y vuelve a la misa. Así, entrar a verla no
 * obliga a salir y buscarla otra vez para elegirla.
 */
import React from 'react';
import { StyleSheet, Text, TouchableOpacity } from 'react-native';
import { router } from 'expo-router';
import { MaterialIcons } from '@/components/ui/icons';
import type { MassMomentId } from '@/constants/massMoments';
import spacing from '@/constants/spacing';
import { TouchTarget } from '@/constants/theme';
import typography from '@/constants/typography';
import { useTheme } from '@/hooks/useTheme';
import { cantoralHref } from '@/utils/cantoralRoutes';
import { h } from '@/utils/haptics';
import {
  updateSundayPicks,
  useSundayPicksStore,
} from '@/utils/sundayPicksStore';
import { withPick } from '@/utils/sundaySongs';

export default function PickSongButton({
  filename,
  fecha,
  moment,
  lista,
}: {
  filename: string;
  fecha: string;
  moment: MassMomentId;
  /** La playlist desde la que se está haciendo la misa. */
  lista?: string;
}) {
  const t = useTheme();
  const { all } = useSundayPicksStore();
  const chosen = all[fecha]?.[moment] === filename;
  const label = chosen ? 'Elegida' : 'Elegir';
  return (
    <TouchableOpacity
      onPress={() => {
        h.add();
        updateSundayPicks((prev) => withPick(prev, fecha, moment, filename));
        router.dismissTo(cantoralHref('SundaySongs', { fecha, lista }));
      }}
      style={styles.button}
      accessibilityRole="button"
      accessibilityState={{ selected: chosen }}
      accessibilityLabel={`${label} para esta semana`}
    >
      {chosen ? (
        <MaterialIcons name="check" size={20} color={t.accentText} />
      ) : null}
      <Text style={[styles.text, { color: t.accentText }]}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: TouchTarget.min,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
  },
  text: { ...typography.title },
});
