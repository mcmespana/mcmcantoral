/**
 * «Equipo base» (`04-directo.md` §5.2): el móvil o tablet enchufado junto al
 * router que SIRVE el directo por la wifi del coro. Pantalla siempre
 * encendida y, en grande, lo que se canta y quién está conectado: hace de
 * monitor para la mesa de sonido. Los maestros dirigen desde sus móviles
 * (entran con el PIN); este solo reparte.
 */
import React, { useMemo } from 'react';
import {
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/hooks/useTheme';
import { useListVocab } from '@/hooks/useListVocab';
import { useNow } from '@/hooks/useNow';
import { useKeepAwakeWhileFocused } from '@/hooks/useKeepAwakeWhileFocused';
import { useLive } from '@/contexts/LiveContext';
import { useChoirSession } from '@/contexts/ChoirSessionContext';
import {
  INSTRUMENTO_LABEL,
  presenceSummary,
  type Instrumento,
} from '@/services/live/protocol';
import { viaLabel, countdownLabel } from '@/components/live/LiveLayer';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { songTitle } from '@/utils/songTitle';
import { bareTitle } from '@/utils/songWorkspace';

export default function EquipoBaseScreen() {
  useKeepAwakeWhileFocused('equipo-base');
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const v = useListVocab();
  const insets = useSafeAreaInsets();
  const live = useLive();
  const choir = useChoirSession();
  const now = useNow(true);

  const state = live.view.state;
  const items = state?.repertorio.items ?? [];
  const next =
    state && state.index >= 0 && state.index + 1 < items.length
      ? items[state.index + 1]
      : null;
  const sum = presenceSummary(live.presence, now);
  // La palabra más larga cabe entera: `adjustsFontSizeToFit` mira las líneas,
  // no las palabras, y partía «Celebra-r» (y en la web no hace nada).
  const { width } = useWindowDimensions();
  const title = state?.song
    ? songTitle(state.song.filename, state.song.title)
    : 'Sin canción todavía';
  const longest = Math.max(1, ...title.split(/\s+/).map((w) => w.length));
  const songSize = Math.min(
    typography.display.fontSize ?? 88,
    Math.floor((width - spacing.lg * 2) / (longest * 0.62)),
  );
  const code = choir.code ?? live.localSession?.key;

  if (live.role !== 'master') {
    return (
      <View style={[styles.screen, styles.center]}>
        <Text style={styles.title}>No hay ningún directo abierto</Text>
        <Text style={styles.meta}>
          Abre un directo desde {v.aOne} («Dirigir») en este dispositivo y
          vuelve aquí: lo servirá por la wifi del coro.
        </Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.screen}
      // En iOS la cabecera es transparente: sin esto, el aviso de arriba
      // quedaba debajo de ella y la clave salía pegada (usuario, 05/12/2026).
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={[
        styles.content,
        { paddingBottom: insets.bottom + spacing.xl },
      ]}
    >
      <View style={styles.banner}>
        <Text style={styles.bannerText}>
          {live.serving
            ? 'No bloquees este dispositivo: está sirviendo el directo.'
            : 'Este dispositivo no sirve el directo por la wifi (va por internet).'}
        </Text>
      </View>

      <Text style={styles.kicker}>
        {state?.repertorio.name ?? 'Directo'}
        {code ? ` · clave ${code}` : ''}
      </Text>
      {/* Se lee a un metro: grande, pero un título largo encoge en vez de
          cortarse («Somos hijas de la Iglesia» no cabe a 88 pt en un móvil). */}
      <Text
        style={[styles.song, { fontSize: songSize }]}
        numberOfLines={3}
        adjustsFontSizeToFit
        minimumFontScale={0.4}
      >
        {title}
      </Text>
      {state && state.index >= 0 ? (
        <Text style={styles.meta}>
          {state.index + 1} de {items.length}
          {state.song?.key ? ` · ${state.song.key}` : ''}
          {state.sectionCue ? ` · ahora: ${state.sectionCue.label}` : ''}
        </Text>
      ) : null}
      {next ? (
        <Text style={styles.next} numberOfLines={1}>
          Siguiente: {bareTitle(songTitle(next.filename, next.title))}
        </Text>
      ) : null}
      {state?.countdown ? (
        <Text style={styles.countdown}>
          {state.countdown.label} ·{' '}
          {countdownLabel(state.countdown.endsAt - now)}
        </Text>
      ) : null}

      <View style={styles.stats}>
        <Stat label="Conectados" value={String(sum.total)} styles={styles} />
        <Stat
          label="Por la wifi"
          value={String(sum.byVia.local)}
          styles={styles}
        />
        <Stat
          label="Por internet"
          value={String(sum.byVia.cloud)}
          styles={styles}
        />
        <Stat
          label="Dirigen"
          value={String(live.masterCount)}
          styles={styles}
        />
      </View>
      <Text style={styles.meta}>
        {Object.entries(sum.byInstrument)
          .map(([i, n]) => `${INSTRUMENTO_LABEL[i as Instrumento]} ${n}`)
          .join(' · ') || 'Nadie ha dicho su instrumento'}
      </Text>
      <Text style={[styles.meta, styles.mt]}>
        {live.via.length
          ? `Va por ${viaLabel(live.via)}`
          : 'Sin conexión: tus cambios no llegan'}
      </Text>
    </ScrollView>
  );
}

function Stat({
  label,
  value,
  styles,
}: {
  label: string;
  value: string;
  styles: ReturnType<typeof createStyles>;
}) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.background },
    center: {
      alignItems: 'center',
      justifyContent: 'center',
      padding: spacing.xl,
      gap: spacing.md,
    },
    content: { padding: spacing.lg, gap: spacing.sm },
    banner: {
      backgroundColor: t.accentSoft,
      borderRadius: radii.lg,
      padding: spacing.md,
      marginBottom: spacing.md,
    },
    bannerText: { ...typography.body, color: t.text, fontWeight: '600' },
    // Se lee a un metro: nada de 10 pt en mayúsculas encima del título.
    kicker: { ...typography.title, color: t.textSecondary },
    title: { ...typography.h2, color: t.text, textAlign: 'center' },
    song: { ...typography.display, color: t.text },
    meta: { ...typography.body, color: t.textSecondary },
    next: { ...typography.h3, color: t.textSecondary },
    countdown: {
      ...typography.h1,
      color: t.accentText,
      fontVariant: ['tabular-nums'],
    },
    mt: { marginTop: spacing.sm },
    stats: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
      marginTop: spacing.lg,
    },
    stat: {
      flexGrow: 1,
      flexBasis: '22%',
      minWidth: 120,
      backgroundColor: t.card,
      borderRadius: radii.lg,
      padding: spacing.md,
    },
    statValue: {
      ...typography.h0,
      color: t.text,
      fontVariant: ['tabular-nums'],
    },
    statLabel: { ...typography.caption, color: t.textSecondary },
  });
