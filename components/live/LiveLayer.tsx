/**
 * La capa del DIRECTO sobre el Atril (`04-directo.md` §6-§7, `03` §4.3). No es
 * otra pantalla: flota justo encima de la barra de abajo y avisa de su alto
 * (`onHeight`), que la pantalla suma al margen de abajo de la hoja; así una
 * cinta **empuja** la letra hacia arriba en vez de taparla (design.md §8).
 *
 *  - Quien SIGUE: la cinta del aviso (grande, se lee a un metro), la cuenta
 *    atrás, «Ahora: Puente», y una fila con por dónde le llega, «Ir por
 *    libre / Volver», «Tono del maestro» y las reacciones.
 *  - Quien DIRIGE: cuántos le siguen y ‹ › a 56 pt. Los avisos de un toque
 *    están en la consola; aquí abajo solo si enciende «Cinta de avisos en la
 *    letra» en la consola (apagada de serie: la letra manda, 09/12/2026).
 *
 * La información («● 12 te siguen · wifi», «Sigues a Ana · wifi») va en
 * una píldora a la izquierda que **empieza plegada**: una pestañita «›» pegada al borde
 * izquierdo (`useLiveRowFold`); tocarla la abre un minuto. Los botones de la derecha
 * (‹ ›, reacciones, ir por libre) se quedan siempre.
 *
 * El destello (`kind: 'destello'`) late además el borde de la pantalla
 * (`LiveFlash`, montado por la pantalla): nunca tapa la letra.
 */
