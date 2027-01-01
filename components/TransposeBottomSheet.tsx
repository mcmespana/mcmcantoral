import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import { PressableFeedback } from 'heroui-native';
import { MaterialIcons } from '@/components/ui/icons';
import { h } from '@/utils/haptics';
import BottomSheet from './BottomSheet';
import SheetScroll from '@/components/ui/SheetScroll';
import {
  HoldStepButton,
  SheetCard,
  sheetPalette,
  useValueFeedback,
  valueBoxStyle,
} from '@/components/song-sheet/sheetKit';
import { radii } from '@/constants/uiStyles';
import { TouchTarget } from '@/constants/theme';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { useColorScheme } from '@/hooks/useColorScheme';
import type { Notation } from '@/utils/chordNotation';
import { keyName } from '@/utils/songVoicing';
import VoicingScope, {
  type VoicingScopeProps,
} from '@/components/song-sheet/VoicingScope';
import MyVoicingCard from '@/components/song-sheet/MyVoicingCard';
import { useLive } from '@/contexts/LiveContext';
import { capoLock } from '@/utils/instrumentPresets';

interface Props {
  visible: boolean;
  onClose: () => void;
  currentTranspose: number;
  onSetTranspose: (value: number) => void;
  /**
   * Tonalidad original de la canción (`{key:}` del cantoral). Con ella la hoja
   * habla en tonos —«Re → Mi»— y no solo en semitonos, que es como piensa
   * quien toca. Sin ella, cae a «+2 semitonos» como antes.
   */
  songKey?: string;
  notation?: Notation;
  /** Cejilla original de la canción (del cantoral). */
  originalCapo?: number;
  /** Override de cejilla para esta sesión/playlist. null = sin override. */
  currentCapoOverride?: number | null;
  onSetCapoOverride?: (capo: number | null) => void;
  /**
   * «¿Para quién?» (MCM Cantoral, `utils/songVoicing.ts`): lo de todos o lo
   * de un instrumento. Quien llama decide qué valen los de arriba según a
   * quién se esté cambiando.
   */
  scope?: VoicingScopeProps;
  /**
   * «Tú» (MCM Cantoral): tu instrumento y cómo ves la canción, al final de
   * la hoja. `youSee`: lo que ves («DO»); `hasCapo`: la canción la lleva.
   */
  mine?: { youSee?: string; hasCapo: boolean };
  /**
   * «Dejar este tono en el cantoral» (MCM Cantoral, solo admin:
   * `hooks/useSaveKeyToCantoral.ts`). Sale con el tono cambiado y «para
   * todos».
   */
  cantoral?: { busy: boolean; save: () => void };
}

/** El último traste que se ofrece (el mismo tope que el editor de canciones). */
const MAX_CAPO = 11;

const semitonesLabel = (n: number) =>
  `${n > 0 ? '+' : ''}${n} ${Math.abs(n) === 1 ? 'semitono' : 'semitonos'}`;

