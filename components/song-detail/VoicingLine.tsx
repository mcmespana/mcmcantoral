/**
 * La segunda línea de una canción en una lista (`design.md` §4): quién
 * empieza (🎺) al principio, el tono como lo ve este aparato
 * («SOL · C/3 · +5», `utils/songVoicing.ts`), «ahora / siguiente» y, al
 * final, los solos y quien cierra. Sin tachados: lo cambiado va en color
 * (ámbar), los semitonos con fondo, lo que es solo de tu instrumento en
 * relieve y lo que no cuadra, ⚠.
 */
import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/hooks/useTheme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import type { VoicingToken } from '@/utils/songVoicing';

export default function VoicingLine({
  intro,
  tokens,
  sub,
  status,
  solo,
  onAccent = false,
}: {
  intro?: string;
  tokens?: readonly VoicingToken[];
  /** Texto de siempre, si no hay `tokens`. */
  sub?: string;
  /** «ahora», «siguiente». */
  status?: string | null;
  solo?: string;
  /** La fila va sobre el ámbar (la de ahora). */
  onAccent?: boolean;
}) {
  const t = useTheme();
  // Una por fila de la Lista: los estilos, solo cuando cambia el tema.
  const styles = useMemo(() => createStyles(t), [t]);
  const hasTokens = !!tokens?.length;
  if (!intro && !hasTokens && !sub && !status && !solo) return null;
  const base = [styles.text, onAccent && styles.onAccent];
  return (
    <View style={styles.line}>
      {intro ? <Text style={base}>{intro}</Text> : null}
      {hasTokens ? (
        tokens!.map((k, i) => (
          <Text
            key={`${k.text}-${i}`}
            style={[
              ...base,
              styles[k.tone],
              onAccent && styles.onAccent,
              onAccent && k.tone !== 'plain' && styles.boxOnAccent,
            ]}
          >
            {k.text}
          </Text>
        ))
      ) : sub ? (
        <Text style={base} numberOfLines={1}>
          {sub}
        </Text>
      ) : null}
      {status ? (
        <Text style={[...base, styles.status]} numberOfLines={1}>
          {hasTokens || sub ? `· ${status}` : status}
        </Text>
      ) : null}
      {solo ? <Text style={base}>{solo}</Text> : null}
    </View>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) => {
  const box = {
    paddingHorizontal: 5,
    borderRadius: radii.xs,
    overflow: 'hidden' as const,
    fontWeight: '700' as const,
  };
  return StyleSheet.create({
    line: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs + 2,
      marginTop: 2,
      overflow: 'hidden',
    },
    text: {
      ...typography.footnote,
      color: t.textSecondary,
      fontVariant: ['tabular-nums'],
    },
    status: { flexShrink: 1, marginLeft: -2 },
    plain: {},
    changed: { color: t.accentText, fontWeight: '700' },
    semis: { ...box, backgroundColor: t.accentSoft, color: t.accentText },
    mine: {
      ...box,
      color: t.text,
      borderWidth: StyleSheet.hairlineWidth * 2,
      borderColor: t.textMuted,
    },
    warn: { color: t.danger, fontWeight: '700' },
    onAccent: { color: t.onAccent },
    boxOnAccent: {
      ...box,
      backgroundColor: 'transparent',
      borderWidth: 1,
      borderColor: t.onAccent,
    },
  });
};