import React, { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, {
  FadeIn,
  FadeOut,
  LinearTransition,
  useReducedMotion,
} from 'react-native-reanimated';
import { PressableFeedback } from 'heroui-native';
import { MaterialIcons } from '@/components/ui/icons';
import { useTheme } from '@/hooks/useTheme';
import { useNow } from '@/hooks/useNow';
import { useLiveBrightness } from '@/hooks/useLiveBrightness';
import { useLiveRowFold } from '@/hooks/useLiveRowFold';
import { FREE_LABEL_USES, useLive } from '@/contexts/LiveContext';
import { useChoirSession } from '@/contexts/ChoirSessionContext';
import { useCantoralConfig } from '@/hooks/useCantoralConfig';
import {
  agregarReacciones,
  avisosVivos,
  INSTRUMENTO_LABEL,
  presenceSummary,
  type Aviso,
  type LiveTransport,
} from '@/services/live/protocol';
import ChordsAsk, { useChordsAsk } from '@/components/live/ChordsAsk';
import LiveAvisosSheet from '@/components/live/LiveAvisosSheet';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import { durations, motionEasings } from '@/constants/animations';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { h } from '@/utils/haptics';
import { viaBreakdown } from '@/utils/liveConsole';
import { followersLine } from '@/utils/liveMando';

/** Cuánto se queda «Ahora: …» en pantalla. */
const CUE_MS = 8_000;

/** «por la wifi del coro», «por internet»… (la píldora de quien sigue). */
export function viaLabel(via: LiveTransport[]): string {
  if (via.includes('local') && via.includes('cloud'))
    return 'wifi del coro e internet';
  if (via.includes('local')) return 'wifi del coro';
  if (via.includes('cloud')) return 'internet';
  return 'sin conexión · sigues con lo último';
}

/** Lo mismo para quien dirige: sin conexión, lo que cambia no le llega a nadie. */
export function masterViaLabel(via: LiveTransport[]): string {
  return via.length ? viaLabel(via) : 'sin conexión · tus cambios no llegan';
}

/** «1:45» de unos milisegundos (nunca negativo). */
export function countdownLabel(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export default function LiveLayer({
  onPrev,
  onNext,
  hasPrev = false,
  hasNext = false,
  bottomOffset = 0,
  compact = false,
  reader = false,
  consoleOpen = false,
  paged = false,
  onHeight,
}: {
  onPrev?: () => void;
  onNext?: () => void;
  hasPrev?: boolean;
  hasNext?: boolean;
  /** Hueco de la barra inferior (la capa va justo encima). */
  bottomOffset?: number;
  /** Pantalla completa: solo cintas y reacciones, sin fila de controles. */
  compact?: boolean;
  /** «Solo la letra»: el aviso va en el hueco de la píldora. */
  reader?: boolean;
  /** La consola está a la vista y ya dice si no hay conexión. */
  consoleOpen?: boolean;
  /** La hoja va en páginas: quien sigue ve «Pasar página solo». */
  paged?: boolean;
  /**
   * Alto que ocupa la capa (flota sobre la letra, transparente): la
   * pantalla lo suma al margen de abajo de la hoja, que así acaba encima
   * (en páginas) o pasa por debajo al desplazar (con scroll).
   */
  onHeight?: (h: number) => void;
}) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const live = useLive();
  const choir = useChoirSession();
  const config = useCantoralConfig();
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [showSheet, setShowSheet] = useState(false);
  const [tray, setTray] = useState(false);
  // Alto de la capa de abajo: «Ahora: …» flota justo encima, sin contar.
  const [wrapH, setWrapH] = useState(0);
  const reduced = useReducedMotion();
  // La píldora de información: abierta al empezar, plegada al minuto.
  const fold = useLiveRowFold(live.role !== 'off');
  const askChords = useChordsAsk();
  // Al entrar en un directo hay un momento sin camino: no es «sin conexión».
  const noVia = live.role !== 'off' && live.via.length === 0;
  const [off, setOff] = useState(false);
  if (!noVia && off) setOff(false);
  useEffect(() => {
    if (!noVia) return;
    const id = setTimeout(() => setOff(true), 2_000);
    return () => clearTimeout(id);
  }, [noVia]);

  const { role, view, prefs } = live;
  const state = view.state;
  const countdown = state?.countdown ?? null;
  // «Ahora: …» solo cuando quien dirige lo marca en la consola: un doble
  // toque, el pedal o pasar página solo hacen parpadear la sección en la hoja
  // (usuario, 11/12/2026). Sin `sectionMark` (versiones viejas), la consola.
  const cue =
    (state?.sectionMark ?? 'console') === 'console'
      ? (state?.sectionCue ?? null)
      : null;
  const ticking =
    role !== 'off' &&
    (view.avisos.length > 0 || !!countdown || !!cue || role === 'master');
  const now = useNow(ticking);
  useLiveBrightness(!compact && role !== 'off' && prefs.brightUp);

  const avisos = useMemo(
    () =>
      role === 'off'
        ? []
        : avisosVivos(view.avisos, now, prefs.inst).filter(
            (a) => !dismissed.includes(a.id),
          ),
    [role, view.avisos, now, prefs.inst, dismissed],
  );
  const aviso: Aviso | undefined = avisos[avisos.length - 1];

  if (role === 'off') return null;

  const isMaster = role === 'master';
  const reactions =
    prefs.reactionsMuted || state?.reactionsOff
      ? []
      : agregarReacciones(view.reacciones, now);
  const cueLive = cue && now - cue.at < CUE_MS ? cue : null;
  const countdownLeft = countdown ? countdown.endsAt - now : 0;
  const presence = isMaster ? presenceSummary(live.presence, now) : null;
  const masterName = state?.by.name || choir.session?.master?.name;

  // Las reacciones que llegan: AISLADAS de todo lo demás, en una columna
  // pegada al margen derecho, encima de la letra y sin ocupar sitio. Antes
  // iban en una fila más que empujaba la letra: cada reacción movía la hoja
  // entera (usuario, 10/12/2026).
  const incoming = reactions.length ? (
    <View
      pointerEvents="none"
      style={[
        styles.reactions,
        { bottom: bottomOffset + TouchTarget.live + spacing.lg },
      ]}
      accessibilityLabel="Reacciones"
    >
      {reactions.map((r) => (
        <View key={r.e} style={styles.reactionBubble}>
          <Text style={styles.reaction}>{r.e}</Text>
          {r.n > 1 ? <Text style={styles.reactionN}>×{r.n}</Text> : null}
        </View>
      ))}
    </View>
  ) : null;
  const spacer = <View style={styles.spacer} />;

  // Sin la fila de abajo («Solo la letra», la consola del iPad) también se
  // ve que no hay conexión o que se va por libre: una pestaña en el borde
  // izquierdo, sin mover la letra.
  const edgeTab =
    compact && !consoleOpen && (off || live.free) ? (
      <View
        pointerEvents="box-none"
        style={[
          styles.edgeTab,
          {
            bottom: reader
              ? bottomOffset - TouchTarget.live - spacing.sm
              : bottomOffset,
          },
        ]}
      >
        {off ? (
          <View
            style={styles.edgeTabBox}
            accessible
            accessibilityLiveRegion="polite"
            accessibilityLabel={
              isMaster
                ? 'Sin conexión: tus cambios no llegan'
                : 'Sin conexión: sigues donde ibas'
            }
          >
            <MaterialIcons name="wifi-off" size={20} color={t.danger} />
            <Text style={styles.edgeTabText}>Sin red</Text>
          </View>
        ) : (
          <PressableFeedback
            onPress={() => {
              h.tap();
              live.setFree(false);
            }}
            style={styles.edgeTabBox}
            accessibilityRole="button"
            accessibilityLabel="Vas por libre. Volver al directo"
          >
            <PressableFeedback.Highlight />
            <MaterialIcons name="sensors" size={20} color={t.accentText} />
            <Text style={styles.edgeTabText}>Libre</Text>
          </PressableFeedback>
        )}
      </View>
    ) : null;

  // «Ahora: Estrofa 2»: también AISLADA, flotando encima de la capa de
  // abajo, algo transparente, y se va suave. No cuenta en su alto
  // (`onHeight`): antes cada sección marcada movía la canción entera
  // (usuario, 10/12/2026).
  const cueBand = cueLive ? (
    <Animated.View
      key={cueLive.at}
      entering={
        reduced
          ? undefined
          : FadeIn.duration(durations.quick).easing(motionEasings.out)
      }
      exiting={
        reduced
          ? undefined
          : FadeOut.duration(durations.slow).easing(motionEasings.out)
      }
      pointerEvents="none"
      style={[styles.cueFloat, { bottom: bottomOffset + wrapH }]}
      accessibilityLiveRegion="polite"
    >
      <View style={[styles.cinta, styles.cintaGhost]}>
        <Text style={styles.cintaText} numberOfLines={1}>
          Ahora: {cueLive.label}
        </Text>
      </View>
    </Animated.View>
  ) : null;

  return (
    <>
      {incoming}
      {cueBand}
      {edgeTab}
      <View
        pointerEvents="box-none"
        style={[styles.wrap, { bottom: bottomOffset }]}
        onLayout={(e) => {
          const height = Math.round(e.nativeEvent.layout.height);
          setWrapH(height);
          onHeight?.(height);
        }}
      >
        {countdown && countdownLeft > -5_000 ? (
          <View style={[styles.cinta, styles.cintaCuenta]}>
            <MaterialIcons name="timer" size={28} color={t.onAccent} />
            <Text style={styles.cintaTextOnAccent} numberOfLines={2}>
              {countdown.label} ·{' '}
              {/* Cifras de ancho fijo: no bailan a cada segundo. */}
              <Text style={styles.tabular}>
                {countdownLabel(countdownLeft)}
              </Text>
            </Text>
          </View>
        ) : null}

        {aviso ? (
          // Un aviso nuevo entra con un fundido corto (ocasional: se mira);
          // empuja la letra igual, pero no aparece de golpe.
          <Animated.View
            key={aviso.id}
            entering={
              reduced
                ? undefined
                : FadeIn.duration(durations.base).easing(motionEasings.out)
            }
          >
            <PressableFeedback
              onPress={() => setDismissed((d) => [...d.slice(-20), aviso.id])}
              style={[
                styles.cinta,
                aviso.kind === 'destello' && styles.cintaFlash,
              ]}
              accessibilityRole="button"
              accessibilityLabel={`Aviso${
                aviso.to && aviso.to !== 'todos'
                  ? ` para ${INSTRUMENTO_LABEL[aviso.to] ?? aviso.to}`
                  : ''
              }: ${aviso.text}. Toca para quitarlo`}
              accessibilityLiveRegion="assertive"
            >
              <PressableFeedback.Highlight />
              <View style={styles.cintaBody}>
                {aviso.to && aviso.to !== 'todos' ? (
                  // A un metro: el destinatario también se lee (antes, 10 pt).
                  <Text style={styles.cintaTo} numberOfLines={1}>
                    {/* Su nombre («Percusión»), no la clave («percusion»). */}
                    {INSTRUMENTO_LABEL[aviso.to] ?? aviso.to}
                  </Text>
                ) : null}
                <Text style={styles.cintaAviso} numberOfLines={3}>
                  {aviso.text}
                </Text>
              </View>
            </PressableFeedback>
          </Animated.View>
        ) : null}

        {askChords && !compact ? <ChordsAsk /> : null}

        {compact ? null : isMaster ? (
          <>
            <View style={styles.row} pointerEvents="box-none">
              <StatusPill
                // Sin conexión se abre sola y se queda: es lo que importa.
                open={fold.open || off}
                onToggle={fold.toggle}
                short=""
                shortIcon="chevron-right"
                // Plegada, solo la pestañita «›» en rojo: «estás dirigiendo».
                title={
                  off ? 'Sin conexión' : followersLine(presence?.total ?? 0)
                }
                off={off}
                meta={
                  off
                    ? 'Tus cambios no llegan'
                    : `${live.masterCount > 1 ? `${live.masterCount} dirigen · ` : ''}${
                        // Por dónde te siguen («34 wifi · 4 nube»); sin nadie aún,
                        // por dónde vas tú.
                        presence?.total && live.via.length
                          ? viaBreakdown(presence.byVia, { short: true })
                          : masterViaLabel(live.via)
                      }`
                }
              />
              {fold.open || off ? null : spacer}
              <LiveButton
                icon="chevron-left"
                label="Canción anterior"
                onPress={onPrev}
                disabled={!hasPrev}
              />
              <LiveButton
                icon="chevron-right"
                label="Canción siguiente"
                onPress={onNext}
                disabled={!hasNext}
              />
            </View>
            {prefs.avisosRibbon ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.presets}
                keyboardShouldPersistTaps="handled"
              >
                <PressableFeedback
                  onPress={() => {
                    h.tap();
                    setShowSheet(true);
                  }}
                  style={[styles.preset, styles.presetPrimary]}
                  accessibilityRole="button"
                  accessibilityLabel="Más avisos y opciones del directo"
                >
                  <PressableFeedback.Highlight />
                  <MaterialIcons name="campaign" size={24} color={t.onAccent} />
                  <Text style={styles.presetPrimaryText}>Avisos</Text>
                </PressableFeedback>
                {config.livePresets.map((p) => (
                  <PressableFeedback
                    key={p.id}
                    onPress={() => {
                      h.tap();
                      live.sendAviso({
                        kind: p.kind,
                        text: p.text,
                        preset: p.id,
                      });
                    }}
                    style={styles.preset}
                    accessibilityRole="button"
                    accessibilityLabel={`Mandar a todos: ${p.text}`}
                  >
                    <PressableFeedback.Highlight />
                    <Text style={styles.presetText} numberOfLines={1}>
                      {p.text}
                    </Text>
                  </PressableFeedback>
                ))}
              </ScrollView>
            ) : null}
            <LiveAvisosSheet
              visible={showSheet}
              onClose={() => setShowSheet(false)}
            />
          </>
        ) : (
          <>
            <View style={styles.row} pointerEvents="box-none">
              {tray && !state?.reactionsOff && !off ? (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={styles.trayInline}
                  contentContainerStyle={styles.tray}
                  keyboardShouldPersistTaps="handled"
                >
                  {config.reactions.map((e) => (
                    <PressableFeedback
                      key={e}
                      onPress={() => {
                        h.tap();
                        live.react(e);
                      }}
                      style={styles.trayItem}
                      accessibilityRole="button"
                      accessibilityLabel={`Reaccionar ${e}`}
                    >
                      <PressableFeedback.Highlight />
                      <Text style={styles.trayEmoji}>{e}</Text>
                    </PressableFeedback>
                  ))}
                </ScrollView>
              ) : (
                <>
                  <StatusPill
                    open={fold.open || off}
                    onToggle={fold.toggle}
                    off={off}
                    short={live.free ? 'Libre' : ''}
                    shortIcon={live.free ? undefined : 'chevron-right'}
                    title={
                      off
                        ? 'Sin conexión'
                        : live.free
                          ? 'Vas por libre'
                          : `Sigues a ${masterName || 'quien dirige'}`
                    }
                    meta={off ? 'Sigues donde ibas' : viaLabel(live.via)}
                  />
                  {fold.open || off ? null : spacer}
                </>
              )}
              {choir.overrideTranspose !== null ? (
                <LiveButton
                  icon="music-note"
                  label="Volver al tono del maestro"
                  onPress={() => choir.setOverrideTranspose(null)}
                />
              ) : null}
              {!state?.reactionsOff && !off ? (
                <LiveButton
                  icon={tray ? 'close' : 'add-reaction'}
                  label={tray ? 'Cerrar reacciones' : 'Reaccionar'}
                  onPress={() => setTray((v) => !v)}
                />
              ) : null}
              {paged && !live.free ? (
                // Pasar página no es cambiar de canción: se puede ir con el
                // maestro y pasar las páginas a mano (usuario, 10/12/2026).
                <LiveButton
                  icon={prefs.autoPage ? 'auto-stories' : 'menu-book'}
                  label={
                    prefs.autoPage
                      ? 'Pasar página solo: encendido'
                      : 'Pasar página solo: apagado'
                  }
                  active={prefs.autoPage}
                  onPress={() => live.setPrefs({ autoPage: !prefs.autoPage })}
                />
              ) : null}
              <LiveButton
                icon={live.free ? 'sensors' : 'directions-walk'}
                label={live.free ? 'Volver al directo' : 'Ir por libre'}
                onPress={() => {
                  if (prefs.freeUses < FREE_LABEL_USES)
                    live.setPrefs({ freeUses: prefs.freeUses + 1 });
                  live.setFree(!live.free);
                }}
                // Las primeras veces con texto; luego ya se sabe: solo icono.
                showLabel={prefs.freeUses < FREE_LABEL_USES}
              />
            </View>
            {live.catalogNewer ? (
              <PressableFeedback
                onPress={() => void live.updateCatalog()}
                style={styles.catalogRow}
                accessibilityRole="button"
                accessibilityLabel="Quien dirige tiene un cantoral más nuevo. Actualizar"
              >
                <PressableFeedback.Highlight />
                <MaterialIcons name="sync" size={20} color={t.accentText} />
                <Text style={styles.catalogText}>
                  Actualizar el cantoral: quien dirige tiene uno más nuevo
                </Text>
              </PressableFeedback>
            ) : null}
          </>
        )}
        {live.localError ? (
          <PressableFeedback
            onPress={() => live.reportLocalError(null)}
            style={styles.catalogRow}
            accessibilityRole="button"
            accessibilityLabel={`${live.localError}. Toca para cerrar`}
          >
            <MaterialIcons name="wifi-off" size={20} color={t.textSecondary} />
            <Text style={[styles.rowMeta, styles.grow]}>{live.localError}</Text>
          </PressableFeedback>
        ) : null}
      </View>
    </>
  );
}