export default function TransposeBottomSheet({
  visible,
  onClose,
  songKey,
  notation = 'ES',
  originalCapo,
  scope,
  mine,
  cantoral,
  ...rest
}: Props) {
  // Un instrumento elegido en «¿Para quién?»: la hoja es la suya.
  const own = scope?.sheet;
  const currentTranspose = own ? own.transpose : rest.currentTranspose;
  const onSetTranspose = own ? own.setTranspose : rest.onSetTranspose;
  const currentCapoOverride = own ? own.capoOverride : rest.currentCapoOverride;
  const onSetCapoOverride = own ? own.setCapo : rest.onSetCapoOverride;
  const isDark = useColorScheme() === 'dark';
  const p = sheetPalette(isDark);
  // Cejilla solo para quien la puede llevar (guitarra, teclado, bajo): a la
  // trompeta o al violín se les cambia el tono; la tarjeta sale tachada y
  // dice por qué (usuario, 16/12/2026). La de «Todos» es la de las guitarras.
  const { prefs } = useLive();
  const lock = capoLock(scope ? scope.value : null, prefs);
  const forAllNote =
    scope?.value === 'todos' && capoLock(null, prefs)
      ? 'Es la de las guitarras. Tú no la usas: ves el tono real.'
      : null;

  const showCapoSection = onSetCapoOverride !== undefined;
  const isCapoOverridden =
    currentCapoOverride !== null && currentCapoOverride !== undefined;
  const baseCapo = originalCapo ?? 0;
  const effectiveCapo = isCapoOverridden
    ? (currentCapoOverride as number)
    : baseCapo;
  const isTransposed = currentTranspose !== 0;

  /**
   * Nombre del tono a `n` semitonos del original, en la notación elegida y
   * como lo dice el resto del Atril («DO#», «MI♭», `utils/songVoicing.ts`):
   * antes salía «REB» (Re bemol con una B mayúscula, que se leía como otra
   * nota) y «RE#» donde la línea de «Tú» decía «MI♭».
   */
  const keyAt = (n: number) => (songKey ? keyName(songKey, n, notation) : '');

  // El prop puede llegar con un frame de retraso al repetir rápido; el ref
  // acumula los pasos para que cada pulsación cuente siempre.
  const transposeRef = useRef(currentTranspose);
  useEffect(() => {
    transposeRef.current = currentTranspose;
  }, [currentTranspose]);

  const stepTone = (delta: number) => {
    transposeRef.current += delta;
    h.select();
    onSetTranspose(transposeRef.current);
  };

  const tone = useValueFeedback(currentTranspose);
  const capo = useValueFeedback(effectiveCapo);

  const setCapo = (next: number) => {
    if (!onSetCapoOverride || next < 0 || next > MAX_CAPO) return;
    h.select();
    onSetCapoOverride(next === baseCapo ? null : next);
  };
  /** Cejilla en un tope (0 o el último traste): no se mueve, pero se avisa. */
  const capoBlocked = () => {
    h.limit();
    capo.nudge();
  };

  const currentKey = keyAt(currentTranspose);
  const originalKey = keyAt(0);

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Tono y cejilla">
      <SheetScroll contentContainerStyle={styles.container}>
        {scope ? <VoicingScope {...scope} /> : null}
        {/* ━━━━━━━━━━━━━━ TONO ━━━━━━━━━━━━━━ */}
        <SheetCard
          palette={p}
          label="Tono"
          status={isTransposed ? semitonesLabel(currentTranspose) : 'Original'}
          statusActive={isTransposed}
          onReset={() => {
            h.tap();
            onSetTranspose(0);
          }}
          resetLabel="Volver al tono original"
        >
          <View style={styles.row}>
            <HoldStepButton
              palette={p}
              onStep={() => stepTone(-1)}
              accessibilityLabel={
                songKey
                  ? `Bajar un semitono, a ${keyAt(currentTranspose - 1)}`
                  : 'Bajar un semitono'
              }
            >
              <Text style={[styles.stepGlyph, { color: p.text }]}>−</Text>
              {songKey ? (
                <Text
                  style={[styles.stepKey, { color: p.textSecondary }]}
                  numberOfLines={1}
                >
                  {keyAt(currentTranspose - 1)}
                </Text>
              ) : null}
            </HoldStepButton>

            <Animated.View
              style={[
                styles.valueBox,
                valueBoxStyle(p, isTransposed),
                tone.style,
              ]}
              accessibilityLiveRegion="polite"
              accessibilityLabel={
                songKey
                  ? isTransposed
                    ? `Tono ${currentKey}, original ${originalKey}`
                    : `Tono original, ${originalKey}`
                  : isTransposed
                    ? semitonesLabel(currentTranspose)
                    : 'Tono original'
              }
            >
              <Animated.Text
                style={[
                  styles.valueMain,
                  tone.popStyle,
                  { color: isTransposed ? p.active.fg : p.text },
                ]}
                numberOfLines={1}
                adjustsFontSizeToFit
              >
                {songKey
                  ? currentKey
                  : isTransposed
                    ? `${currentTranspose > 0 ? '+' : ''}${currentTranspose}`
                    : 'Original'}
              </Animated.Text>
              {/* Sin cambiar, nada: «Original» ya lo dice la tarjeta. */}
              {isTransposed ? (
                <Text
                  style={[styles.valueCaption, { color: p.active.fg }]}
                  numberOfLines={1}
                >
                  {songKey
                    ? `Original: ${originalKey}`
                    : Math.abs(currentTranspose) === 1
                      ? 'semitono'
                      : 'semitonos'}
                </Text>
              ) : null}
            </Animated.View>

            <HoldStepButton
              palette={p}
              onStep={() => stepTone(1)}
              accessibilityLabel={
                songKey
                  ? `Subir un semitono, a ${keyAt(currentTranspose + 1)}`
                  : 'Subir un semitono'
              }
            >
              <Text style={[styles.stepGlyph, { color: p.text }]}>+</Text>
              {songKey ? (
                <Text
                  style={[styles.stepKey, { color: p.textSecondary }]}
                  numberOfLines={1}
                >
                  {keyAt(currentTranspose + 1)}
                </Text>
              ) : null}
            </HoldStepButton>
          </View>
          <Text style={[styles.hint, { color: p.label }]}>
            Mantén pulsado para ir rápido
          </Text>
          {cantoral && isTransposed && !own ? (
            <PressableFeedback
              onPress={cantoral.save}
              isDisabled={cantoral.busy}
              style={[styles.cantoral, { borderColor: p.cellBorder }]}
              accessibilityRole="button"
              accessibilityLabel={
                songKey
                  ? `Dejar la canción en ${currentKey} en el cantoral, para todos`
                  : 'Dejar este tono en el cantoral, para todos'
              }
            >
              <PressableFeedback.Highlight />
              <MaterialIcons
                name="library-add-check"
                size={20}
                color={p.textSecondary}
              />
              <Text
                style={[styles.cantoralText, { color: p.text }]}
                numberOfLines={1}
              >
                {cantoral.busy
                  ? 'Guardando en el cantoral…'
                  : songKey
                    ? `Dejar en ${currentKey} en el cantoral`
                    : 'Dejar este tono en el cantoral'}
              </Text>
            </PressableFeedback>
          ) : null}
        </SheetCard>

        {/* ━━━━━━━━━━━━━━ CEJILLA ━━━━━━━━━━━━━━ */}
        {showCapoSection && (
          <SheetCard
            palette={p}
            label={lock ? 'Cejilla · no la lleva' : 'Cejilla'}
            // Como la del tono: el valor va en la caja; aquí, si es el de la
            // canción. Antes decía «Sin cejilla» encima de «Sin cejilla».
            status={
              !isCapoOverridden
                ? 'Original'
                : baseCapo > 0
                  ? `Original: ${baseCapo}`
                  : 'Original: sin cejilla'
            }
            statusActive={isCapoOverridden}
            onReset={() => {
              h.tap();
              onSetCapoOverride!(null);
            }}
            resetLabel="Volver a la cejilla original"
          >
            <View style={styles.row}>
              <HoldStepButton
                palette={p}
                onStep={() => setCapo(effectiveCapo - 1)}
                onBlocked={lock ? () => h.limit() : capoBlocked}
                disabled={!!lock || effectiveCapo <= 0}
                accessibilityLabel="Bajar la cejilla un traste"
              >
                <MaterialIcons
                  name="remove"
                  size={26}
                  color={lock || effectiveCapo <= 0 ? p.disabled : p.text}
                />
              </HoldStepButton>

              <Animated.View
                style={[
                  styles.valueBox,
                  valueBoxStyle(p, isCapoOverridden),
                  capo.style,
                  lock ? styles.locked : null,
                ]}
                accessibilityLiveRegion="polite"
                accessibilityLabel={
                  lock
                    ? `Cejilla no disponible. ${lock}`
                    : effectiveCapo === 0
                      ? 'Sin cejilla'
                      : `Cejilla en el traste ${effectiveCapo}${
                          isCapoOverridden ? ', cambiada' : ''
                        }`
                }
              >
                <Animated.Text
                  style={[
                    styles.valueMainSmall,
                    capo.popStyle,
                    { color: isCapoOverridden ? p.active.fg : p.text },
                    lock ? styles.struck : null,
                  ]}
                >
                  {effectiveCapo === 0
                    ? 'Sin cejilla'
                    : `Traste ${effectiveCapo}`}
                </Animated.Text>
                {isCapoOverridden ? (
                  <Text style={[styles.valueCaption, { color: p.active.fg }]}>
                    Cambiada
                  </Text>
                ) : null}
              </Animated.View>

              <HoldStepButton
                palette={p}
                onStep={() => setCapo(effectiveCapo + 1)}
                onBlocked={lock ? () => h.limit() : capoBlocked}
                disabled={!!lock || effectiveCapo >= MAX_CAPO}
                accessibilityLabel="Subir la cejilla un traste"
              >
                <MaterialIcons
                  name="add"
                  size={26}
                  color={
                    lock || effectiveCapo >= MAX_CAPO ? p.disabled : p.text
                  }
                />
              </HoldStepButton>
            </View>
            {lock || forAllNote ? (
              <Text style={[styles.hint, styles.capoNote, { color: p.label }]}>
                {lock ?? forAllNote}
              </Text>
            ) : null}
          </SheetCard>
        )}

        {/* ━━━━━━━━━━━━━━ TÚ ━━━━━━━━━━━━━━ */}
        {mine ? <MyVoicingCard palette={p} {...mine} /> : null}
      </SheetScroll>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingTop: spacing.xs,
    // El safe-area inferior lo reserva ya el `BottomSheet`; esto es el aire
    // visual entre la última fila y ese borde.
    paddingBottom: spacing.md,
    gap: 12,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stepGlyph: {
    ...typography.h2,
    lineHeight: 26,
  },
  stepKey: {
    ...typography.micro,
    fontWeight: '600',
    marginTop: 1,
  },
  valueBox: {
    flex: 1,
    // Mínimo, no fijo: con la letra del sistema grande el valor y su
    // pie no caben en 64.
    minHeight: 64,
    paddingVertical: spacing.xs,
    borderRadius: radii.md,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  valueMain: {
    ...typography.h2,
    fontWeight: '800',
    letterSpacing: -0.3,
    fontVariant: ['tabular-nums'],
  },
  valueMainSmall: {
    ...typography.title,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  valueCaption: {
    ...typography.overline,
    marginTop: 2,
  },
  hint: {
    ...typography.micro,
    textAlign: 'center',
    marginTop: -4,
  },
  cantoral: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    minHeight: TouchTarget.min,
    borderTopWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  cantoralText: { ...typography.subhead, fontWeight: '600', flexShrink: 1 },
  /** Cejilla que tu instrumento no lleva: tachada, sin poder tocarla. */
  locked: { opacity: 0.5 },
  struck: { textDecorationLine: 'line-through' },
  capoNote: { marginTop: spacing.xs },
});
