/**
 * Crear o editar un apunte (`05` §2-§3): toque largo en una línea de la hoja
 * → esta hoja. Qué es (texto, marca o acorde) y para quién (Solo yo, Todos o
 * un instrumento). En directo, los de Todos y de instrumento de quien dirige
 * llegan solos a quien sigue (`09` §6): no hay botón de «mandar».
 *
 * Las marcas «intro» y «solo» con un instrumento son además el 🎺 / 🎸 que
 * sale al lado del título en la Lista y en «Siguiente» (`utils/songLeads.ts`):
 * ahí «Para» pasa a ser «¿Quién toca?».
 */
import React, { useMemo, useRef, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { PressableFeedback } from 'heroui-native';
import BottomSheet from '@/components/BottomSheet';
import SegmentedControl from '@/components/ui/SegmentedControl';
import { MaterialIcons } from '@/components/ui/icons';
import { useTheme } from '@/hooks/useTheme';
import { useListVocab } from '@/hooks/useListVocab';
import { useLive } from '@/contexts/LiveContext';
import { useAppSettings } from '@/contexts/AppSettingsContext';
import { useChoirSession } from '@/contexts/ChoirSessionContext';
import {
  MARCAS,
  anchorFor,
  layerLabel,
  type Apunte,
  type ApunteKind,
  type ApunteLayer,
  type ApunteSong,
} from '@/services/apuntes';
import { INSTRUMENTOS, type Instrumento } from '@/services/live/protocol';
import { INSTRUMENTO_MARK } from '@/utils/songLeads';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { h } from '@/utils/haptics';
import SheetScrollView from '@/components/sheet/sheetScroll';

export type ApunteDraft =
  | { mode: 'new'; line: number }
  | { mode: 'edit'; apunte: Apunte };

/**
 * La ayuda de «Para» en directo (`09` §6): quien dirige sabe que llega solo;
 * quien sigue, que lo suyo de «Todos» se queda en su aparato hasta que dirija
 * o comparta. Fuera del directo (o «Solo yo»), `null`: la ayuda de siempre.
 */
export function liveHint(
  role: 'off' | 'master' | 'follower',
  shared: boolean,
  thisList: string,
): string | null {
  if (!shared || role === 'off') return null;
  return role === 'master'
    ? 'Al guardarlo llega solo a quien sigue el directo y se queda en el coro para los próximos (si lo cambias o lo borras, también).'
    : `Lo guardas en tu aparato. Lo verán todos cuando dirijas o compartas ${thisList}.`;
}

/** Qué pasará con una marca «intro» / «solo» / «outro» según para quién sea. */
export function leadHelp(
  text: 'intro' | 'solo' | 'outro',
  layer: ApunteLayer,
): string {
  if (!layer.startsWith('inst:')) {
    return 'Elige el instrumento: así sale su emoji bajo el título en la Lista.';
  }
  const mark = INSTRUMENTO_MARK[layer.slice(5) as Instrumento];
  return text === 'intro'
    ? `Saldrá ${mark} al principio de la línea de tono, en la Lista y en «Siguiente».`
    : `Saldrá ${mark} al final de la línea de tono, en la Lista y en «Siguiente».`;
}

/** La línea del `.cho` sin acordes, para enseñar dónde va. */
export function linePreview(content: string, line: number): string {
  const raw = content.split(/\r?\n/)[line] ?? '';
  return raw.replace(/\[[^\]]*\]/g, '').trim() || raw.trim();
}

