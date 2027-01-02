/** El tono de una canción, con la misma pastilla que en las listas. */
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { KeyPillColors } from '@/constants/colors';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { radii } from '@/constants/uiStyles';
import { useSettings } from '@/contexts/SettingsContext';
import { CHROME_MAX_FONT_SCALE } from '@/hooks/useLargeText';
import { useTheme } from '@/hooks/useTheme';
import { keyLabel } from '@/utils/transposeKey';

export default function KeyTag({ songKey }: { songKey?: string }) {
  const t = useTheme();
  const { settings } = useSettings();
  const label = keyLabel(songKey, 0, settings.notation);
  if (!label) return null;
  return (
    <View
      style={[
        styles.pill,
        {
          backgroundColor: t.isDark
            ? KeyPillColors.bgDark
            : KeyPillColors.bgLight,
        },
      ]}
    >
      <Text
        style={[styles.text, { color: t.textSecondary }]}
        maxFontSizeMultiplier={CHROME_MAX_FONT_SCALE}
      >
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radii.xs,
  },
  text: { ...typography.caption, fontWeight: '700' },
});
