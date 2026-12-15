/**
 * El ChordPro a mano, en colores (como el editor del admin del cantoral) y
 * con lo que está mal marcado: corchetes o llaves sin cerrar, estribillos sin
 * cerrar, acordes que no lo parecen. Debajo, la lista de avisos con su línea.
 *
 * Cómo se colorea un campo de texto:
 * - iOS/Android: `TextInput` admite `<Text>` como hijos con estilo propio; el
 *   texto sigue siendo editable y el cursor no se mueve.
 * - Web: el `<textarea>` no pinta partes en color, así que va transparente
 *   (se ve solo el cursor) encima de una copia coloreada con la MISMA letra,
 *   tamaño, interlineado y márgenes. Solo cambia el color, nunca la medida.
 */
import React, { useMemo } from 'react';
import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputSelectionChangeEvent,
} from 'react-native';
import { PressableFeedback } from 'heroui-native';
import { MaterialIcons } from '@/components/ui/icons';
import { ChordProColors, themeColors } from '@/constants/colors';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { radii } from '@/constants/uiStyles';
import { useColorScheme } from '@/hooks/useColorScheme';
import { h } from '@/utils/haptics';
import {
  lintChordPro,
  tokenizeBody,
  type Token,
  type TokenKind,
} from '@/utils/chordProLint';

const MONO = Platform.select({
  ios: 'Menlo',
  android: 'monospace',
  default: 'ui-monospace, Menlo, Consolas, monospace',
});
const FONT = 15;
const LINE = 24;
const isWeb = Platform.OS === 'web';

interface Props {
  value: string;
  onChange: (text: string) => void;
  /** Dónde está el cursor: los atajos insertan ahí, no al final. */
  onSelectionChange?: (sel: { start: number; end: number }) => void;
}

export default function ChordProTextEditor({
  value,
  onChange,
  onSelectionChange,
}: Props) {
  const isDark = useColorScheme() === 'dark';
  const theme = themeColors(isDark);
  const palette = isDark ? ChordProColors.dark : ChordProColors.light;
  const issues = useMemo(() => lintChordPro(value), [value]);

  const colorOf = (kind: TokenKind) =>
    kind === 'text' ? theme.text : palette[kind];

  const lines = useMemo(() => tokenizeBody(value), [value]);
  const painted = lines.map((tokens, i) => (
    <React.Fragment key={i}>
      {tokens.map((t: Token, j) => (
        <Text
          key={j}
          style={[
            { color: colorOf(t.kind) },
            // En web la copia y el textarea tienen que medir igual: sin negrita.
            !isWeb && (t.kind === 'chord' || t.kind === 'section')
              ? styles.bold
              : undefined,
            t.kind === 'error' && {
              backgroundColor: palette.errorBg,
              textDecorationLine: 'underline',
              textDecorationColor: palette.error,
            },
          ]}
        >
          {t.text}
        </Text>
      ))}
      {i < lines.length - 1 ? '\n' : null}
    </React.Fragment>
  ));

  const box = [styles.box, { backgroundColor: theme.backgroundSunken }];
  const onSelection = onSelectionChange
    ? (e: TextInputSelectionChangeEvent) =>
        onSelectionChange(e.nativeEvent.selection)
    : undefined;
  const placeholder = '[Do]Letra con los a[Sol]cordes entre corchetes';

  return (
    <View style={styles.root}>
      {isWeb ? (
        <View style={box}>
          {/* La copia coloreada marca el alto; el textarea transparente va
              encima, ocupándola entera. */}
          <Text
            style={[styles.code, styles.webCopy]}
            aria-hidden
            pointerEvents="none"
          >
            {painted}
            {/* Un salto final se come una línea si no hay nada detrás. */}
            {'​'}
          </Text>
          <TextInput
            value={value}
            onChangeText={onChange}
            onSelectionChange={onSelection}
            multiline
            autoCapitalize="sentences"
            autoCorrect={false}
            spellCheck={false}
            scrollEnabled={false}
            placeholder={placeholder}
            placeholderTextColor={theme.textMuted}
            style={[
              styles.code,
              styles.input,
              {
                color: 'transparent',
                caretColor: theme.text,
              } as object,
            ]}
            accessibilityLabel="Letra y acordes en ChordPro"
          />
        </View>
      ) : (
        <TextInput
          onChangeText={onChange}
          onSelectionChange={onSelection}
          multiline
          autoCapitalize="sentences"
          autoCorrect={false}
          spellCheck={false}
          scrollEnabled={false}
          placeholder={placeholder}
          placeholderTextColor={theme.textMuted}
          style={[box, styles.code, styles.native, { color: theme.text }]}
          accessibilityLabel="Letra y acordes en ChordPro"
        >
          {painted}
        </TextInput>
      )}

      {issues.length > 0 ? (
        <View
          style={[styles.issues, { backgroundColor: palette.errorBg }]}
          accessibilityRole="summary"
        >
          {issues.map((issue, i) => (
            <View key={i} style={styles.issue}>
              <Text style={[styles.issueLine, { color: palette.error }]}>
                {`L${issue.line}`}
              </Text>
              <Text style={[styles.issueText, { color: theme.text }]}>
                {issue.message}
              </Text>
            </View>
          ))}
        </View>
      ) : value.trim() ? (
        <View style={styles.ok}>
          <MaterialIcons
            name="check-circle"
            size={16}
            color={theme.textSecondary}
          />
          <Text style={[styles.okText, { color: theme.textSecondary }]}>
            Sin errores
          </Text>
        </View>
      ) : null}

      <Legend palette={palette} />
    </View>
  );
}

