/**
 * «Unirme a un directo» (`09-directo-sencillo.md` §5), en este orden:
 *
 *  1. **Para ti**: el directo de tu coro y el del evento, si los hay.
 *  2. **Cerca de ti**: la wifi del coro (Bonjour).
 *  3. **Con la clave.**
 *  4. **Escanear el QR.**
 *  5. Plegado al final: «¿Vas a dirigir con alguien?» → el «código para
 *     dirigir» (antes «PIN de maestro», D-08).
 *
 * Con `presetKey` (la tarjeta del evento) o tocando el evento en «Para ti»,
 * se une solo: si el directo aún no ha empezado, espera escuchando
 * `choirSessions/<clave>` y la wifi del coro, y entra en cuanto aparece
 * (`09` §3). Por ese camino nunca sale «No hay ningún directo con esa clave».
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
import QrScannerModal, {
  isQrScanSupported,
} from '@/components/playlist/QrScannerModal';
import { MaterialIcons } from '@/components/ui/icons';
import LiveDot from '@/components/live/LiveDot';
import { InstrumentPicker } from '@/components/live/LivePrefsSettings';
import LocalNetworkPrimer, {
  LocalNetworkDeniedHint,
} from '@/components/live/LocalNetworkPrimer';
import { useLocalNetworkPrimer } from '@/hooks/useLocalNetworkPrimer';
import { useTheme } from '@/hooks/useTheme';
import { useCantoralConfig } from '@/hooks/useCantoralConfig';
import { useChoirLive } from '@/hooks/useChoirLive';
import { useLive, keyOfSessionId } from '@/contexts/LiveContext';
import { useChoirSession } from '@/contexts/ChoirSessionContext';
import {
  fetchLiveChoirSession,
  isSessionKey,
  subscribeChoirSession,
} from '@/services/choirSessionService';
import {
  LOCAL_LIVE_AVAILABLE,
  discoverLive,
  type FoundLive,
} from '@/services/live/local/native';
import { isValidPin } from '@/services/live/protocol';
import { joinSheetForYou } from '@/services/live/forYou';
import { openCantoral } from '@/utils/cantoralNavigation';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { h } from '@/utils/haptics';
import { logger } from '@/utils/logger';
import SheetScrollView from '@/components/sheet/sheetScroll';

/** Sin wifi del coro en este rato, se sugiere el QR o internet (§5.3). */
const NEARBY_HINT_MS = 10_000;
/** Si el directo ya está, se da un momento a la wifi del coro antes que a internet. */
const WIFI_FIRST_MS = 2_500;

export const WAITING_TEXT =
  'Aún no ha empezado. En cuanto quien dirige lo abra, entras solo.';
export const LEAD_CODE_HELP =
  'Te lo da quien abrió el directo (lo tiene en su menú de directo). Para seguir no hace falta.';

