/**
 * Bloque «Directo» de Ajustes (`04-directo.md` §6-§7, §5.6): qué tocas (de
 * ahí, cómo ves los acordes y qué avisos te llegan), esconder
 * las reacciones y aplicar sin preguntar el cantoral más nuevo de quien
 * dirige.
 */
import React from 'react';
import { Platform, StyleSheet, Switch, Text, View } from 'react-native';
import { PressableFeedback } from 'heroui-native';
import { useTheme } from '@/hooks/useTheme';
import { useLive } from '@/contexts/LiveContext';
import { useSettings } from '@/contexts/SettingsContext';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { h } from '@/utils/haptics';
import { usesCapo } from '@/utils/songVoicing';
import {
  MIS_INSTRUMENTOS,
  PRESETS,
  TUNINGS,
  applyPreset,
  canChooseCapo,
  currentInstrument,
  type MiInstrumento,
} from '@/utils/instrumentPresets';
import {
  INSTRUMENTOS,
  INSTRUMENTO_LABEL,
  type Instrumento,
} from '@/services/live/protocol';

/**
 * «¿Qué tocas?» de este aparato (`utils/instrumentPresets.ts`): elegir uno
 * deja la hoja lista (acordes, cejilla o tono real, transporte).
 */
export function useMyInstrument() {
  const { prefs, setPrefs } = useLive();
  const { setSettings } = useSettings();
  const id = currentInstrument(prefs);
  const preset = id ? PRESETS[id] : null;
  return {
    id,
    preset,
    capo: usesCapo(prefs),
    canChooseCapo: canChooseCapo(prefs),
    shift: prefs.shift ?? 0,
    choose: (next: MiInstrumento) => {
      const patch = applyPreset(next);
      setPrefs(patch.prefs);
      setSettings({ chordsVisible: patch.chordsVisible });
    },
    setCapo: (on: boolean) => setPrefs({ capoMode: on ? 'capo' : 'real' }),
    setShift: (shift: number) => setPrefs({ shift }),
  };
}

/** «¿Qué tocas?»: un instrumento (Ajustes, Unirme, onboarding y la canción). */
export function InstrumentPicker({ onPick }: { onPick?: () => void } = {}) {
  const t = useTheme();
  const styles = createStyles(t);
  const mine = useMyInstrument();
  return (
    <View
      style={styles.chips}
      accessibilityRole="radiogroup"
      accessibilityLabel="¿Qué tocas?"
    >
      {MIS_INSTRUMENTOS.map((i) => {
        const on = mine.id === i;
        const pr = PRESETS[i];
        return (
          <PressableFeedback
            key={i}
            onPress={() => {
              h.select();
              mine.choose(i);
              onPick?.();
            }}
            style={[styles.chip, on && styles.chipOn]}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            accessibilityLabel={pr.label}
          >
            <PressableFeedback.Highlight />
            <Text style={[styles.chipText, on && styles.chipTextOn]}>
              {pr.mark ? `${pr.mark} ${pr.label}` : pr.label}
            </Text>
          </PressableFeedback>
        );
      })}
    </View>
  );
}

/** Una fila de opciones de las que vale una (chips como «¿Qué tocas?»). */
function Choice<T extends string | number>({
  options,
  value,
  onChange,
  label,
}: {
  options: readonly { v: T; text: string }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  const t = useTheme();
  const styles = createStyles(t);
  return (
    <View
      style={styles.chips}
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
    >
      {options.map((o) => {
        const on = o.v === value;
        return (
          <PressableFeedback
            key={String(o.v)}
            onPress={() => {
              h.select();
              onChange(o.v);
            }}
            style={[styles.chip, on && styles.chipOn]}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            accessibilityLabel={`${label}: ${o.text}`}
          >
            <PressableFeedback.Highlight />
            <Text style={[styles.chipText, on && styles.chipTextOn]}>
              {o.text}
            </Text>
          </PressableFeedback>
        );
      })}
    </View>
  );
}

const CAPO_OPTIONS: readonly { v: 'capo' | 'real'; text: string }[] = [
  { v: 'capo', text: 'Con cejilla' },
  { v: 'real', text: 'Tono real' },
];

/** Cejilla o tono real (guitarra, teclado, bajo). */
export function CapoChoice() {
  const mine = useMyInstrument();
  if (!mine.canChooseCapo || mine.preset?.chords === false) return null;
  return (
    <Choice
      label="Cejilla"
      options={CAPO_OPTIONS}
      value={mine.capo ? 'capo' : 'real'}
      onChange={(v) => mine.setCapo(v === 'capo')}
    />
  );
}

const SCORE_OPTIONS: readonly { v: 'suena' | 'acordes'; text: string }[] = [
  { v: 'suena', text: 'En lo que suena' },
  { v: 'acordes', text: 'Como los acordes' },
];

/**
 * Partituras con cejilla: en lo que suena (Do con cejilla 2 → Re, de serie)
 * o como los acordes que ves (un teclado que transporta solo). Sin cejilla
 * (tono real) ya van en lo que suena: no se pregunta.
 */
export function ScoreChoice() {
  const t = useTheme();
  const styles = createStyles(t);
  const { prefs, setPrefs } = useLive();
  const mine = useMyInstrument();
  if (!mine.capo) return null;
  return (
    <>
      <Text style={[styles.rowTitle, styles.gapTop]}>Partituras</Text>
      <Choice
        label="Partituras"
        options={SCORE_OPTIONS}
        value={prefs.abcFollowCapo === false ? 'acordes' : 'suena'}
        onChange={(v) => setPrefs({ abcFollowCapo: v === 'suena' })}
      />
    </>
  );
}

/**
 * «Partituras abiertas»: de qué instrumentos salen desplegadas las
 * partituras, además de las de lo que tocas (que siempre). El mismo iPad
 * para violín y trompeta, o el violín que quiere ver también la trompeta
 * (usuario, 10/12/2026). Lo que se despliega o pliega a mano en una
 * canción se guarda aparte y manda sobre esto.
 */
export function ScoresOpenChoice() {
  const t = useTheme();
  const styles = createStyles(t);
  const { prefs, setPrefs } = useLive();
  const extra = prefs.scoreInst ?? [];
  const toggle = (i: Instrumento) => {
    h.select();
    setPrefs({
      scoreInst: extra.includes(i)
        ? extra.filter((x) => x !== i)
        : [...extra, i],
    });
  };
  return (
    <>
      <Text style={[styles.rowTitle, styles.gapTop]}>Partituras abiertas</Text>
      <View style={styles.chips} accessibilityLabel="Partituras abiertas">
        {INSTRUMENTOS.map((i) => {
          const own = prefs.inst.includes(i);
          const on = own || extra.includes(i);
          return (
            <PressableFeedback
              key={i}
              onPress={() => toggle(i)}
              isDisabled={own}
              style={[styles.chip, on && styles.chipOn]}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on, disabled: own }}
              accessibilityLabel={`Partituras de ${INSTRUMENTO_LABEL[i]}`}
              accessibilityHint={own ? 'Es lo que tocas' : undefined}
            >
              <PressableFeedback.Highlight />
              <Text style={[styles.chipText, on && styles.chipTextOn]}>
                {INSTRUMENTO_LABEL[i]}
              </Text>
            </PressableFeedback>
          );
        })}
      </View>
      <Text style={styles.help}>
        Las de lo que tocas, siempre. Viento: trompeta, flauta, saxo, clarinete.
        Cuerda: violín.
      </Text>
    </>
  );
}