export default function ApunteSheet({
  draft,
  onClose,
  song,
  content,
  onSave,
  onDelete,
  onMove,
  onReport,
}: {
  draft: ApunteDraft | null;
  onClose: () => void;
  song: ApunteSong;
  content: string;
  onSave: (a: Apunte) => void;
  onDelete: (id: string) => void;
  /** Llevarlo a otra línea: el siguiente toque largo dice dónde. */
  onMove?: (id: string) => void;
  /** «¿Está mal la canción?»: avisar del fallo con esta línea ya puesta. */
  onReport?: (line: number) => void;
}) {
  const t = useTheme();
  const v = useListVocab();
  const styles = useMemo(() => createStyles(t), [t]);
  const live = useLive();
  const choir = useChoirSession();
  const { settings } = useAppSettings();
  const afterClose = useRef<(() => void) | null>(null);
  const editing = draft?.mode === 'edit' ? draft.apunte : null;
  const line = editing ? editing.line : draft?.mode === 'new' ? draft.line : 0;

  // Estado del formulario, reiniciado al abrir otro apunte (clave = draft).
  const draftKey = editing ? editing.id : `new-${line}`;
  const [form, setForm] = useState<{
    key: string;
    text: string;
    kind: ApunteKind;
    layer: ApunteLayer;
  } | null>(null);
  const f =
    form && form.key === draftKey
      ? form
      : {
          key: draftKey,
          text: editing?.text ?? '',
          kind: editing?.kind ?? ('texto' as ApunteKind),
          layer: editing?.layer ?? ('yo' as ApunteLayer),
        };
  const patch = (p: Partial<typeof f>) => setForm({ ...f, ...p });

  const shared = f.layer !== 'yo';
  // «intro» / «solo»: el instrumento es quien lo toca (y su emoji, el título).
  const leadMark =
    f.kind === 'marca' &&
    (f.text === 'intro' || f.text === 'solo' || f.text === 'outro');
  const layers: ApunteLayer[] = [
    'yo',
    'todos',
    ...INSTRUMENTOS.map((i) => `inst:${i}` as ApunteLayer),
  ];

  const save = () => {
    const text = f.text.trim();
    if (!text) return;
    const now = Date.now();
    const apunte: Apunte = {
      ...(editing ?? {
        id: `${now.toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
        song,
      }),
      ...anchorFor(content, line),
      layer: f.layer,
      kind: f.kind,
      text: text.slice(0, 200),
      author: {
        deviceId: choir.deviceId,
        name: settings.choirName?.trim() || undefined,
      },
      updatedAt: now,
      orphan: false,
    };
    h.success();
    onSave(apunte);
    onClose();
  };

  return (
    <BottomSheet
      visible={!!draft}
      onClose={onClose}
      onCloseComplete={() => {
        const fn = afterClose.current;
        afterClose.current = null;
        fn?.();
      }}
      title={editing ? 'Apunte' : 'Nuevo apunte'}
    >
      <SheetScrollView keyboardShouldPersistTaps="handled">
        <Text style={styles.preview} numberOfLines={2}>
          {linePreview(content, line) || 'Línea sin letra'}
        </Text>

        <SegmentedControl<ApunteKind>
          options={[
            { value: 'texto', label: 'Texto', icon: 'notes' },
            { value: 'marca', label: 'Marca', icon: 'music-note' },
            { value: 'acorde', label: 'Acorde', icon: 'piano' },
          ]}
          value={f.kind}
          onChange={(kind) => patch({ kind })}
          accentColor={t.accent}
          accessibilityLabel="Qué es el apunte"
        />

        {f.kind === 'marca' ? (
          <View style={styles.chips}>
            {MARCAS.map((m) => (
              <Chip
                key={m}
                label={m}
                active={f.text === m}
                onPress={() => patch({ text: m })}
                styles={styles}
              />
            ))}
          </View>
        ) : null}

        <TextInput
          value={f.text}
          onChangeText={(text) => patch({ text })}
          placeholder={
            f.kind === 'acorde'
              ? 'Aquí yo hago… (p. ej. Gsus4)'
              : f.kind === 'marca'
                ? 'O escribe la tuya'
                : '«Respira aquí», «entra el bajo»…'
          }
          placeholderTextColor={t.textMuted}
          style={styles.input}
          maxLength={200}
          multiline={f.kind === 'texto'}
          accessibilityLabel="Texto del apunte"
        />

        <Text style={styles.label}>{leadMark ? '¿Quién toca?' : 'Para'}</Text>
        <View style={styles.chips}>
          {layers.map((l) => (
            <Chip
              key={l}
              label={layerLabel(l)}
              active={f.layer === l}
              onPress={() => patch({ layer: l })}
              styles={styles}
            />
          ))}
        </View>
        <Text style={styles.help}>
          {leadMark
            ? [
                leadHelp(f.text as 'intro' | 'solo' | 'outro', f.layer),
                liveHint(live.role, shared, v.thisOne),
              ]
                .filter(Boolean)
                .join(' ')
            : (liveHint(live.role, shared, v.thisOne) ??
              `«Solo yo» no sale de este aparato. «Todos» y los de instrumento viajan con ${v.theOne} cuando se comparte.`)}
        </Text>

        <PressableFeedback
          onPress={save}
          isDisabled={!f.text.trim()}
          style={[styles.primary, !f.text.trim() && styles.disabled]}
          accessibilityRole="button"
          accessibilityLabel="Guardar apunte"
        >
          <PressableFeedback.Highlight />
          <MaterialIcons name="check" size={22} color={t.onAccent} />
          <Text style={styles.primaryText}>Guardar</Text>
        </PressableFeedback>
        {!editing && onReport ? (
          <PressableFeedback
            onPress={() => {
              h.tap();
              // iOS no enseña dos `Modal` a la vez: el aviso se abre cuando
              // esta hoja ha terminado de cerrarse.
              afterClose.current = () => onReport(line);
              onClose();
            }}
            style={styles.secondary}
            accessibilityRole="button"
            accessibilityLabel="Avisar de un fallo en esta línea"
          >
            <PressableFeedback.Highlight />
            <Text style={styles.move}>
              ¿Está mal la canción? Avisa del fallo
            </Text>
          </PressableFeedback>
        ) : null}
        {editing && onMove ? (
          <PressableFeedback
            onPress={() => {
              h.tap();
              onMove(editing.id);
              onClose();
            }}
            style={styles.secondary}
            accessibilityRole="button"
            accessibilityLabel="Moverlo a otra línea"
          >
            <PressableFeedback.Highlight />
            <Text style={styles.move}>
              {editing.orphan
                ? '¿Dónde iba? Mantén pulsada su línea'
                : 'Moverlo a otra línea'}
            </Text>
          </PressableFeedback>
        ) : null}
        {editing ? (
          <PressableFeedback
            onPress={() => {
              h.remove();
              onDelete(editing.id);
              onClose();
            }}
            style={styles.secondary}
            accessibilityRole="button"
            accessibilityLabel="Borrar apunte"
          >
            <PressableFeedback.Highlight />
            <Text style={styles.danger}>Borrar</Text>
          </PressableFeedback>
        ) : null}
      </SheetScrollView>
    </BottomSheet>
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
  styles: ReturnType<typeof createStyles>;
}) {
  return (
    <PressableFeedback
      onPress={() => {
        h.select();
        onPress();
      }}
      style={[styles.chip, active && styles.chipActive]}
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
      accessibilityLabel={label}
    >
      <PressableFeedback.Highlight />
      <Text style={[styles.chipText, active && styles.chipTextActive]}>
        {label}
      </Text>
    </PressableFeedback>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    preview: {
      ...typography.body,
      color: t.textSecondary,
      fontStyle: 'italic',
      marginBottom: spacing.md,
    },
    label: {
      ...typography.sectionLabel,
      color: t.textSecondary,
      marginTop: spacing.lg,
      marginBottom: spacing.sm,
    },
    help: { ...typography.caption, color: t.textMuted, marginTop: spacing.xs },
    chips: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
      marginTop: spacing.sm,
    },
    chip: {
      minHeight: TouchTarget.min,
      paddingHorizontal: spacing.md,
      borderRadius: radii.pillFull,
      backgroundColor: t.cardRaised,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
      marginTop: spacing.xs,
    },
    chipActive: { backgroundColor: t.accentSoft },
    chipText: { ...typography.subhead, color: t.text, fontWeight: '600' },
    chipTextActive: { color: t.accentText },
    input: {
      ...typography.body,
      color: t.text,
      backgroundColor: t.cardRaised,
      borderRadius: radii.md,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      minHeight: TouchTarget.min,
      marginTop: spacing.md,
    },
    primary: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.sm,
      minHeight: TouchTarget.min,
      borderRadius: radii.pillFull,
      backgroundColor: t.accent,
      marginTop: spacing.lg,
      overflow: 'hidden',
    },
    primaryText: { ...typography.title, color: t.onAccent, fontWeight: '700' },
    disabled: { opacity: 0.45 },
    secondary: {
      minHeight: TouchTarget.min,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: spacing.sm,
      marginBottom: spacing.md,
      borderRadius: radii.pillFull,
      overflow: 'hidden',
    },
    danger: { ...typography.button, color: t.danger },
    move: { ...typography.button, color: t.accentText },
  });