export default function LiveJoinSheet({
  visible,
  onClose,
  presetKey,
  onLead,
}: {
  visible: boolean;
  onClose: () => void;
  /** La clave del evento: se espera y se entra solo. */
  presetKey?: string | null;
  /** «¿Diriges tú?» (la hoja del código del evento). */
  onLead?: () => void;
}) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const live = useLive();
  const choir = useChoirSession();
  const config = useCantoralConfig();
  const choirLive = useChoirLive(visible);
  // iOS: la nota antes del aviso de «Red local» (la primera vez).
  const primer = useLocalNetworkPrimer();
  const wifiReady = primer.ready;
  const [nearby, setNearby] = useState<FoundLive[]>([]);
  const [typedCode, setCode] = useState<string | null>(null);
  const code = typedCode ?? '';
  const [pin, setPin] = useState('');
  const [leadOpen, setLeadOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [slow, setSlow] = useState(false);
  /** El evento tocado en «Para ti» (espera como con `presetKey`). */
  const [pickedWait, setPickedWait] = useState<string | null>(null);
  const waitKey = presetKey ?? pickedWait;
  /** null = mirando; false = aún no ha empezado (por clave esperada). */
  const [waitState, setWaitState] = useState<{
    key: string;
    live: boolean;
  } | null>(null);
  const waitLive =
    waitState && waitState.key === waitKey ? waitState.live : null;
  /** La cámara, cuando la hoja ya se ha ido (iOS: un Modal cada vez). */
  const toScan = useRef(false);
  const [scanning, setScanning] = useState(false);
  const joinedRef = useRef(false);
  const openedAtRef = useRef(0);
  // Lo que usan los avisos de Bonjour y la suscripción (siempre lo último).
  const autoRef = useRef<{
    waitKey?: string | null;
    joinNearby: (f: FoundLive) => void;
  } | null>(null);

  const navidad = config.effectiveMode === 'navidad' && !!config.event;
  const forYou = joinSheetForYou({
    choir: choirLive,
    eventKey: navidad ? (config.event?.liveKey ?? null) : null,
    eventTitle: config.event?.title ?? '',
    mine: live.role !== 'off' ? (choir.code ?? null) : null,
  });

  // Al cerrar se olvida lo de esta vez (ajuste durante el render).
  const [lastVisible, setLastVisible] = useState(visible);
  if (visible !== lastVisible) {
    setLastVisible(visible);
    if (!visible) {
      setPickedWait(null);
      setWaitState(null);
      setLeadOpen(false);
      setPin('');
      setError(null);
      setCode(null);
    }
  }
  useEffect(() => {
    if (visible) openedAtRef.current = Date.now();
  }, [visible]);

  // Buscar por la wifi solo con la hoja abierta (el permiso de red local de
  // iOS sale aquí, cuando la persona lo ha pedido y tras nuestra nota).
  useEffect(() => {
    if (!visible || !LOCAL_LIVE_AVAILABLE || !wifiReady) return;
    joinedRef.current = false;
    const stop = discoverLive(
      (f) => {
        setNearby((prev) =>
          prev.some((p) => p.service === f.service)
            ? prev.map((p) => (p.service === f.service ? f : p))
            : [...prev, f],
        );
        // Esperando el del evento: por la wifi en cuanto aparece.
        const auto = autoRef.current;
        if (
          auto?.waitKey &&
          !joinedRef.current &&
          keyOfSessionId(f.sessionId) === auto.waitKey
        ) {
          auto.joinNearby(f);
        }
      },
      (service) =>
        setNearby((prev) => prev.filter((p) => p.service !== service)),
    );
    const timer = setTimeout(() => setSlow(true), NEARBY_HINT_MS);
    return () => {
      stop();
      clearTimeout(timer);
      setNearby([]);
      setSlow(false);
    };
  }, [visible, wifiReady]);

  const finish = () => {
    joinedRef.current = true;
    h.success();
    onClose();
  };

  /** Seguir (sin código) o, con el código para dirigir, dirigir. */
  const leadPin = leadOpen ? pin : '';

  const joinNearby = (f: FoundLive, asLead = false) => {
    if (asLead && leadPin && !isValidPin(leadPin)) {
      setError('El código para dirigir son 4 cifras.');
      return;
    }
    live.joinLocal(f, asLead ? leadPin || undefined : undefined);
    finish();
  };

  const joinByCode = async (key: string) => {
    if (!isSessionKey(key)) {
      setError('La clave son 4 cifras.');
      return;
    }
    // Con la nota a la vista en esta hoja: el directo puede ir también por
    // la wifi del coro (y entonces iOS pregunta).
    primer.accept();
    setBusy(true);
    setError(null);
    try {
      if (leadPin) {
        const r = await live.joinWithPin(key, leadPin);
        if (r !== 'ok') {
          setError(
            r === 'bad-pin'
              ? 'Ese no es el código para dirigir de ese directo.'
              : 'No hay ningún directo con esa clave.',
          );
          h.error();
          return;
        }
      } else {
        const session = await fetchLiveChoirSession(key);
        if (!session) {
          setError('No hay ningún directo con esa clave.');
          h.error();
          return;
        }
        await choir.joinAsSlave(key);
      }
      finish();
    } catch {
      setError('No se pudo conectar. ¿Hay internet?');
      h.error();
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    autoRef.current = { waitKey, joinNearby: (f) => joinNearby(f) };
  });

  // Esperar al directo del evento: se escucha su nodo y, en cuanto existe,
  // se entra (dando antes un momento a la wifi del coro, que no gasta datos).
  useEffect(() => {
    if (!visible || !waitKey || !isSessionKey(waitKey)) return;
    let joinTimer: ReturnType<typeof setTimeout> | null = null;
    let unsub: (() => void) | null = null;
    try {
      unsub = subscribeChoirSession(
        waitKey,
        (session) => {
          if (joinedRef.current) return;
          if (!session) {
            setWaitState({ key: waitKey, live: false });
            return;
          }
          setWaitState({ key: waitKey, live: true });
          if (joinTimer) return;
          const elapsed = Date.now() - openedAtRef.current;
          joinTimer = setTimeout(
            () => {
              if (joinedRef.current) return;
              joinedRef.current = true;
              void choir.joinAsSlave(waitKey).then(() => {
                h.success();
                onClose();
              });
            },
            LOCAL_LIVE_AVAILABLE ? Math.max(0, WIFI_FIRST_MS - elapsed) : 0,
          );
        },
        (e) => {
          // Sin internet: se sigue esperando por la wifi del coro.
          logger.warn('[directo] esperar al directo', e);
          setWaitState({ key: waitKey, live: false });
        },
      );
    } catch (e) {
      // Clave rara o sin Firebase: se espera solo por la wifi del coro.
      logger.warn('[directo] esperar al directo', e);
      void Promise.resolve().then(() =>
        setWaitState({ key: waitKey, live: false }),
      );
    }
    return () => {
      unsub?.();
      if (joinTimer) clearTimeout(joinTimer);
    };
    // `choir` y `onClose` cambian de identidad a menudo: la espera es por clave.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, waitKey]);

  /** Lo entra (y dice si no hay directo) la pantalla de los enlaces. */
  const joinScanned = (key: string) => {
    setScanning(false);
    openCantoral('SelectedSongs', { c: key });
  };

  return (
    <>
      <BottomSheet
        visible={visible}
        onClose={onClose}
        title={presetKey ? 'Unirme al directo' : 'Unirme a un directo'}
        onCloseComplete={() => {
          if (!toScan.current) return;
          toScan.current = false;
          setScanning(true);
        }}
      >
        <SheetScrollView keyboardShouldPersistTaps="handled">
          {waitKey ? (
            <View style={styles.wait} accessibilityLiveRegion="polite">
              <View style={styles.waitRow}>
                <ActivityIndicator color={t.accentText} />
                <Text style={[styles.body, styles.flex]}>
                  {waitLive === false
                    ? WAITING_TEXT
                    : waitLive
                      ? 'Ya ha empezado: entrando…'
                      : 'Buscando el directo…'}
                </Text>
              </View>
              {onLead && waitLive === false ? (
                <PressableFeedback
                  onPress={() => {
                    h.tap();
                    onLead();
                  }}
                  style={styles.textButton}
                  accessibilityRole="button"
                  accessibilityLabel="¿Diriges tú? Dirigir con el código del evento"
                >
                  <PressableFeedback.Highlight />
                  <Text style={styles.textButtonText}>¿Diriges tú?</Text>
                </PressableFeedback>
              ) : null}
            </View>
          ) : null}

          {forYou.length && !waitKey ? (
            <>
              <Text style={styles.label}>Para ti</Text>
              {forYou.map((row) => (
                <PressableFeedback
                  key={row.key}
                  onPress={() => {
                    if (row.live) void joinByCode(row.key);
                    else {
                      h.tap();
                      setPickedWait(row.key);
                    }
                  }}
                  style={styles.row}
                  accessibilityRole="button"
                  accessibilityLabel={`Unirme: ${row.title}`}
                >
                  <PressableFeedback.Highlight />
                  {row.live ? (
                    <View style={styles.rowIcon}>
                      <LiveDot />
                    </View>
                  ) : (
                    <MaterialIcons
                      name="event"
                      size={24}
                      color={t.accentText}
                    />
                  )}
                  <View style={styles.flex}>
                    <Text style={styles.rowTitle} numberOfLines={1}>
                      {row.title}
                    </Text>
                    <Text style={styles.help} numberOfLines={1}>
                      {row.subtitle}
                    </Text>
                  </View>
                  <MaterialIcons
                    name="chevron-right"
                    size={22}
                    color={t.textMuted}
                  />
                </PressableFeedback>
              ))}
            </>
          ) : null}

          {LOCAL_LIVE_AVAILABLE ? (
            <>
              <Text style={styles.label}>Cerca de ti (wifi del coro)</Text>
              {!wifiReady ? (
                primer.due ? (
                  <LocalNetworkPrimer onContinue={primer.accept} />
                ) : null
              ) : nearby.length === 0 ? (
                <>
                  <View style={styles.searching}>
                    <ActivityIndicator color={t.textMuted} />
                    <Text style={styles.help}>
                      {slow
                        ? '¿Estás en la wifi del coro? Si no, usa la clave o el QR (va por internet).'
                        : 'Buscando…'}
                    </Text>
                  </View>
                  {slow ? <LocalNetworkDeniedHint /> : null}
                </>
              ) : (
                nearby.map((f) => (
                  <PressableFeedback
                    key={f.service}
                    onPress={() => joinNearby(f, true)}
                    style={styles.row}
                    accessibilityRole="button"
                    accessibilityLabel={`Unirme a ${f.title}`}
                  >
                    <PressableFeedback.Highlight />
                    <MaterialIcons name="wifi" size={24} color={t.accentText} />
                    <View style={styles.flex}>
                      <Text style={styles.rowTitle} numberOfLines={1}>
                        {f.title}
                      </Text>
                      {keyOfSessionId(f.sessionId) ? (
                        <Text style={styles.help}>
                          Clave {keyOfSessionId(f.sessionId)}
                        </Text>
                      ) : null}
                    </View>
                    <MaterialIcons
                      name="chevron-right"
                      size={22}
                      color={t.textMuted}
                    />
                  </PressableFeedback>
                ))
              )}
            </>
          ) : null}

          <Text style={styles.label}>Con la clave</Text>
          <View style={styles.inputRow}>
            <TextInput
              value={code}
              onChangeText={(v) => {
                setError(null);
                setCode(v.trim());
              }}
              placeholder="4 cifras"
              placeholderTextColor={t.textMuted}
              keyboardType="number-pad"
              style={[styles.input, styles.flex]}
              accessibilityLabel="Clave del directo"
              returnKeyType="go"
              onSubmitEditing={() => void joinByCode(code)}
            />
            <PressableFeedback
              onPress={() => void joinByCode(code)}
              isDisabled={busy || !code}
              style={[styles.go, (busy || !code) && styles.disabled]}
              accessibilityRole="button"
              accessibilityLabel={leadPin ? 'Entrar a dirigir' : 'Unirme'}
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
          {/* El error, junto a la clave (antes, debajo de «Escanear el QR»). */}
          {error ? (
            <Text style={styles.error} accessibilityLiveRegion="polite">
              {error}
            </Text>
          ) : null}

          {isQrScanSupported() ? (
            <PressableFeedback
              onPress={() => {
                h.tap();
                toScan.current = true;
                onClose();
              }}
              style={styles.row}
              accessibilityRole="button"
              accessibilityLabel="Escanear el QR del directo"
            >
              <PressableFeedback.Highlight />
              <MaterialIcons name="qr-code-scanner" size={24} color={t.text} />
              <Text style={[styles.rowTitle, styles.flex]}>Escanear el QR</Text>
            </PressableFeedback>
          ) : null}

          <Text style={styles.label}>¿Qué tocas?</Text>
          <InstrumentPicker />
          <Text style={styles.help}>
            Para que te lleguen los avisos y apuntes de tu instrumento.
          </Text>

          <PressableFeedback
            onPress={() => {
              h.select();
              setLeadOpen((o) => !o);
            }}
            style={[styles.row, styles.fold]}
            accessibilityRole="button"
            accessibilityState={{ expanded: leadOpen }}
            accessibilityLabel="¿Vas a dirigir con alguien?"
          >
            <PressableFeedback.Highlight />
            <Text style={[styles.foldText, styles.flex]}>
              ¿Vas a dirigir con alguien?
            </Text>
            <MaterialIcons
              name={leadOpen ? 'expand-less' : 'expand-more'}
              size={24}
              color={t.textMuted}
            />
          </PressableFeedback>
          {leadOpen ? (
            <>
              <Text style={styles.label}>Código para dirigir</Text>
              <TextInput
                value={pin}
                onChangeText={(v) => {
                  setError(null);
                  setPin(v.replace(/\D/g, '').slice(0, 4));
                }}
                placeholder="4 cifras"
                placeholderTextColor={t.textMuted}
                keyboardType="number-pad"
                style={styles.input}
                accessibilityLabel="Código para dirigir, 4 cifras"
              />
              <Text style={styles.help}>{LEAD_CODE_HELP}</Text>
            </>
          ) : null}
        </SheetScrollView>
      </BottomSheet>
      <QrScannerModal
        visible={scanning}
        expected="choir"
        onClose={() => setScanning(false)}
        onCode={joinScanned}
        onChoir={joinScanned}
      />
    </>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    flex: { flex: 1 },
    label: {
      ...typography.sectionLabel,
      color: t.textSecondary,
      marginTop: spacing.lg,
      marginBottom: spacing.sm,
    },
    body: { ...typography.body, color: t.text },
    help: { ...typography.caption, color: t.textMuted },
    error: { ...typography.subhead, color: t.danger, marginTop: spacing.sm },
    wait: {
      backgroundColor: t.cardRaised,
      borderRadius: radii.lg,
      padding: spacing.md,
      marginTop: spacing.sm,
      gap: spacing.sm,
    },
    waitRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
    textButton: {
      alignSelf: 'flex-start',
      minHeight: TouchTarget.min,
      justifyContent: 'center',
      paddingHorizontal: spacing.sm,
      borderRadius: radii.pillFull,
      overflow: 'hidden',
    },
    textButtonText: { ...typography.button, color: t.accentText },
    searching: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      minHeight: TouchTarget.min,
    },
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
    // El punto del directo, centrado en el hueco de un icono de 24.
    rowIcon: { width: 24, alignItems: 'center' },
    rowTitle: { ...typography.title, color: t.text },
    fold: { marginTop: spacing.lg },
    foldText: { ...typography.body, color: t.textSecondary, fontWeight: '600' },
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
  });
