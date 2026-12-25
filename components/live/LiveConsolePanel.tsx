/**
 * La consola de quien dirige, en columna (`08-pendiente-vs-maqueta.md` §1, la
 * derecha de la maqueta del iPad): todo a un toque y sin hojas encima de la
 * letra. Avisos a todos, «Ahora hacemos…» con las secciones de la canción
 * que suena, cuenta atrás de bloque, quién está conectado (wifi del coro /
 * nube), quién dirige («Maestros»), quién sirve la wifi («Equipo base», que
 * lleva a su modo) y las reacciones. Arriba, si la canción las tiene, las **partes
 * propias** por instrumento («🎹 Teclados · DO · 2 siguen», `consoleParts`). Lo de menos uso —aviso libre, a un instrumento,
 * compartir, dejar de dirigir— sigue en «Más» (`LiveAvisosSheet`).
 *
 * Acoplada (iPad en horizontal) es una columna a la derecha de la letra;
 * flotando (iPad en vertical, móvil) es un cajón encima. Los controles son
 * de directo: 56 pt los que se tocan con prisa, 44 los chips.
 *
 * El cuerpo (`LiveConsoleBody`) es el mismo en el **modo mando** a pantalla
 * completa (`LiveMando`, el botón ⤢ junto a la ✕): un aparato para la letra
 * y otro para dirigir.
 */
import React, { useEffect, useMemo, useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { PressableFeedback } from 'heroui-native';
import { MaterialIcons } from '@/components/ui/icons';
import { useTheme } from '@/hooks/useTheme';
import { useNow } from '@/hooks/useNow';
import { useLeaveLive } from '@/hooks/useLeaveLive';
import { useLive } from '@/contexts/LiveContext';
import { useChoirSession } from '@/contexts/ChoirSessionContext';
import { useCantoralConfig } from '@/hooks/useCantoralConfig';
import { agregarReacciones, presenceSummary } from '@/services/live/protocol';
import LiveAvisosSheet, {
  SECTION_CUES,
} from '@/components/live/LiveAvisosSheet';
import { countdownLabel } from '@/components/live/LiveLayer';
import { sectionsForCue } from '@/utils/liveSections';
import { consolePartText, consoleParts } from '@/utils/liveConsoleParts';
import {
  baseStationStatus,
  mastersLine,
  viaBreakdown,
} from '@/utils/liveConsole';
import { followersLine } from '@/utils/liveMando';
import { songTitle } from '@/utils/songTitle';
import { bareTitle } from '@/utils/songWorkspace';
import { openCantoral } from '@/utils/cantoralNavigation';
import { useSongLeads } from '@/hooks/useSongLeads';
import { abcInstruments } from '@/utils/abcParts';
import { useSettings } from '@/contexts/SettingsContext';
import { TouchTarget } from '@/constants/theme';
import { radii, shadows } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { h } from '@/utils/haptics';

/** Las reacciones que se suman en la consola (las de la cinta, 8 s). */
const REACTIONS_WINDOW_MS = 60_000;
const COUNTDOWNS_MIN = [1, 2, 5];
const COUNTDOWN_LABEL = 'Cambio de bloque';
/** Cuánto se queda el ✓ en el aviso que se acaba de mandar. */
const SENT_MS = 1_500;

export default function LiveConsolePanel({
  onClose,
  onExpand,
  width,
  topInset = 0,
  bottomInset = 0,
  floating = false,
}: {
  onClose: () => void;
  /** Abrir el modo mando a pantalla completa (botón ⤢ junto a la ✕). */
  onExpand?: () => void;
  width: number;
  topInset?: number;
  bottomInset?: number;
  floating?: boolean;
}) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const live = useLive();
  // La presencia caduca: se recuenta cada 15 s, como en el mando.
  const now = useNow(live.role === 'master', 15_000);

  if (live.role !== 'master') return null;

  const state = live.view.state;
  // Sin conexión, la cuenta de quién sigue es la de antes: se dice lo otro.
  const offline = live.via.length === 0;
  const status = offline
    ? 'Sin conexión'
    : followersLine(presenceSummary(live.presence, now).total);
  const next =
    state && state.index >= 0
      ? state.repertorio.items[state.index + 1]
      : undefined;

  return (
    <View
      style={[
        styles.panel,
        { width, paddingTop: topInset + spacing.sm },
        floating && styles.floating,
      ]}
    >
      <View style={styles.header}>
        <View style={styles.liveDot} />
        <View
          style={styles.flex}
          accessible
          accessibilityLabel={`Diriges. ${status}${live.masterPin ? `. Código para dirigir, ${live.masterPin}` : ''}`}
        >
          <Text style={styles.headerTitle} numberOfLines={1}>
            {live.masterPin ? `Diriges · ${live.masterPin}` : 'Diriges'}
          </Text>
          <Text
            style={[styles.headerMeta, offline && styles.statWarn]}
            numberOfLines={1}
          >
            {status}
          </Text>
        </View>
        {onExpand ? (
          <PressableFeedback
            onPress={() => {
              h.tap();
              onExpand();
            }}
            style={styles.iconButton}
            accessibilityRole="button"
            accessibilityLabel="Modo mando a pantalla completa"
            accessibilityHint="La consola y la lista, sin la letra: para dirigir desde otro aparato"
            hitSlop={8}
          >
            <PressableFeedback.Highlight />
            <MaterialIcons
              name="open-in-full"
              size={20}
              color={t.textSecondary}
            />
          </PressableFeedback>
        ) : null}
        <PressableFeedback
          onPress={() => {
            h.tap();
            onClose();
          }}
          style={styles.iconButton}
          accessibilityRole="button"
          accessibilityLabel="Cerrar la consola"
          hitSlop={8}
        >
          <PressableFeedback.Highlight />
          <MaterialIcons name="close" size={22} color={t.textSecondary} />
        </PressableFeedback>
      </View>

      {next ? (
        <Text style={styles.next} numberOfLines={1}>
          Siguiente · {bareTitle(songTitle(next.filename, next.title))}
        </Text>
      ) : null}

      <LiveConsoleBody bottomInset={bottomInset} />
    </View>
  );
}

