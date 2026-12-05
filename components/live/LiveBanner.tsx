/**
 * La banda del directo fuera del Atril: en el repertorio (la playlist) que
 * se está editando o tocando mientras diriges o sigues un directo.
 *
 * Rehecha el 05/12/2026 (antes `ChoirSessionBanner`, heredada de MCM App):
 * era un bloque ámbar macizo —el segundo relleno ámbar de la pantalla— que
 * decía «Líder de coro · ensayos-2026» (la CLAVE del directo, no su nombre),
 * «Tono: original» (que no significa nada en una lista: cada canción lleva
 * el suyo) y traía QR y compartir, que ya no hacen falta: a un directo se
 * entra eligiendo el coro (Coro Consolación Castellón) o el evento de
 * Navidad, no con un código. Como en MCM App (4/12), ahora es discreta y
 * habla el idioma del directo (D-12: Dirige / Sigue):
 *
 *   ●  Diriges · Ensayos 2026                    ›   ✕
 *      Ahora: Feliz Navidad · 12 te siguen
 *
 *  - Tocarla lleva a **la canción que suena** (quien sigue y va por libre,
 *    vuelve con el maestro).
 *  - ✕ termina (quien dirige lo confirma: se acaba para todos) o deja de
 *    seguir.
 *
 * El rojo es el de `live` (solo para «en directo», design.md §3).
 */
import React, { useMemo } from 'react';
import { StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { PressableFeedback } from 'heroui-native';
import { MaterialIcons } from '@/components/ui/icons';
import { useTheme } from '@/hooks/useTheme';
import { useNow } from '@/hooks/useNow';
import { useLive } from '@/contexts/LiveContext';
import { useChoirSession } from '@/contexts/ChoirSessionContext';
import { useRepertorios } from '@/hooks/useRepertorios';
import { useOpenRepertorio } from '@/hooks/useOpenRepertorio';
import { presenceSummary } from '@/services/live/protocol';
import { isSong } from '@/services/repertorios';
import { openCantoral } from '@/utils/cantoralNavigation';
import { songRouteParams } from '@/utils/songNavList';
import { confirmAsync } from '@/utils/confirmDialog';
import { liveBannerText, remoteSongRouteParams } from '@/utils/liveNowPlaying';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { h } from '@/utils/haptics';

export default function LiveBanner({ style }: { style?: ViewStyle }) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const live = useLive();
  const choir = useChoirSession();
  const reps = useRepertorios();
  const openRep = useOpenRepertorio();
  const isMaster = live.role === 'master';
  // Cuántos te siguen: la presencia caduca, así que se recuenta cada 15 s.
  const now = useNow(isMaster, 15_000);

  if (live.role === 'off') return null;

  const state = live.view.state;
  const song = state?.song ?? null;
  const text = liveBannerText({
    role: isMaster ? 'master' : 'follower',
    free: live.free,
    name: state?.repertorio.name || choir.session?.choirName,
    masterName: state?.by.name || choir.session?.master?.name,
    nowTitle: song?.title ?? live.remote?.title,
    following: isMaster ? presenceSummary(live.presence, now).total : 0,
  });

  // A la canción que suena.
  const canOpen = isMaster ? !!song : live.free || !!live.remote;
  const openNow = () => {
    h.tap();
    if (!isMaster) {
      // Volver con el maestro ya lleva a su canción (`useChoirFollower`).
      if (live.free) return live.setFree(false);
      if (live.remote)
        openCantoral('SongDetail', remoteSongRouteParams(live.remote));
      return;
    }
    if (!song || !state) return;
    // Con su repertorio, para que ‹ › sigan la lista del directo.
    const rep = [...reps.list, ...reps.packs].find(
      (r) => r.id === state.repertorio.id,
    );
    const at = rep
      ? rep.items.filter(isSong).findIndex((s) => s.filename === song.filename)
      : -1;
    if (rep && at >= 0) return openRep(rep, at);
    openCantoral(
      'SongDetail',
      songRouteParams({
        filename: song.filename,
        list: [
          {
            filename: song.filename,
            title: song.title ?? song.filename,
            author: song.author,
            key: song.key,
            capo: song.capo,
            content: song.content ?? '',
          },
        ],
        currentIndex: 0,
        source: 'selection',
        firebaseCategory: song.category,
      }),
    );
  };

  const leave = async () => {
    h.tap();
    if (isMaster) {
      const ok = await confirmAsync({
        title: choir.isOwner ? '¿Terminar el directo?' : '¿Dejar de dirigir?',
        message: choir.isOwner
          ? 'Quienes te siguen dejarán de ver tus canciones.'
          : 'El directo sigue con quien lo abrió.',
        confirmLabel: choir.isOwner ? 'Terminar' : 'Dejar de dirigir',
        destructive: true,
      });
      if (!ok) return;
    }
    void live.end();
  };

  return (
    <View
      testID="live-banner"
      style={[styles.banner, style]}
      accessibilityRole="summary"
    >
      <PressableFeedback
        onPress={openNow}
        isDisabled={!canOpen}
        style={styles.main}
        accessibilityRole="button"
        accessibilityLabel={text.a11y}
        accessibilityHint={canOpen ? 'Abre la canción que suena' : undefined}
      >
        <PressableFeedback.Highlight />
        <View style={styles.dotHalo}>
          <View style={styles.dot} />
        </View>
        <View style={styles.textBlock}>
          <Text style={styles.title} numberOfLines={1}>
            {text.title}
          </Text>
          <Text style={styles.detail} numberOfLines={1}>
            {text.detail}
          </Text>
        </View>
        {canOpen ? (
          <MaterialIcons name="chevron-right" size={22} color={t.textMuted} />
        ) : null}
      </PressableFeedback>
      <View style={[styles.rule, { backgroundColor: t.separator }]} />
      <PressableFeedback
        onPress={() => void leave()}
        style={styles.close}
        accessibilityRole="button"
        accessibilityLabel={
          isMaster
            ? choir.isOwner
              ? 'Terminar el directo'
              : 'Dejar de dirigir'
            : 'Dejar de seguir el directo'
        }
      >
        <PressableFeedback.Highlight />
        <MaterialIcons name="close" size={20} color={t.textSecondary} />
      </PressableFeedback>
    </View>
  );
}

const DOT = 10;

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    banner: {
      flexDirection: 'row',
      alignItems: 'stretch',
      marginHorizontal: spacing.md,
      marginTop: spacing.sm,
      marginBottom: spacing.xs,
      minHeight: TouchTarget.live,
      borderRadius: radii.lg,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: t.separator,
      backgroundColor: t.card,
      overflow: 'hidden',
    },
    main: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm + spacing.xs,
      paddingLeft: spacing.md,
      paddingRight: spacing.sm,
      paddingVertical: spacing.sm,
    },
    // El punto con un halo suave del mismo rojo: se ve «encendido» sin
    // latir (nada se mueve en la pantalla de editar).
    dotHalo: {
      width: DOT * 2,
      height: DOT * 2,
      borderRadius: radii.pillFull,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: t.liveSoft,
    },
    dot: {
      width: DOT,
      height: DOT,
      borderRadius: radii.pillFull,
      backgroundColor: t.live,
    },
    textBlock: { flex: 1, minWidth: 0 },
    title: {
      ...typography.subhead,
      fontWeight: '600',
      color: t.text,
    },
    detail: {
      ...typography.footnote,
      color: t.textSecondary,
      marginTop: 1,
      fontVariant: ['tabular-nums'],
    },
    rule: {
      width: StyleSheet.hairlineWidth,
      marginVertical: spacing.sm,
    },
    close: {
      width: TouchTarget.live,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
  });
