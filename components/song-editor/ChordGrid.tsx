/**
 * Editor visual de acordes. La letra va en letra de ancho fijo y partida en
 * filas que caben en pantalla; cada acorde es una pastilla encima de su
 * sílaba. Con el ancho fijo, «dónde cae» es aritmética (columna × ancho de
 * letra), y por eso se puede arrastrar con el dedo y soltar con precisión.
 *
 * - Tocar la letra: acorde nuevo en esa sílaba.
 * - Arrastrar una pastilla: moverla (también a otra fila de la misma línea).
 * - Tocar una pastilla: seleccionarla (la barra de abajo la cambia, la mueve
 *   letra a letra o la quita).
 *
 * La letra NO se edita aquí (eso es la pestaña Texto): así un dedo torpe no
 * puede romper una estrofa.
 */
import React, { memo, useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { KeyPillColors, themeColors } from '@/constants/colors';
import { springs } from '@/constants/animations';
import { theme as roles } from '@/constants/theme';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { radii } from '@/constants/uiStyles';
import { useColorScheme } from '@/hooks/useColorScheme';
import { convertChord, type Notation } from '@/utils/chordNotation';
import { tokenizeBody } from '@/utils/chordProLint';
import { abcBlocks } from '@/utils/abcParts';
import {
  abcBlockRanges,
  abcToneCheck,
  transposeAbcBlock,
  type ToneCheck,
} from '@/utils/abcToneCheck';
import { h } from '@/utils/haptics';
import {
  moveChord,
  parseEditorLine,
  serializeEditorLine,
  wrapRows,
  type EditorLine,
} from '@/utils/songEditor';

const MONO = Platform.select({
  ios: 'Menlo',
  android: 'monospace',
  default: 'ui-monospace, Menlo, Consolas, monospace',
});
const FONT = 15;
const LYRIC_H = 24;
const CHORD_H = 26;
const ROW_H = LYRIC_H + CHORD_H + spacing.xs;
const SAMPLE = '0000000000000000000000000000000000000000';
/**
 * La pastilla mide 24 pt de alto: se agranda la zona de toque por los lados
 * (entre dos acordes siempre hay al menos `spacing.md`) y por abajo, hasta la
 * letra. Por arriba no: ahí está la letra de la fila anterior.
 */
const PILL_SLOP = { left: spacing.xs + 2, right: spacing.xs + 2, bottom: 6 };

export interface ChordRef {
  line: number;
  index: number;
}

type LyricsLineData = Extract<EditorLine, { kind: 'lyrics' }>;

/**
 * Dónde queda el acorde `order` de `line` cuando la línea se guarda y se
 * vuelve a leer: el `.cho` los ordena por posición, así que mover uno por
 * encima de otro (o poner uno nuevo) cambia su índice. Sin esto, la
 * selección saltaba al acorde vecino al adelantarlo.
 */
export function chordIndexAfterEdit(line: LyricsLineData, order: number) {
  return line.chords
    .map((c, i) => ({ pos: c.pos, i }))
    .sort((a, b) => a.pos - b.pos || a.i - b.i)
    .findIndex((c) => c.i === order);
}

/** Cambia la línea `index` de un cuerpo de canción. */
export function replaceBodyLine(body: string, index: number, raw: string) {
  const out = body.split('\n');
  out[index] = raw;
  return out.join('\n');
}

interface Props {
  body: string;
  /** Recibe una función (`setBody`): así arrastrar no depende del render. */
  onChange: (update: (body: string) => string) => void;
  notation: Notation;
  selected: ChordRef | null;
  onSelect: (ref: ChordRef | null) => void;
  /** Tocar la letra: pedir un acorde para esa posición. */
  onAddAt: (line: number, pos: number) => void;
  /**
   * La línea que se viene a corregir desde la hoja (toque largo → «Corregir
   * los acordes»): va marcada, y `onFocusLayout` dice dónde está (y, dentro
   * de la rejilla) para llevar el scroll hasta ella.
   */
  focusLine?: number | null;
  onFocusLayout?: (y: number) => void;
  /**
   * El tono y la cejilla de la canción: con ellos, cada partitura dice si
   * está en el tono de los acordes (`utils/abcToneCheck.ts`) y lleva
   * −½ / +½ para moverla (usuario, 16/12/2026).
   */
  songKey?: string;
  capo?: number;
}

/**
 * Cada línea se lee una vez y se guarda por su texto: así, al mover un
 * acorde, las demás líneas siguen siendo el MISMO objeto y `LyricsLine` no
 * las vuelve a pintar (con 200 líneas y un acorde corriendo letra a letra, se
 * notaba). Es una función pura: compartir la caché no cambia nada.
 */
const LINE_CACHE = new Map<string, EditorLine>();
function parseCached(raw: string): EditorLine {
  let line = LINE_CACHE.get(raw);
  if (!line) {
    if (LINE_CACHE.size > 4000) LINE_CACHE.clear();
    line = parseEditorLine(raw);
    LINE_CACHE.set(raw, line);
  }
  return line;
}

const SECTION_LABELS: [RegExp, string][] = [
  [/^\{\s*(soc|start_of_chorus)\b/i, 'Estribillo'],
  [/^\{\s*(sov|start_of_verse)\b/i, 'Estrofa'],
  [/^\{\s*(sob|start_of_bridge)\b/i, 'Puente'],
  [/^\{\s*chorus\b/i, 'Se repite el estribillo'],
];

/**
 * Cómo se pinta una línea que no es letra: las secciones como etiqueta (en
 * mayúsculas, como en la hoja) y las notas y arreglos como lo que son, texto
 * normal en cursiva; antes una nota («TO DO: PENDIENTE…») salía igual que
 * «ESTRIBILLO».
 */
function otherLabel(
  raw: string,
): { text: string; kind: 'section' | 'note' } | null {
  const t = raw.trim();
  if (/^\{\s*(eoc|eov|eob|end_of_\w+|eo[atg])\s*\}$/i.test(t)) return null;
  for (const [rx, label] of SECTION_LABELS) {
    if (rx.test(t)) return { text: label, kind: 'section' };
  }
  const score = t.match(/^\{\s*(?:start_of_abc|soa)\s*(?::\s*(.*?))?\s*\}$/i);
  if (score) {
    return {
      text: score[1] ? `Partitura: ${score[1]}` : 'Partitura',
      kind: 'section',
    };
  }
  const comment = t.match(/^\{\s*(comment|c|ci|arr)\s*:\s*(.*)\}$/i);
  if (comment) return { text: comment[2], kind: 'note' };
  return { text: t, kind: 'note' };
}

export default function ChordGrid({
  body,
  onChange,
  notation,
  selected,
  onSelect,
  onAddAt,
  focusLine = null,
  onFocusLayout,
  songKey,
  capo,
}: Props) {
  const isDark = useColorScheme() === 'dark';
  const theme = themeColors(isDark);
  const [width, setWidth] = useState(0);
  const [charW, setCharW] = useState(0);

  const rawLines = useMemo(() => body.split('\n'), [body]);
  const lines = useMemo(() => rawLines.map(parseCached), [rawLines]);
  // Lo de dentro de una partitura (`{start_of_abc}`) no es letra: sus `[…]`
  // son notas, no acordes. No se pinta ni se toca aquí (se edita en Texto).
  const verbatim = useMemo(
    () =>
      tokenizeBody(body).map(
        (t) => t.length > 0 && t.every((x) => x.kind === 'verbatim'),
      ),
    [body],
  );
  // Las partituras: en qué línea empieza cada una y su ABC (para la
  // revisión de tono y −½ / +½).
  const scores = useMemo(() => {
    const at = new Map<number, number>();
    abcBlockRanges(body).forEach((r, k) => at.set(r.start, k));
    return { at, blocks: abcBlocks(body) };
  }, [body]);
  // Una columna de margen: el ancho medido puede quedarse una décima corto y
  // la última letra de una fila llena se recortaría.
  const cols =
    charW > 0 && width > 0 ? Math.max(8, Math.floor(width / charW) - 1) : 0;

  const move = (
    lineIndex: number,
    line: LyricsLineData,
    index: number,
    pos: number,
  ) => {
    h.select();
    const next = moveChord(line, index, pos);
    onChange((b) => replaceBodyLine(b, lineIndex, serializeEditorLine(next)));
    onSelect({ line: lineIndex, index: chordIndexAfterEdit(next, index) });
  };

  function renderLine(line: EditorLine, i: number) {
    if (verbatim[i]) return null;
    if (line.kind === 'other') {
      const label = otherLabel(line.raw);
      if (label === null) return <View key={i} style={styles.gap} />;
      const k = scores.at.get(i);
      if (k !== undefined && scores.blocks[k]) {
        return (
          <ScoreRow
            key={i}
            label={label.text}
            check={abcToneCheck(scores.blocks[k].abc, songKey, capo, body)}
            isDark={isDark}
            onShift={(n) => {
              h.select();
              onChange((b) => transposeAbcBlock(b, k, n));
            }}
          />
        );
      }
      return (
        <Text
          key={i}
          style={[
            label.kind === 'section' ? styles.other : styles.note,
            { color: theme.textSecondary },
          ]}
          numberOfLines={label.kind === 'section' ? 1 : 3}
        >
          {label.text}
        </Text>
      );
    }
    if (!line.lyrics.trim() && line.chords.length === 0) {
      return <View key={i} style={styles.gap} />;
    }
    return (
      <LyricsLine
        key={i}
        line={line}
        lineIndex={i}
        cols={cols}
        charW={charW}
        notation={notation}
        selectedIndex={selected?.line === i ? selected.index : -1}
        onSelect={onSelect}
        onAddAt={onAddAt}
        onMove={move}
        isDark={isDark}
      />
    );
  }

  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={styles.root}
    >
      {/* Mide el ancho de una letra en esta fuente y este tamaño. */}
      <Text
        style={[styles.lyric, styles.probe]}
        onLayout={(e) => setCharW(e.nativeEvent.layout.width / SAMPLE.length)}
        numberOfLines={1}
        allowFontScaling={false}
      >
        {SAMPLE}
      </Text>
      {cols > 0 &&
        lines.map((line, i) => {
          const node = renderLine(line, i);
          if (i !== focusLine) return node;
          return (
            <View
              key={i}
              onLayout={(e) => onFocusLayout?.(e.nativeEvent.layout.y)}
              style={[
                styles.focus,
                { backgroundColor: theme.backgroundSunken },
              ]}
            >
              {node}
            </View>
          );
        })}
    </View>
  );
}

/**
 * La fila de una partitura en el editor: su nombre, −½ y +½ (la mueven un
 * semitono en el texto: se guarda al guardar la canción) y si está en el
 * tono de los acordes, con «Arreglar» cuando se sabe cuánto moverla.
 */
function ScoreRow({
  label,
  check,
  isDark,
  onShift,
}: {
  label: string;
  check: ToneCheck | null;
  isDark: boolean;
  onShift: (n: number) => void;
}) {
  const theme = themeColors(isDark);
  const r = roles(isDark);
  const btn = (text: string, n: number, a11y: string) => (
    <Pressable
      onPress={() => onShift(n)}
      style={({ pressed }) => [
        styles.scoreBtn,
        { backgroundColor: r.cardRaised, opacity: pressed ? 0.6 : 1 },
      ]}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      hitSlop={4}
    >
      <Text style={[styles.scoreBtnText, { color: theme.text }]}>{text}</Text>
    </Pressable>
  );
  return (
    <View style={styles.score}>
      <View style={styles.scoreHead}>
        <Text
          style={[
            styles.other,
            styles.scoreLabel,
            { color: theme.textSecondary },
          ]}
          numberOfLines={1}
        >
          {label}
        </Text>
        {btn('−½', -1, `Bajar un semitono la ${label.toLowerCase()}`)}
        {btn('+½', 1, `Subir un semitono la ${label.toLowerCase()}`)}
      </View>
      {check ? (
        <View style={styles.scoreTone}>
          <Text
            style={[
              styles.scoreToneText,
              { color: check.ok ? r.textMuted : r.accentText },
            ]}
          >
            {(check.ok ? '✓ ' : '⚠ ') + check.text}
          </Text>
          {check.fix
            ? btn(
                `Arreglar: ${check.fix > 0 ? 'subir' : 'bajar'} ${Math.abs(check.fix)}`,
                check.fix,
                `Arreglar el tono: ${check.fix > 0 ? 'subir' : 'bajar'} ${Math.abs(check.fix)} semitonos`,
              )
            : null}
        </View>
      ) : null}
    </View>
  );
}

interface LineProps {
  line: LyricsLineData;
  lineIndex: number;
  cols: number;
  charW: number;
  notation: Notation;
  selectedIndex: number;
  onSelect: (ref: ChordRef | null) => void;
  onAddAt: (line: number, pos: number) => void;
  onMove: (
    lineIndex: number,
    line: LyricsLineData,
    index: number,
    pos: number,
  ) => void;
  isDark: boolean;
}

// Memorizada: con la línea en caché, solo se repinta la que cambia.
const LyricsLine = memo(function LyricsLine({
  line,
  lineIndex,
  cols,
  charW,
  notation,
  selectedIndex,
  onSelect,
  onAddAt,
  onMove,
  isDark,
}: LineProps) {
  const theme = themeColors(isDark);
  // Una línea solo de acordes (intro) necesita sitio para ellos.
  const lyrics = line.lyrics;
  const rows = useMemo(() => wrapRows(lyrics, cols), [lyrics, cols]);

  const rowOf = (pos: number) => {
    for (let r = 0; r < rows.length; r++) {
      if (pos < rows[r].end || r === rows.length - 1) return r;
    }
    return 0;
  };

  // Dónde se pinta cada pastilla: en su columna, o empujada a la derecha si
  // pisaría a la anterior de su fila.
  const placed = useMemo(() => {
    const out: { index: number; row: number; x: number; label: string }[] = [];
    const lastEnd: number[] = rows.map(() => 0);
    line.chords
      .map((c, index) => ({ c, index }))
      .sort((a, b) => a.c.pos - b.c.pos || a.index - b.index)
      .forEach(({ c, index }) => {
        const row = rowOf(c.pos);
        const label = convertChord(c.name, notation);
        const want = (c.pos - rows[row].start) * charW;
        const x = Math.max(want, lastEnd[row]);
        lastEnd[row] = x + label.length * charW * 0.95 + spacing.md;
        out.push({ index, row, x, label });
      });
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [line.chords, rows, charW, notation]);

  return (
    <View style={{ height: rows.length * ROW_H }}>
      {rows.map((row, r) => (
        <Pressable
          key={r}
          style={[styles.row, { top: r * ROW_H }]}
          onPress={(e) => {
            // La letra que tocas, no la siguiente: con `round`, tocar la
            // mitad derecha de una letra ponía el acorde en la de al lado.
            const col = Math.floor(e.nativeEvent.locationX / charW);
            const pos = Math.min(row.end, row.start + Math.max(0, col));
            onSelect(null);
            onAddAt(lineIndex, pos);
          }}
          accessibilityRole="button"
          accessibilityLabel={`Añadir acorde en: ${lyrics.slice(row.start, row.end).trim() || 'línea de acordes'}`}
        >
          <Text
            style={[styles.lyric, { color: theme.text }]}
            numberOfLines={1}
            ellipsizeMode="clip"
            allowFontScaling={false}
          >
            {lyrics.slice(row.start, row.end) || ' '}
          </Text>
        </Pressable>
      ))}
      {placed.map((p) => (
        <ChordPill
          key={`${p.index}-${line.chords[p.index].pos}-${p.label}`}
          label={p.label}
          x={p.x}
          y={p.row * ROW_H}
          selected={p.index === selectedIndex}
          isDark={isDark}
          onTap={() => {
            h.tap();
            onSelect(
              p.index === selectedIndex
                ? null
                : { line: lineIndex, index: p.index },
            );
          }}
          onDrop={(dx, dy) => {
            const row = Math.max(
              0,
              Math.min(rows.length - 1, p.row + Math.round(dy / ROW_H)),
            );
            const want =
              (line.chords[p.index].pos - rows[p.row].start) * charW + dx;
            const col = Math.max(0, Math.round(want / charW));
            const pos = Math.min(rows[row].end, rows[row].start + col);
            onMove(lineIndex, line, p.index, pos);
          }}
        />
      ))}
    </View>
  );
});

function ChordPill({
  label,
  x,
  y,
  selected,
  isDark,
  onTap,
  onDrop,
}: {
  label: string;
  x: number;
  y: number;
  selected: boolean;
  isDark: boolean;
  onTap: () => void;
  onDrop: (dx: number, dy: number) => void;
}) {
  const theme = themeColors(isDark);
  const r = roles(isDark);
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const lifted = useSharedValue(0);

  const pan = Gesture.Pan()
    .hitSlop(PILL_SLOP)
    .minDistance(4)
    .onStart(() => {
      lifted.set(1);
    })
    .onUpdate((e) => {
      tx.set(e.translationX);
      ty.set(e.translationY);
    })
    .onEnd((e) => {
      scheduleOnRN(onDrop, e.translationX, e.translationY);
    })
    .onFinalize(() => {
      tx.set(withSpring(0, springs.snap));
      ty.set(withSpring(0, springs.snap));
      lifted.set(0);
    });
  const tap = Gesture.Tap()
    .hitSlop(PILL_SLOP)
    .onEnd(() => {
      scheduleOnRN(onTap);
    });
  const gesture = Gesture.Exclusive(pan, tap);

  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: tx.get() },
      { translateY: ty.get() },
      { scale: 1 + lifted.get() * 0.08 },
    ],
    zIndex: lifted.get() ? 10 : 1,
  }));

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View
        style={[
          styles.pill,
          {
            left: x,
            top: y,
            // Elegido: el ámbar de los acordes, en relleno (y su tinta).
            backgroundColor: selected
              ? r.accent
              : isDark
                ? KeyPillColors.bgDark
                : KeyPillColors.bgLight,
          },
          style,
        ]}
        accessibilityRole="button"
        accessibilityLabel={`Acorde ${label}`}
        accessibilityState={{ selected }}
      >
        <Text
          style={[
            styles.pillText,
            { color: selected ? r.onAccent : theme.link },
          ]}
          allowFontScaling={false}
          numberOfLines={1}
        >
          {label}
        </Text>
      </Animated.View>
    </GestureDetector>
  );
}