/**
 * Lo de dentro de la consola: partes, avisos, «Ahora hacemos», cuenta atrás,
 * quién está y «Más». Lo usan el panel y el modo mando.
 */
export function LiveConsoleBody({
  bottomInset = 0,
  showRibbonToggle = true,
  contentStyle,
}: {
  bottomInset?: number;
  /** El interruptor de la cinta de la letra (no en el mando sin letra). */
  showRibbonToggle?: boolean;
  contentStyle?: StyleProp<ViewStyle>;
}) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const live = useLive();
  const choir = useChoirSession();
  const config = useCantoralConfig();
  const [more, setMore] = useState(false);
  const leaveLive = useLeaveLive();
  const now = useNow(live.role === 'master');
  const { notation } = useSettings().settings;
  // El aviso recién mandado lleva un ✓ un momento: con prisa y sin mirar la
  // otra pantalla, quien dirige sabe que ha salido.
  const [sentId, setSentId] = useState<string | null>(null);
  useEffect(() => {
    if (!sentId) return;
    const id = setTimeout(() => setSentId(null), SENT_MS);
    return () => clearTimeout(id);
  }, [sentId]);

  const state = live.view.state;
  const content = state?.song?.content;
  const cues = useMemo(() => {
    const own = sectionsForCue(content);
    return own.length
      ? own
      : SECTION_CUES.map((label) => ({ index: -1, label }));
  }, [content]);
  const song = state?.song ?? null;
  const leadSongs = useMemo(
    () =>
      song
        ? [{ filename: song.filename, category: song.category, content }]
        : [],
    [song, content],
  );
  const leads = useSongLeads(leadSongs);

  if (live.role !== 'master') return null;

  const presence = presenceSummary(live.presence, now);
  const parts = song
    ? consoleParts({
        key: song.key,
        songCapo: song.capo,
        transpose: song.transpose,
        capoOverride: song.capoOverride,
        parts: song.parts,
        leads: leads.get(song.filename),
        scores: abcInstruments(content),
        byInstrument: presence.byInstrument,
        notation,
      })
    : [];
  const reactions = agregarReacciones(
    live.view.reacciones,
    now,
    REACTIONS_WINDOW_MS,
  );
  const countdown = state?.countdown ?? null;
  const code = choir.code ?? live.localSession?.key ?? '';
  const via = viaBreakdown(presence.byVia);
  const base = baseStationStatus({
    transports: live.transports,
    serving: live.serving,
    localAlive: live.via.includes('local'),
  });

  return (
    <>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.content,
          { paddingBottom: bottomInset + spacing.md },
          contentStyle,
        ]}
        showsVerticalScrollIndicator={false}
      >
        {parts.length ? (
          <>
            <Text style={styles.label}>En esta canción</Text>
            {parts.map((p) => (
              <View
                key={p.inst}
                style={styles.part}
                accessible
                accessibilityLabel={`${p.label}: ${consolePartText(p)}${
                  p.mismatch ? '. Revisa: suena distinto que el resto' : ''
                }`}
              >
                <Text style={styles.partMark}>{p.mark}</Text>
                <Text style={styles.partText} numberOfLines={2}>
                  <Text style={styles.partName}>{p.label}</Text>
                  {consolePartText(p) ? ` · ${consolePartText(p)}` : ''}
                  {p.mismatch ? <Text style={styles.warn}> ⚠</Text> : null}
                </Text>
              </View>
            ))}
          </>
        ) : null}

        <Text style={styles.label}>Avisos a todos</Text>
        <View style={styles.grid}>
          {config.livePresets.map((p) => (
            <PressableFeedback
              key={p.id}
              onPress={() => {
                h.tap();
                live.sendAviso({ kind: p.kind, text: p.text, preset: p.id });
                setSentId(p.id);
              }}
              style={styles.tile}
              accessibilityRole="button"
              accessibilityLabel={`Mandar a todos: ${p.text}`}
              accessibilityHint={sentId === p.id ? 'Mandado' : undefined}
            >
              <PressableFeedback.Highlight />
              {sentId === p.id ? (
                <MaterialIcons name="check" size={18} color={t.success} />
              ) : p.kind === 'destello' ? (
                <MaterialIcons name="flash-on" size={18} color={t.accentText} />
              ) : null}
              <Text style={styles.tileText} numberOfLines={2}>
                {p.text}
              </Text>
            </PressableFeedback>
          ))}
        </View>
        {showRibbonToggle ? (
          <ToggleRow
            label="Cinta de avisos en la letra"
            value={live.prefs.avisosRibbon}
            onChange={(avisosRibbon) => live.setPrefs({ avisosRibbon })}
            styles={styles}
          />
        ) : null}

        <Text style={styles.label}>Ahora hacemos</Text>
        <View style={styles.chips}>
          {cues.map((c) => {
            const active =
              state?.sectionCue?.label === c.label &&
              state.sectionCue.section === c.index;
            return (
              <Chip
                key={`${c.index}-${c.label}`}
                label={c.label}
                active={active}
                onPress={() => live.cueSection(c.index, c.label)}
                styles={styles}
              />
            );
          })}
          {/* También las de siempre (sin sección propia, `section: -1`):
              antes no se podían quitar. */}
          {state?.section != null ? (
            <Chip
              label="Quitar"
              onPress={() => live.cueSection(null)}
              styles={styles}
            />
          ) : null}
        </View>
        {/* El ajuste, después de los botones: lo de cada momento, primero. */}
        <ToggleRow
          label="Al pasar página, marcar la sección de esa página"
          value={live.prefs.cueOnTurn}
          onChange={(cueOnTurn) => live.setPrefs({ cueOnTurn })}
          styles={styles}
        />

        <Text style={styles.label}>
          {countdown ? (
            <>
              {countdown.label} ·{' '}
              <Text style={styles.tabular}>
                {countdownLabel(countdown.endsAt - now)}
              </Text>
            </>
          ) : (
            'Cuenta atrás de bloque'
          )}
        </Text>
        <View style={styles.chips}>
          {COUNTDOWNS_MIN.map((m) => (
            <Chip
              key={m}
              label={`${m} min`}
              onPress={() => live.startCountdown(COUNTDOWN_LABEL, m * 60_000)}
              styles={styles}
            />
          ))}
          {countdown ? (
            <Chip
              label="Quitar"
              onPress={() => live.clearCountdown()}
              styles={styles}
            />
          ) : null}
        </View>

        <View style={styles.divider} />

        <View
          style={styles.stat}
          accessible
          accessibilityLabel={`Conectados: ${presence.total}${via ? `. ${via}` : ''}${
            code ? `. Para seguir, la clave ${code}` : ''
          }`}
        >
          <Text style={styles.statLabel}>Conectados</Text>
          <Text style={[styles.statValue, styles.tabular]}>
            {presence.total}
          </Text>
          {via ? <Text style={styles.statMeta}>{via}</Text> : null}
          {/* La clave, a la vista para dictarla (antes, dentro del botón
              «Aviso libre, compartir (1234)…»). */}
          {code ? (
            <Text style={[styles.statMeta, styles.tabular]}>
              Para seguir, la clave {code}
            </Text>
          ) : null}
        </View>

        <View
          style={styles.stat}
          accessible
          accessibilityLabel={`Maestros: ${mastersLine(live.masters)}`}
        >
          <Text style={styles.statLabel}>Maestros</Text>
          <Text style={styles.statLine} numberOfLines={3}>
            {mastersLine(live.masters)}
          </Text>
        </View>

        {base ? (
          <PressableFeedback
            onPress={() => {
              h.tap();
              openCantoral('EquipoBase');
            }}
            style={[styles.stat, styles.statButton]}
            accessibilityRole="button"
            accessibilityLabel={`Equipo base: ${base.value}. ${base.meta}`}
            accessibilityHint="Abre el modo equipo base"
          >
            <PressableFeedback.Highlight />
            <View style={styles.flex}>
              <Text style={styles.statLabel}>Equipo base</Text>
              <Text
                style={[styles.statLine, base.warn && styles.statWarn]}
                numberOfLines={1}
              >
                {base.value}
              </Text>
              <Text style={styles.statMeta} numberOfLines={2}>
                {base.meta}
              </Text>
            </View>
            <MaterialIcons name="chevron-right" size={22} color={t.textMuted} />
          </PressableFeedback>
        ) : null}

        {reactions.length ? (
          <Text style={styles.reactions} accessibilityLabel="Reacciones">
            {reactions.map((r) => `${r.e} ${r.n}`).join('  ·  ')}
          </Text>
        ) : null}

        <PressableFeedback
          onPress={() => {
            h.tap();
            setMore(true);
          }}
          style={styles.more}
          accessibilityRole="button"
          accessibilityLabel="Más: aviso libre, a un instrumento, compartir y terminar"
        >
          <PressableFeedback.Highlight />
          <MaterialIcons name="campaign" size={22} color={t.text} />
          <Text style={styles.moreText} numberOfLines={1}>
            Aviso libre, QR y compartir
          </Text>
        </PressableFeedback>

        {/* Al final y pequeño: se encuentra sin ir a buscarlo, pero no está
            a mano de un toque sin querer (y pregunta antes). */}
        <PressableFeedback
          onPress={() => void leaveLive.leave()}
          style={styles.leave}
          accessibilityRole="button"
          accessibilityLabel={leaveLive.label}
        >
          <PressableFeedback.Highlight />
          <MaterialIcons name="logout" size={20} color={t.danger} />
          <Text style={styles.leaveText}>{leaveLive.label}</Text>
        </PressableFeedback>
      </ScrollView>

      <LiveAvisosSheet visible={more} onClose={() => setMore(false)} />
    </>
  );
}