/** En qué está afinado (los vientos). */
export function TuningChoice() {
  const t = useTheme();
  const styles = createStyles(t);
  const mine = useMyInstrument();
  if (!mine.preset?.tuningChoice) return null;
  return (
    <>
      <Text style={[styles.rowTitle, styles.gapTop]}>Afinado en</Text>
      <Choice
        label="Afinado en"
        options={TUNINGS}
        value={mine.shift}
        onChange={mine.setShift}
      />
    </>
  );
}

/**
 * Cómo ve el tono ESTE aparato (`utils/songVoicing.ts`): manda «para
 * todos», y cada uno lo ve en lo suyo sin tocar nada canción a canción.
 */
export function VoicingPrefs() {
  return (
    <>
      <InstrumentPicker />
      <CapoChoice />
      <TuningChoice />
      <ScoreChoice />
      <ScoresOpenChoice />
    </>
  );
}

export default function LivePrefsSettings() {
  const t = useTheme();
  const styles = createStyles(t);
  const { prefs, setPrefs } = useLive();

  return (
    <>
      <View style={styles.block}>
        <Text style={styles.label}>¿Qué tocas?</Text>
        <VoicingPrefs />
        <Text style={styles.help}>
          También en cada canción, en Tono y cejilla.
        </Text>
      </View>
      <View style={styles.block}>
        <Text style={styles.label}>Directo</Text>

        <Row
          title="Esconder las reacciones"
          value={prefs.reactionsMuted}
          onChange={(reactionsMuted) => setPrefs({ reactionsMuted })}
          styles={styles}
          t={t}
        />
        <Row
          title="Actualizar el cantoral sin preguntar"
          help="Si quien dirige tiene uno más nuevo, se aplica solo."
          value={prefs.autoCatalog}
          onChange={(autoCatalog) => setPrefs({ autoCatalog })}
          styles={styles}
          t={t}
        />
        {Platform.OS !== 'web' ? (
          <Row
            title="Subir el brillo en directo"
            help="Al máximo con la canción delante; al salir vuelve el de antes."
            value={prefs.brightUp}
            onChange={(brightUp) => setPrefs({ brightUp })}
            styles={styles}
            t={t}
          />
        ) : null}
      </View>
    </>
  );
}

function Row({
  title,
  help,
  value,
  onChange,
  styles,
  t,
}: {
  title: string;
  help?: string;
  value: boolean;
  onChange: (v: boolean) => void;
  styles: ReturnType<typeof createStyles>;
  t: ReturnType<typeof useTheme>;
}) {
  return (
    <View style={styles.row}>
      <View style={styles.flex}>
        <Text style={styles.rowTitle}>{title}</Text>
        {help ? <Text style={styles.help}>{help}</Text> : null}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ false: t.separator, true: t.accent }}
        thumbColor={t.card}
        accessibilityLabel={title}
      />
    </View>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    block: { marginBottom: spacing.lg },
    flex: { flex: 1 },
    gapTop: { marginTop: spacing.md },
    label: {
      ...typography.sectionLabel,
      color: t.textSecondary,
      marginBottom: spacing.sm,
    },
    rowTitle: { ...typography.body, color: t.text },
    help: { ...typography.caption, color: t.textMuted, marginTop: 2 },
    chips: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
      marginVertical: spacing.sm,
    },
    chip: {
      minHeight: TouchTarget.min,
      paddingHorizontal: spacing.md,
      borderRadius: radii.pillFull,
      backgroundColor: t.cardRaised,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    chipOn: { backgroundColor: t.accentSoft },
    chipText: { ...typography.subhead, color: t.text, fontWeight: '600' },
    chipTextOn: { color: t.accentText },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      minHeight: TouchTarget.min,
      marginTop: spacing.md,
    },
  });
