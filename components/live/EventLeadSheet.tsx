/**
 * «Dirigir» el directo del evento (`09-directo-sencillo.md` §3): un código de
 * 4 cifras, el mismo para todos los que dirigen, que se comprueba contra la
 * huella que puso MCM Panel (`event.leadPinHash`).
 *
 *  - Si ya hay directo, se entra a dirigirlo con ese código (por la wifi del
 *    coro si está cerca; si no, por internet).
 *  - Si no lo hay y el evento tiene un solo bloque, se abre con él; si tiene
 *    varios, se elige (y también «Otra de tus playlists»); si no tiene
 *    ninguno (los ensayos), se elige una lista propia. Clave `liveKey`,
 *    `pin` = el código y el transporte del evento. Sin hoja intermedia.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { PressableFeedback } from 'heroui-native';
import BottomSheet from '@/components/BottomSheet';
import { claimAdminWithEventCode } from '@/services/adminService';
import { MaterialIcons } from '@/components/ui/icons';
import { useTheme } from '@/hooks/useTheme';
import { useRepertorios } from '@/hooks/useRepertorios';
import { useOpenRepertorio } from '@/hooks/useOpenRepertorio';
import { useLive, keyOfSessionId } from '@/contexts/LiveContext';
import { fetchLiveChoirSession } from '@/services/choirSessionService';
import {
  LOCAL_LIVE_AVAILABLE,
  discoverLive,
  type FoundLive,
} from '@/services/live/local/native';
import {
  BAD_EVENT_CODE,
  checkEventLeadCode,
  eventLeadStep,
  ownListsForLead,
} from '@/services/live/eventLead';
import { useListVocab } from '@/hooks/useListVocab';
import { displayListName } from '@/utils/vocab';
import { eventTransports } from '@/components/live/LiveStartSheet';
import LocalNetworkPrimer from '@/components/live/LocalNetworkPrimer';
import { waitFor } from '@/utils/waitFor';
import { useLocalNetworkPrimer } from '@/hooks/useLocalNetworkPrimer';
import { repertorioMeta } from '@/utils/repertorioMeta';
import { isSong, type Repertorio } from '@/services/repertorios';
import type { CantoralEvent } from '@/utils/cantoralConfig';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { h } from '@/utils/haptics';
import { logger } from '@/utils/logger';
import SheetScrollView from '@/components/sheet/sheetScroll';

export default function EventLeadSheet({
  visible,
  onClose,
  event,
  blocks,
}: {
  visible: boolean;
  onClose: () => void;
  event: CantoralEvent & { liveKey: string };
  /** Los bloques del evento, en el orden del día. */
  blocks: Repertorio[];
}) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const live = useLive();
  const reps = useRepertorios();
  const openRep = useOpenRepertorio();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [picking, setPicking] = useState(false);
  const [showOwn, setShowOwn] = useState(false);
  const v = useListVocab();
  const own = useMemo(
    () =>
      ownListsForLead(reps.list, reps.activeId, (r) => r.items.some(isSong)),
    [reps.list, reps.activeId],
  );
  const nearbyRef = useRef<FoundLive | null>(null);
  // iOS: sin la nota de «Red local» no se busca por la wifi.
  const primer = useLocalNetworkPrimer();

  // Con la hoja abierta, se mira si el directo ya está en la wifi del coro.
  // Al abrir, en blanco (ajuste durante el render, sin efecto en cascada).
  const [lastVisible, setLastVisible] = useState(visible);
  if (visible !== lastVisible) {
    setLastVisible(visible);
    if (visible) {
      setCode('');
      setError(null);
      setPicking(false);
      setShowOwn(false);
    }
  }

  useEffect(() => {
    if (!visible) return;
    nearbyRef.current = null;
    if (!LOCAL_LIVE_AVAILABLE || !primer.ready) return;
    const stop = discoverLive(
      (f) => {
        if (keyOfSessionId(f.sessionId) === event.liveKey) {
          nearbyRef.current = f;
        }
      },
      (service) => {
        if (nearbyRef.current?.service === service) nearbyRef.current = null;
      },
    );
    return stop;
  }, [visible, event.liveKey, primer.ready]);

  const done = () => {
    h.success();
    onClose();
  };

  const startWith = async (block: Repertorio) => {
    setBusy(true);
    setError(null);
    try {
      const repertorio = reps.activate(block);
      await live.start({
        code: event.liveKey,
        repertorio,
        pin: code.trim(),
        transports: await eventTransports(event.liveTransport),
        choirName: event.title,
      });
      done();
      openRep(repertorio);
    } catch (e) {
      logger.warn('[directo] no se pudo abrir el directo del evento', e);
      setError('No se pudo abrir el directo. ¿Hay conexión?');
      h.error();
    } finally {
      setBusy(false);
    }
  };

  const submit = async () => {
    if (busy) return;
    const codeOk = checkEventLeadCode(event, code);
    if (!codeOk) {
      setError(BAD_EVENT_CODE);
      h.error();
      return;
    }
    claimAdminWithEventCode(code);
    // La nota de «Red local» estaba a la vista: ahora pregunta iOS y empieza
    // a buscar. Se espera un poco a que aparezca el directo de la wifi del
    // coro; si no, se abriría otro en vez de unirse al que ya suena.
    const firstSearch = LOCAL_LIVE_AVAILABLE && !primer.ready;
    if (LOCAL_LIVE_AVAILABLE) primer.accept();
    setBusy(true);
    setError(null);
    const found = firstSearch
      ? await waitFor(() => nearbyRef.current, FIRST_SEARCH_MS)
      : nearbyRef.current;
    const cloudLive = found
      ? false
      : !!(await fetchLiveChoirSession(event.liveKey).catch(() => null));
    const step = eventLeadStep({
      codeOk,
      nearby: !!found,
      cloudLive,
      blocks: blocks.length,
      own: own.length,
    });
    setBusy(false);
    if (step === 'join-local' && found) {
      live.joinLocal(found, code.trim());
      done();
    } else if (step === 'join-cloud') {
      setBusy(true);
      const r = await live
        .joinWithPin(event.liveKey, code.trim())
        .catch(() => 'no-live' as const);
      setBusy(false);
      if (r === 'ok') done();
      else {
        h.error();
        setError(
          r === 'bad-pin'
            ? 'El directo abierto tiene otro código para dirigir: pídeselo a quien lo abrió.'
            : 'No se pudo entrar a dirigir. ¿Hay conexión?',
        );
      }
    } else if (step === 'pick-block') {
      h.tap();
      setPicking(true);
    } else if (step === 'start') {
      await startWith(blocks[0]);
    } else {
      setError(`Para dirigir, prepara antes ${v.aOne} con canciones.`);
    }
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Dirigir el directo">
      <SheetScrollView keyboardShouldPersistTaps="handled">
        {picking ? (
          <>
            <Text style={styles.body}>
              {blocks.length
                ? 'Aún no hay directo. ¿Con qué bloque empiezas?'
                : `Aún no hay directo. ¿Con qué ${v.one} empiezas?`}
            </Text>
            {blocks.map((b) => (
              <PickRow
                key={b.id}
                rep={b}
                label={b.name}
                onPress={() => void startWith(b)}
                disabled={busy}
              />
            ))}
            {blocks.length && !showOwn ? (
              <PressableFeedback
                onPress={() => {
                  h.select();
                  setShowOwn(true);
                }}
                style={styles.row}
                accessibilityRole="button"
                accessibilityLabel={otherOwnLabel(v)}
              >
                <PressableFeedback.Highlight />
                <MaterialIcons name="queue-music" size={24} color={t.text} />
                <Text style={[styles.rowTitle, styles.flex]}>
                  {otherOwnLabel(v)}
                </Text>
                <MaterialIcons
                  name="expand-more"
                  size={22}
                  color={t.textMuted}
                />
              </PressableFeedback>
            ) : null}
            {!blocks.length || showOwn ? (
              <>
                {blocks.length ? (
                  <Text style={styles.label}>{v.yours}</Text>
                ) : null}
                {own.map((r) => (
                  <PickRow
                    key={r.id}
                    rep={r}
                    label={displayListName(r.name, v)}
                    onPress={() => void startWith(r)}
                    disabled={busy}
                  />
                ))}
              </>
            ) : null}
            {busy ? <ActivityIndicator color={t.textMuted} /> : null}
          </>
        ) : (
          <>
            <Text style={styles.label}>Código para dirigir</Text>
            <View style={styles.inputRow}>
              <TextInput
                value={code}
                onChangeText={(v) => {
                  setError(null);
                  setCode(v.replace(/\D/g, '').slice(0, 4));
                }}
                placeholder="4 cifras"
                placeholderTextColor={t.textMuted}
                keyboardType="number-pad"
                style={[styles.input, styles.flex]}
                accessibilityLabel="Código para dirigir el evento, 4 cifras"
                returnKeyType="go"
                onSubmitEditing={() => void submit()}
                autoFocus
              />
              <PressableFeedback
                onPress={() => void submit()}
                isDisabled={busy || code.length !== 4}
                style={[
                  styles.go,
                  (busy || code.length !== 4) && styles.disabled,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Dirigir"
              >
                <PressableFeedback.Highlight />
                {busy ? (
                  <ActivityIndicator color={t.onAccent} />
                ) : (
                  <MaterialIcons
                    name="arrow-forward"
                    size={26}
                    color={t.onAccent}
                  />
                )}
              </PressableFeedback>
            </View>
            <Text style={styles.help}>
              El del evento: te lo da quien organiza. Para seguir no hace falta.
            </Text>
            {LOCAL_LIVE_AVAILABLE && primer.due ? <LocalNetworkPrimer /> : null}
          </>
        )}
        {error ? <Text style={styles.error}>{error}</Text> : null}
      </SheetScrollView>
    </BottomSheet>
  );
}

/** «Otra de tus playlists» / «Otro de tus repertorios». */
export function otherOwnLabel(v: { aOne: string; many: string }): string {
  return `${v.aOne.startsWith('una') ? 'Otra' : 'Otro'} de tus ${v.many}`;
}

function PickRow({
  rep,
  label,
  onPress,
  disabled,
}: {
  rep: Repertorio;
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const reps = useRepertorios();
  const d = reps.durationOf(rep);
  return (
    <PressableFeedback
      onPress={onPress}
      isDisabled={disabled}
      style={styles.row}
      accessibilityRole="button"
      accessibilityLabel={`Empezar el directo con ${label}`}
    >
      <PressableFeedback.Highlight />
      <MaterialIcons name="sensors" size={24} color={t.accentText} />
      <View style={styles.flex}>
        <Text style={styles.rowTitle} numberOfLines={1}>
          {label}
        </Text>
        <Text style={styles.help}>
          {repertorioMeta(rep, d.seconds, d.unknownSongs)}
        </Text>
      </View>
      <MaterialIcons name="chevron-right" size={22} color={t.textMuted} />
    </PressableFeedback>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    flex: { flex: 1 },
    label: {
      ...typography.sectionLabel,
      color: t.textSecondary,
      marginTop: spacing.sm,
      marginBottom: spacing.sm,
    },
    body: { ...typography.body, color: t.text, marginBottom: spacing.sm },
    help: { ...typography.caption, color: t.textMuted, marginTop: spacing.xs },
    error: { ...typography.subhead, color: t.danger, marginTop: spacing.md },
    inputRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    input: {
      ...typography.h2,
      minWidth: 0,
      color: t.text,
      backgroundColor: t.cardRaised,
      borderRadius: radii.md,
      paddingHorizontal: spacing.md,
      minHeight: TouchTarget.live,
    },
    go: {
      width: TouchTarget.live,
      height: TouchTarget.live,
      borderRadius: radii.pillFull,
      backgroundColor: t.accent,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    disabled: { opacity: 0.45 },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      minHeight: TouchTarget.live,
      paddingHorizontal: spacing.sm,
      borderRadius: radii.md,
      marginTop: spacing.sm,
      overflow: 'hidden',
    },
    rowTitle: { ...typography.title, color: t.text },
  });

/** La primera búsqueda por la wifi (con el aviso de iOS delante). */
const FIRST_SEARCH_MS = 6000;