/** Qué significa cada color, una vez y pequeño. */
function Legend({
  palette,
}: {
  palette: (typeof ChordProColors)['light' | 'dark'];
}) {
  const items: [string, string][] = [
    ['[Acorde]', palette.chord],
    ['{soc} Estribillo', palette.section],
    ['{c: Nota}', palette.comment],
    ['{arr: Arreglo}', palette.arr],
    ['Partitura', palette.verbatim],
    ['Error', palette.error],
  ];
  return (
    <View style={styles.legend} accessibilityElementsHidden>
      {items.map(([label, color]) => (
        <Text key={label} style={[styles.legendItem, { color }]}>
          {label}
        </Text>
      ))}
    </View>
  );
}

/**
 * Atajos para insertar lo típico donde está el cursor (o al final, si aún no
 * se ha tocado el texto). En una sola fila que se desliza: el editor los deja
 * fijos arriba mientras bajas por la letra, y tres filas de botones se comían
 * media pantalla con el teclado fuera.
 */
export function ChordProHelpers({
  onInsert,
  onScore,
}: {
  onInsert: (snippet: string) => void;
  /** «🎼 Partitura»: abre el teclado / grabar (`AbcComposerSheet`). */
  onScore?: () => void;
}) {
  const theme = themeColors(useColorScheme() === 'dark');
  const items: [string, string][] = [
    ['Estribillo', '\n\n{soc}\n\n{eoc}\n'],
    ['Estrofa', '\n\n{sov}\n\n{eov}\n'],
    [
      'Estrofas plegadas',
      '\n\n{start_of_verse: label="Otras estrofas"}\n{x_mcm_collapsed}\n\n{end_of_verse}\n',
    ],
    ['Repite estribillo', '\n\n{chorus}\n'],
    ['Nota', '\n{comment: }\n'],
    ['Arreglo', '\n{arr: }\n'],
  ];
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      keyboardShouldPersistTaps="always"
      contentContainerStyle={styles.helpers}
    >
      {items.map(([label, snippet]) => (
        <PressableFeedback
          key={label}
          onPress={() => {
            h.tap();
            onInsert(snippet);
          }}
          hitSlop={HELPER_SLOP}
          style={[styles.helper, { backgroundColor: theme.backgroundSunken }]}
          accessibilityRole="button"
          accessibilityLabel={`Añadir ${label}`}
        >
          <MaterialIcons name="add" size={16} color={theme.link} />
          <Text style={[styles.helperText, { color: theme.link }]}>
            {label}
          </Text>
        </PressableFeedback>
      ))}
      {onScore ? (
        <PressableFeedback
          onPress={() => {
            h.tap();
            onScore();
          }}
          hitSlop={HELPER_SLOP}
          style={[styles.helper, { backgroundColor: theme.backgroundSunken }]}
          accessibilityRole="button"
          accessibilityLabel="Añadir una partitura (teclado o grabar)"
        >
          <MaterialIcons name="music-note" size={16} color={theme.link} />
          <Text style={[styles.helperText, { color: theme.link }]}>
            Partitura
          </Text>
        </PressableFeedback>
      ) : null}
    </ScrollView>
  );
}

/** 36 de alto + 4 arriba y abajo: los 44 de toque sin engordar la fila. */
const HELPER_SLOP = { top: spacing.xs, bottom: spacing.xs };

const styles = StyleSheet.create({
  root: { gap: spacing.sm },
  box: { borderRadius: radii.md, minHeight: 320 },
  code: {
    fontFamily: MONO,
    fontSize: FONT,
    lineHeight: LINE,
    padding: spacing.md,
  },
  webCopy: { minHeight: 320 },
  input: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    textAlignVertical: 'top',
    // El textarea de web no hereda estos ajustes de la copia: se igualan.
    ...({
      outlineStyle: 'none',
      whiteSpace: 'pre-wrap',
      overflowWrap: 'break-word',
      backgroundColor: 'transparent',
      resize: 'none',
    } as object),
  },
  native: { textAlignVertical: 'top' },
  bold: { fontWeight: '700' },
  issues: { borderRadius: radii.md, padding: spacing.sm, gap: spacing.xs },
  issue: { flexDirection: 'row', gap: spacing.sm },
  issueLine: {
    ...typography.caption,
    fontWeight: '700',
    minWidth: 36,
    fontVariant: ['tabular-nums'],
  },
  issueText: { ...typography.caption, flex: 1 },
  ok: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  okText: { ...typography.caption },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.md },
  legendItem: { ...typography.footnote, fontFamily: MONO, lineHeight: 18 },
  helpers: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingVertical: spacing.xs,
    // Van de borde a borde (el editor les quita el margen): que el primero
    // quede alineado con la letra.
    paddingHorizontal: spacing.md,
  },
  helper: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    minHeight: 36,
    paddingHorizontal: spacing.md - spacing.xs,
    borderRadius: radii.xl,
    alignSelf: 'flex-start',
  },
  helperText: { ...typography.caption, fontWeight: '600' },
});