/**
 * La información del directo a la izquierda: abierta, «● 12 te siguen / 34
 * wifi»; plegada, una pestañita «›» pegada al borde. Un toque la abre o la
 * pliega.
 */
function StatusPill({
  open,
  onToggle,
  short,
  shortIcon,
  title,
  meta,
  off,
}: {
  open: boolean;
  onToggle: () => void;
  short: string;
  shortIcon?: React.ComponentProps<typeof MaterialIcons>['name'];
  title: string;
  meta: string;
  off?: boolean;
}) {
  const t = useTheme();
  const reducedMotion = useReducedMotion();
  const tint = t.live;
  return (
    <Animated.View
      layout={
        reducedMotion
          ? undefined
          : LinearTransition.duration(durations.quick).easing(motionEasings.out)
      }
      style={open ? pillStyles.wrapOpen : pillStyles.wrap}
    >
      <PressableFeedback
        onPress={() => {
          h.tap();
          onToggle();
        }}
        isDisabled={off}
        // Plegada es una pestañita pegada al borde: el toque sigue siendo de
        // 56 pt (caja transparente), pero lo que se ve apenas tapa letra.
        style={
          open
            ? [pillStyles.pill, { backgroundColor: t.cardRaised }]
            : pillStyles.tabHit
        }
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${title}. ${meta}`}
        accessibilityHint={
          off ? undefined : open ? 'Toca para plegarlo' : 'Toca para verlo'
        }
        accessibilityLiveRegion={off ? 'polite' : 'none'}
      >
        {open ? (
          <>
            <PressableFeedback.Highlight />
            {off ? (
              <MaterialIcons name="wifi-off" size={20} color={t.danger} />
            ) : (
              <View style={[pillStyles.dot, { backgroundColor: tint }]} />
            )}
            <View style={pillStyles.texts}>
              <Text
                style={[pillStyles.title, { color: t.text }]}
                numberOfLines={1}
              >
                {title}
              </Text>
              <Text
                style={[pillStyles.meta, { color: t.textSecondary }]}
                numberOfLines={1}
              >
                {meta}
              </Text>
            </View>
          </>
        ) : (
          <View style={[pillStyles.tab, { backgroundColor: t.cardRaised }]}>
            {short ? (
              <Text style={[pillStyles.tabShort, { color: tint }]}>
                {short}
              </Text>
            ) : (
              <MaterialIcons
                name={shortIcon ?? 'chevron-right'}
                size={22}
                color={tint}
              />
            )}
          </View>
        )}
      </PressableFeedback>
    </Animated.View>
  );
}

/** Alto visible de la pestaña plegada (el toque, 56 pt). */
const TAB_HEIGHT = 44;

const pillStyles = StyleSheet.create({
  // Plegada, una pestaña pegada al borde izquierdo de la pantalla (se come
  // el margen de la fila); abierta, la píldora de siempre (usuario, 10/12/2026).
  wrap: { flexDirection: 'row', marginLeft: -spacing.sm },
  wrapOpen: { flex: 1 },
  tabHit: {
    minWidth: TouchTarget.live,
    minHeight: TouchTarget.live,
    justifyContent: 'center',
    alignItems: 'flex-start',
  },
  tab: {
    height: TAB_HEIGHT,
    paddingLeft: spacing.xs,
    paddingRight: spacing.xs,
    alignItems: 'center',
    justifyContent: 'center',
    borderTopRightRadius: radii.pillFull,
    borderBottomRightRadius: radii.pillFull,
    overflow: 'hidden',
  },
  tabShort: { ...typography.caption, fontWeight: '700' },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: TouchTarget.live,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pillFull,
    overflow: 'hidden',
    flexShrink: 1,
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: radii.pillFull,
  },
  texts: { flexShrink: 1 },
  title: { ...typography.title },
  meta: { ...typography.caption },
});

/** Botón de directo: 56 pt siempre (guantes y prisa, design.md §6). */
function LiveButton({
  icon,
  label,
  onPress,
  disabled,
  showLabel,
  active,
}: {
  icon: React.ComponentProps<typeof MaterialIcons>['name'];
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  showLabel?: boolean;
  active?: boolean;
}) {
  const t = useTheme();
  return (
    <PressableFeedback
      onPress={() => {
        h.tap();
        onPress?.();
      }}
      isDisabled={disabled || !onPress}
      style={[
        buttonStyles.button,
        { backgroundColor: active ? t.accentSoft : t.cardRaised },
        showLabel && buttonStyles.withLabel,
        (disabled || !onPress) && buttonStyles.disabled,
      ]}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <PressableFeedback.Highlight />
      <MaterialIcons
        name={icon}
        size={28}
        color={active ? t.accentText : t.text}
      />
      {showLabel ? (
        <Text style={[buttonStyles.label, { color: t.text }]} numberOfLines={1}>
          {label}
        </Text>
      ) : null}
    </PressableFeedback>
  );
}

const buttonStyles = StyleSheet.create({
  button: {
    minWidth: TouchTarget.live,
    minHeight: TouchTarget.live,
    borderRadius: radii.pillFull,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    overflow: 'hidden',
  },
  withLabel: {
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    maxWidth: 200,
  },
  label: { ...typography.subhead, fontWeight: '600' },
  disabled: { opacity: 0.35 },
});

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    // Flota sobre la letra, sin fondo: la letra se ve entre los botones y
    // pasa por debajo al desplazar (usuario, 10/12/2026). La hoja suma su
    // alto a su margen de abajo (`onHeight`), así que nunca tapa el final.
    wrap: {
      position: 'absolute',
      left: 0,
      right: 0,
      paddingHorizontal: spacing.sm,
      paddingBottom: spacing.xs,
      gap: spacing.xs,
    },
    spacer: { flex: 1 },
    // Como la pestañita plegada: pegada al borde, toque de 56 pt.
    edgeTab: { position: 'absolute', left: 0, zIndex: 21 },
    edgeTabBox: {
      minWidth: TouchTarget.live,
      height: TouchTarget.live,
      paddingHorizontal: spacing.xs,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: t.cardRaised,
      borderTopRightRadius: radii.lg,
      borderBottomRightRadius: radii.lg,
      overflow: 'hidden',
    },
    edgeTabText: { ...typography.caption, fontWeight: '700', color: t.text },
    cueFloat: {
      position: 'absolute',
      left: 0,
      right: 0,
      paddingHorizontal: spacing.sm,
      paddingBottom: spacing.xs,
    },
    cintaGhost: { opacity: 0.9 },
    cinta: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      minHeight: TouchTarget.live,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      borderRadius: radii.lg,
      backgroundColor: t.cardRaised,
      borderWidth: 2,
      borderColor: t.accent,
      overflow: 'hidden',
    },
    cintaFlash: {
      borderColor: t.live,
    },
    cintaCuenta: {
      backgroundColor: t.accent,
    },
    cintaBody: { flex: 1 },
    cintaAviso: { ...typography.h1, color: t.text },
    cintaText: {
      ...typography.h1,
      color: t.text,
      flex: 1,
    },
    cintaTextOnAccent: {
      ...typography.h1,
      color: t.onAccent,
      flex: 1,
    },
    cintaTo: {
      ...typography.title,
      fontWeight: '700',
      color: t.accentText,
    },
    reactions: {
      position: 'absolute',
      right: 2,
      alignItems: 'center',
      gap: 2,
    },
    reactionBubble: {
      alignItems: 'center',
      paddingVertical: 2,
      paddingHorizontal: 3,
      borderRadius: radii.pillFull,
      backgroundColor: t.cardRaised,
      opacity: 0.92,
    },
    reaction: {
      ...typography.h3,
      lineHeight: 24,
    },
    reactionN: {
      ...typography.caption,
      color: t.textSecondary,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      minHeight: TouchTarget.live,
    },
    rowMeta: {
      ...typography.caption,
      color: t.textSecondary,
    },
    grow: { flex: 1 },
    tabular: { fontVariant: ['tabular-nums'] },
    presets: {
      gap: spacing.sm,
      paddingBottom: spacing.xs,
    },
    preset: {
      minHeight: TouchTarget.live,
      paddingHorizontal: spacing.md,
      borderRadius: radii.pillFull,
      backgroundColor: t.cardRaised,
      alignItems: 'center',
      justifyContent: 'center',
      flexDirection: 'row',
      gap: spacing.xs,
      overflow: 'hidden',
    },
    presetPrimary: {
      backgroundColor: t.accent,
    },
    presetText: {
      ...typography.button,
      color: t.text,
    },
    presetPrimaryText: {
      ...typography.button,
      color: t.onAccent,
      fontWeight: '700',
    },
    catalogRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      minHeight: TouchTarget.live,
      paddingHorizontal: spacing.sm,
      borderRadius: radii.md,
      overflow: 'hidden',
    },
    catalogText: {
      ...typography.subhead,
      color: t.accentText,
      fontWeight: '600',
      flex: 1,
    },
    trayInline: {
      flex: 1,
      borderRadius: radii.pillFull,
      backgroundColor: t.cardRaised,
    },
    tray: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    trayItem: {
      minWidth: TouchTarget.live,
      minHeight: TouchTarget.live,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radii.pillFull,
      overflow: 'hidden',
    },
    trayEmoji: {
      ...typography.h1,
    },
  });