const styles = StyleSheet.create({
  root: { width: '100%' },
  probe: { position: 'absolute', opacity: 0, left: 0, top: 0 },
  gap: { height: spacing.md },
  /** La línea que se viene a corregir desde la hoja. */
  focus: { borderRadius: radii.sm },
  other: {
    ...typography.sectionLabel,
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
  },
  score: { marginTop: spacing.sm, marginBottom: spacing.xs, gap: spacing.xs },
  scoreHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  scoreLabel: { flex: 1, marginTop: 0, marginBottom: 0 },
  scoreBtn: {
    minWidth: 44,
    minHeight: 44,
    paddingHorizontal: spacing.sm,
    borderRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scoreBtnText: { ...typography.button },
  scoreTone: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: spacing.xs,
  },
  scoreToneText: { ...typography.caption, flexShrink: 1 },
  note: {
    ...typography.caption,
    fontStyle: 'italic',
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
  },
  row: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: ROW_H,
    justifyContent: 'flex-end',
  },
  lyric: {
    fontFamily: MONO,
    fontSize: FONT,
    lineHeight: LYRIC_H,
    height: LYRIC_H,
  },
  pill: {
    position: 'absolute',
    height: CHORD_H - 2,
    paddingHorizontal: spacing.xs + 2,
    borderRadius: radii.sm,
    justifyContent: 'center',
    ...(Platform.OS === 'web' ? ({ cursor: 'grab' } as object) : null),
  },
  pillText: {
    fontFamily: MONO,
    fontSize: FONT - 1,
    fontWeight: '700',
  },
});