type Styles = ReturnType<typeof createStyles>;

/** Un ajuste de la consola: el interruptor del sistema, como en Ajustes. */
function ToggleRow({
  label,
  value,
  onChange,
  styles,
}: {
  label: string;
  value: boolean;
  onChange: (v: boolean) => void;
  styles: Styles;
}) {
  const t = useTheme();
  return (
    <View style={styles.toggleRow}>
      <Text style={styles.toggleText} numberOfLines={3}>
        {label}
      </Text>
      <Switch
        value={value}
        onValueChange={(v) => {
          h.select();
          onChange(v);
        }}
        trackColor={{ false: t.separator, true: t.accent }}
        thumbColor={t.card}
        accessibilityLabel={label}
      />
    </View>
  );
}

function Chip({
  label,
  active,
  onPress,
  styles,
}: {
  label: string;
  active?: boolean;
  onPress: () => void;
  styles: Styles;
}) {
  return (
    <PressableFeedback
      onPress={() => {
        h.tap();
        onPress();
      }}
      style={[styles.chip, active && styles.chipActive]}
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
      accessibilityLabel={label}
    >
      <PressableFeedback.Highlight />
      <Text
        style={[styles.chipText, active && styles.chipTextActive]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </PressableFeedback>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    tabular: { fontVariant: ['tabular-nums'] },
    panel: {
      height: '100%',
      backgroundColor: t.card,
      borderLeftWidth: StyleSheet.hairlineWidth,
      borderLeftColor: t.separator,
      paddingHorizontal: spacing.md,
    },
    floating: {
      borderTopLeftRadius: radii.xl,
      borderBottomLeftRadius: radii.xl,
      borderLeftWidth: 0,
      ...shadows.overlay,
    },
    flex: { flex: 1 },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingBottom: spacing.xs,
    },
    headerTitle: { ...typography.subhead, fontWeight: '700', color: t.text },
    headerMeta: {
      ...typography.caption,
      color: t.textSecondary,
      fontVariant: ['tabular-nums'],
    },
    next: {
      ...typography.subhead,
      fontWeight: '600',
      color: t.accentText,
      paddingBottom: spacing.sm,
      flexShrink: 0,
    },
    liveDot: {
      width: 8,
      height: 8,
      borderRadius: radii.pillFull,
      backgroundColor: t.live,
    },
    iconButton: {
      width: TouchTarget.min,
      height: TouchTarget.min,
      borderRadius: radii.pillFull,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    content: { gap: spacing.xs },
    label: {
      ...typography.sectionLabel,
      color: t.textSecondary,
      marginTop: spacing.md,
      marginBottom: spacing.xs,
    },
    part: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      minHeight: TouchTarget.min - spacing.sm,
    },
    partMark: {
      ...typography.subhead,
      color: t.textSecondary,
      minWidth: 28,
      textAlign: 'center',
    },
    partText: { ...typography.subhead, color: t.textSecondary, flex: 1 },
    partName: { color: t.text, fontWeight: '600' },
    warn: { color: t.danger, fontWeight: '700' },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
    tile: {
      flexBasis: '46%',
      flexGrow: 1,
      minHeight: TouchTarget.live,
      paddingHorizontal: spacing.sm,
      // El mismo aviso que en la hoja «Directo»: el mismo radio.
      borderRadius: radii.lg,
      backgroundColor: t.cardRaised,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.xs,
      overflow: 'hidden',
    },
    tileText: {
      ...typography.button,
      color: t.text,
      textAlign: 'center',
      flexShrink: 1,
    },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
    // «Ahora hacemos» y la cuenta atrás se tocan con prisa: 56 pt.
    chip: {
      minHeight: TouchTarget.live,
      paddingHorizontal: spacing.md,
      borderRadius: radii.pillFull,
      backgroundColor: t.cardRaised,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    // Lo marcado, en ámbar suave (como en la hoja de avisos): el relleno
    // ámbar del mando es su ›.
    chipActive: { backgroundColor: t.accentSoft },
    chipText: { ...typography.subhead, color: t.text, fontWeight: '600' },
    chipTextActive: { color: t.accentText, fontWeight: '700' },
    divider: {
      height: StyleSheet.hairlineWidth,
      backgroundColor: t.separator,
      marginTop: spacing.lg,
    },
    stat: { marginTop: spacing.md, gap: 2 },
    statLabel: { ...typography.sectionLabel, color: t.textSecondary },
    statValue: { ...typography.h1, color: t.text },
    statMeta: { ...typography.caption, color: t.textSecondary },
    statLine: { ...typography.body, fontWeight: '600', color: t.text },
    statWarn: { color: t.danger },
    // El equipo base se toca (lleva a su modo): fila de 56 pt con chevron.
    statButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      minHeight: TouchTarget.live,
      marginHorizontal: -spacing.sm,
      paddingHorizontal: spacing.sm,
      paddingVertical: spacing.xs,
      borderRadius: radii.md,
      overflow: 'hidden',
    },
    reactions: { ...typography.title, color: t.text, marginTop: spacing.md },
    more: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      minHeight: TouchTarget.live,
      marginTop: spacing.lg,
      paddingHorizontal: spacing.md,
      borderRadius: radii.pillFull,
      backgroundColor: t.cardRaised,
      overflow: 'hidden',
    },
    moreText: { ...typography.button, color: t.text, flex: 1 },
    toggleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      minHeight: TouchTarget.min,
      marginTop: spacing.xs,
      borderRadius: radii.md,
      overflow: 'hidden',
    },
    toggleText: { ...typography.subhead, color: t.text, flex: 1 },
    leave: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'center',
      gap: spacing.xs,
      minHeight: TouchTarget.min,
      marginTop: spacing.sm,
      paddingHorizontal: spacing.md,
      borderRadius: radii.pillFull,
      overflow: 'hidden',
    },
    leaveText: { ...typography.subhead, color: t.danger },
  });
