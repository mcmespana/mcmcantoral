/**
 * «🎼 Partitura» en el editor de canciones (cola 4d): escribir lo que toca un
 * instrumento —la intro del violín, el riff de la trompeta— sin saber ABC,
 * y meterlo en el `.cho` como `{start_of_abc: Trompeta · Intro}`. Al guardar
 * la canción, la ve todo el mundo (y en un directo, quien dirige la manda ya
 * con la canción).
 *
 * Dos maneras, con la partitura pintada encima mientras se escribe (y ▶ para
 * oírla):
 *  - **Teclado**: eliges la duración y tocas las teclas
 *    (`utils/abcCompose.ts`, con la armadura de la canción).
 *  - **Grabar**: lo tarareas o lo tocas a un tempo y sale escrito
 *    (`hooks/useAbcRecorder.ts` + `utils/abcFromPitch.ts`). Se revisa con el
 *    teclado (⌫) o en Texto.
 */
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Platform,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { WebView } from 'react-native-webview';
import { PressableFeedback } from 'heroui-native';
import BottomSheet from '@/components/BottomSheet';
import NoteGlyph, { figureFor } from '@/components/song-editor/NoteGlyph';
import AppPrimaryButton from '@/components/ui/AppPrimaryButton';
import { MaterialIcons } from '@/components/ui/icons';
import SegmentedControl from '@/components/ui/SegmentedControl';
import { Palette, TouchTarget } from '@/constants/theme';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { radii } from '@/constants/uiStyles';
import { useTheme } from '@/hooks/useTheme';
import { useAbcRecorder } from '@/hooks/useAbcRecorder';
import { abcFromPitch } from '@/utils/abcFromPitch';
import {
  type AbcPlace,
  appendBar,
  appendNote,
  finishAbc,
  hasMusic,
  keyLabel,
  lyricLines,
  newAbc,
  replaceMusic,
  storeShift,
  transposeAbc,
  undoLast,
} from '@/utils/abcCompose';
import { abcViewerHtml } from '@/utils/abcParts';
import { ABCJS_JS } from '@/utils/songSheetAbcjs';
import { h } from '@/utils/haptics';
import SheetScrollView from '@/components/sheet/sheetScroll';

const INSTRUMENTS = [
  'Violín',
  'Trompeta',
  'Flauta',
  'Saxo',
  'Piano',
  'Guitarra',
  'Voz',
];
// Las figuras van dibujadas (`NoteGlyph`): los caracteres 𝅝 𝅗𝅥 𝅘𝅥𝅯 salían
// como «???» en iOS (usuario, 7/12/2026).
const DURATIONS = [
  { v: 1 / 16, name: 'Semicorchea' },
  { v: 1 / 8, name: 'Corchea' },
  { v: 1 / 4, name: 'Negra' },
  { v: 3 / 8, name: 'Negra con puntillo' },
  { v: 1 / 2, name: 'Blanca' },
  { v: 1, name: 'Redonda' },
];
const PLACE_NAME = { intro: 'Intro', here: 'Solo', outro: 'Final' } as const;
const ES = [
  'Do',
  'Do♯',
  'Re',
  'Re♯',
  'Mi',
  'Fa',
  'Fa♯',
  'Sol',
  'Sol♯',
  'La',
  'La♯',
  'Si',
];
const BLACK = [1, 3, 6, 8, 10];

export interface AbcComposerResult {
  label: string;
  abc: string;
  place: AbcPlace;
  /** Con `place: 'here'`: antes de qué línea del `.cho`. */
  line?: number;
}

interface Props {
  visible: boolean;
  onClose: () => void;
  /** Tono de la canción (para la armadura). */
  songKey?: string;
  /** Cejilla de la canción: con ella se pregunta en qué tono está escrita. */
  capo?: number;
  /** El `.cho`: para elegir antes de qué línea va un solo. */
  content?: string;
  /** Abierta desde una línea de la hoja: el solo va ahí. */
  line?: number;
  onDone: (r: AbcComposerResult) => void;
}

export default function AbcComposerSheet(props: Props) {
  return (
    <BottomSheet
      visible={props.visible}
      onClose={props.onClose}
      title="Partitura"
    >
      {props.visible ? <Body {...props} /> : null}
    </BottomSheet>
  );
}

function Body({ songKey, capo = 0, content, line, onDone }: Props) {
  const t = useTheme();
  const { height: windowHeight } = useWindowDimensions();
  const [inst, setInst] = useState('Trompeta');
  const lyrics = useMemo(() => (content ? lyricLines(content) : []), [content]);
  const [place, setPlace] = useState<AbcPlace>(
    line !== undefined ? 'here' : 'intro',
  );
  const [at, setAt] = useState<number | undefined>(
    line ?? lyrics[Math.min(1, lyrics.length - 1)]?.line,
  );
  const [mode, setMode] = useState<'keys' | 'rec'>('keys');
  const [src, setSrc] = useState(() => newAbc(songKey));
  const [dur, setDur] = useState(1 / 8);
  const [oct, setOct] = useState(0);
  const [bpm, setBpm] = useState(90);
  const [note, setNote] = useState('');
  // En qué tono está lo escrito: se guarda en el de los acordes
  // (`storeShift`). Lo grabado entra por el micrófono: suena con la cejilla.
  const [written, setWritten] = useState<'acordes' | 'sonando'>('acordes');
  const rec = useAbcRecorder();
  const recording = rec.status === 'recording';
  /** Grabando o pidiendo el micrófono: no se cambia de modo ni se pone. */
  const busy = recording || rec.status === 'starting';

  // La vista previa se carga UNA vez (con el tema) y cada tecla la repinta
  // por dentro (`__abcSet`): recargarla entera parpadeaba en cada nota.
  const shown = hasMusic(src) ? finishAbc(src) : `${src}x8 |]`;
  const [firstAbc] = useState(shown);
  const shownRef = useRef(shown);
  const html = useMemo(
    () =>
      abcViewerHtml({
        abc: firstAbc,
        tr: 0,
        colors: {
          bg: t.backgroundSunken,
          text: t.text,
          chord: t.accentText,
          onChord: t.onAccent,
        },
        abcjs: ABCJS_JS,
      }),
    [firstAbc, t.backgroundSunken, t.text, t.accentText, t.onAccent],
  );
  const webRef = useRef<WebView>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const push = useCallback((abc: string) => {
    if (Platform.OS === 'web') {
      (frameRef.current?.contentWindow as AbcWindow | null)?.__abcSet?.(abc);
    } else {
      webRef.current?.injectJavaScript(
        `window.__abcSet&&window.__abcSet(${JSON.stringify(abc)});true;`,
      );
    }
  }, []);
  useEffect(() => {
    shownRef.current = shown;
    push(shown);
  }, [shown, push]);

  const key = (midi: number) => {
    h.tap();
    setSrc((s) => appendNote(s, midi, dur));
    // Que se oiga la nota (como en el admin), también con el móvil en silencio.
    if (Platform.OS === 'web') {
      (frameRef.current?.contentWindow as AbcWindow | null)?.__abcBeep?.(midi);
    } else {
      webRef.current?.injectJavaScript(
        `window.__abcBeep&&window.__abcBeep(${midi});true;`,
      );
    }
  };
  const toggleRec = () => {
    if (recording) {
      const samples = rec.stop();
      const abc = abcFromPitch(samples, { bpm, key: songKey });
      h.select();
      if (!abc) {
        setNote(
          'No se ha oído ninguna nota clara. Prueba más cerca del móvil.',
        );
        return;
      }
      setSrc(replaceMusic(src, abc.split('\n').pop() ?? ''));
      if (capo > 0) setWritten('sonando');
      setNote('Escrito. Revísalo con el teclado (⌫) o en Texto.');
      setMode('keys');
    } else if (rec.status === 'starting') {
      rec.stop(); // aún sin micrófono: se cancela
    } else {
      h.tap();
      setNote('');
      void rec.start();
    }
  };

  const chip = (on: boolean) => [
    styles.chip,
    {
      backgroundColor: on ? t.accentSoft : t.cardRaised,
      borderColor: on ? t.accent : 'transparent',
    },
  ];
  const chipText = (on: boolean) => [
    styles.chipText,
    { color: on ? t.accentText : t.text },
  ];

  const first = 60 + 12 * oct;
  const whites: number[] = [];
  const blacks: { midi: number; at: number }[] = [];
  for (let m = first; m < first + 12; m++) {
    if (BLACK.includes(m % 12)) blacks.push({ midi: m, at: whites.length });
    else whites.push(m);
  }

  const canHere = line !== undefined || lyrics.length > 0;
  const atText = lyrics.find((l) => l.line === at)?.text;

  return (
    <SheetScrollView
      style={{ maxHeight: windowHeight * 0.8 }}
      contentContainerStyle={styles.root}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.row} accessibilityLabel="Instrumento">
        {INSTRUMENTS.map((i) => (
          <PressableFeedback
            key={i}
            onPress={() => setInst(i)}
            style={chip(inst === i)}
            accessibilityRole="button"
            accessibilityState={{ selected: inst === i }}
          >
            <Text style={chipText(inst === i)}>{i}</Text>
          </PressableFeedback>
        ))}
      </View>
      <SegmentedControl<AbcPlace>
        options={[
          { value: 'intro', label: 'Intro' },
          ...(canHere ? [{ value: 'here' as const, label: 'Solo' }] : []),
          { value: 'outro', label: 'Final' },
        ]}
        value={place}
        onChange={setPlace}
        accentColor={t.accent}
        accessibilityLabel="Dónde va"
      />
      {place === 'here' && line === undefined && lyrics.length > 0 ? (
        <View style={styles.lines} accessibilityLabel="Antes de qué línea">
          <Text style={[styles.help, styles.left, { color: t.textSecondary }]}>
            Va justo antes de:
          </Text>
          <SheetScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.lineRow}
          >
            {lyrics.map((l) => (
              <PressableFeedback
                key={l.line}
                onPress={() => setAt(l.line)}
                style={[chip(at === l.line), styles.lineChip]}
                accessibilityRole="button"
                accessibilityState={{ selected: at === l.line }}
              >
                <Text numberOfLines={1} style={chipText(at === l.line)}>
                  {l.text}
                </Text>
              </PressableFeedback>
            ))}
          </SheetScrollView>
        </View>
      ) : place === 'here' && atText ? (
        <Text style={[styles.help, styles.left, { color: t.textSecondary }]}>
          Va justo antes de «{atText}»
        </Text>
      ) : null}

      <View style={[styles.preview, { backgroundColor: t.backgroundSunken }]}>
        {Platform.OS === 'web' ? (
          // @ts-ignore — iframe solo existe en web
          <iframe
            ref={frameRef}
            srcDoc={html}
            onLoad={() => push(shownRef.current)}
            title="Vista previa de la partitura"
            style={{ width: '100%', height: '100%', border: 'none' }}
          />
        ) : (
          <WebView
            ref={webRef}
            source={{ html }}
            originWhitelist={['*']}
            onLoadEnd={() => push(shownRef.current)}
            // Suena con el móvil en silencio (`ABC_PLAYBACK_SESSION_JS`); las
            // teclas no llegan como toque dentro de la página.
            allowsInlineMediaPlayback
            mediaPlaybackRequiresUserAction={false}
            style={{ flex: 1, backgroundColor: t.backgroundSunken }}
          />
        )}
      </View>

      <SegmentedControl<'keys' | 'rec'>
        options={[
          { value: 'keys', label: 'Teclado', icon: 'piano' },
          { value: 'rec', label: 'Grabar', icon: 'mic' },
        ]}
        value={mode}
        onChange={(m) => !busy && setMode(m)}
        accentColor={t.accent}
        accessibilityLabel="Cómo escribirla"
      />

      {mode === 'keys' ? (
        <>
          <View style={styles.row} accessibilityLabel="Duración">
            {DURATIONS.map((d) => {
              const f = figureFor(d.v);
              return (
                <PressableFeedback
                  key={d.name}
                  onPress={() => setDur(d.v)}
                  style={[chip(dur === d.v), styles.dur]}
                  accessibilityRole="button"
                  accessibilityLabel={d.name}
                  accessibilityState={{ selected: dur === d.v }}
                >
                  <NoteGlyph
                    figure={f.figure}
                    dotted={f.dotted}
                    color={dur === d.v ? t.accentText : t.text}
                  />
                </PressableFeedback>
              );
            })}
          </View>
          <Text style={[styles.help, styles.left, { color: t.textSecondary }]}>
            {DURATIONS.find((d) => d.v === dur)?.name}
          </Text>
          <View style={styles.piano}>
            {whites.map((m, i) => (
              <PressableFeedback
                key={m}
                onPress={() => key(m)}
                style={[
                  styles.white,
                  { left: `${(i * 100) / 7}%`, width: `${100 / 7}%` },
                ]}
                accessibilityRole="button"
                accessibilityLabel={ES[m % 12]}
              >
                <Text style={styles.whiteText}>
                  {ES[m % 12]}
                  {m % 12 === 0 ? Math.floor(m / 12) - 1 : ''}
                </Text>
              </PressableFeedback>
            ))}
            {blacks.map((b) => (
              <PressableFeedback
                key={b.midi}
                onPress={() => key(b.midi)}
                style={[
                  styles.black,
                  {
                    left: `${((b.at - 0.32) * 100) / 7}%`,
                    width: `${64 / 7}%`,
                  },
                ]}
                accessibilityRole="button"
                accessibilityLabel={ES[b.midi % 12]}
              />
            ))}
          </View>
          <View style={styles.row}>
            <Tool
              icon="remove"
              label="8ª"
              onPress={() => setOct((o) => Math.max(-2, o - 1))}
              disabled={oct <= -2}
              a11y="Una octava más grave"
            />
            <Tool
              icon="add"
              label="8ª"
              onPress={() => setOct((o) => Math.min(1, o + 1))}
              disabled={oct >= 1}
              a11y="Una octava más aguda"
            />
            <Tool
              label="Silencio"
              onPress={() => setSrc((s) => appendNote(s, null, dur))}
            />
            <Tool label="| Compás" onPress={() => setSrc(appendBar)} />
            <Tool
              icon="backspace"
              onPress={() => setSrc(undoLast)}
              a11y="Quitar lo último"
            />
          </View>
        </>
      ) : (
        <View style={styles.recBox}>
          <View style={styles.row}>
            <Tool
              icon="remove"
              onPress={() => setBpm((b) => Math.max(50, b - 5))}
              a11y="Más lento"
              disabled={recording}
            />
            <Text style={[styles.bpm, { color: t.text }]}>♩ = {bpm}</Text>
            <Tool
              icon="add"
              onPress={() => setBpm((b) => Math.min(180, b + 5))}
              a11y="Más rápido"
              disabled={recording}
            />
          </View>
          <PressableFeedback
            onPress={toggleRec}
            style={[
              styles.recBtn,
              recording
                ? { backgroundColor: t.accent, borderColor: t.accent }
                : { backgroundColor: t.accentSoft, borderColor: t.accent },
            ]}
            accessibilityRole="button"
            accessibilityLabel={recording ? 'Parar y escribir' : 'Grabar'}
          >
            {recording ? (
              <View style={[styles.dot, { backgroundColor: t.live }]} />
            ) : (
              <MaterialIcons name="mic" size={24} color={t.accentText} />
            )}
            <Text
              style={[
                styles.recText,
                { color: recording ? t.onAccent : t.accentText },
              ]}
            >
              {recording ? 'Parar y escribir' : 'Grabar'}
            </Text>
          </PressableFeedback>
          <Text style={[styles.help, { color: t.textSecondary }]}>
            {recording
              ? rec.hearing
                ? '🎵 Te oigo…'
                : 'Tararéalo o tócalo, nota a nota, a este tempo.'
              : rec.status === 'denied'
                ? 'Sin permiso para el micrófono: actívalo en Ajustes.'
                : rec.status === 'unavailable'
                  ? 'Este dispositivo no tiene micrófono utilizable.'
                  : 'Una sola voz (trompeta, flauta, tarareo). Luego lo revisas.'}
          </Text>
        </View>
      )}

      {note ? (
        <Text style={[styles.help, { color: t.textSecondary }]}>{note}</Text>
      ) : null}

      {capo > 0 ? (
        <View style={styles.written}>
          <Text style={[styles.help, styles.left, { color: t.textSecondary }]}>
            ¿En qué tono la has escrito?
          </Text>
          <View
            style={styles.row}
            accessibilityRole="radiogroup"
            accessibilityLabel="En qué tono está escrita"
          >
            {(['acordes', 'sonando'] as const).map((w) => {
              const on = written === w;
              const k = keyLabel(songKey, w === 'sonando' ? capo : 0);
              const text =
                w === 'acordes'
                  ? `${k ? `${k}, ` : ''}el de los acordes`
                  : `${k ? `${k}, ` : ''}lo que suena con cejilla ${capo}`;
              return (
                <PressableFeedback
                  key={w}
                  onPress={() => {
                    h.select();
                    setWritten(w);
                  }}
                  style={chip(on)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                >
                  <Text style={chipText(on)}>{text}</Text>
                </PressableFeedback>
              );
            })}
          </View>
          <Text style={[styles.help, styles.left, { color: t.textSecondary }]}>
            Se guarda en el tono de los acordes; la hoja la pone en lo que
            suena.
          </Text>
        </View>
      ) : null}

      <AppPrimaryButton
        label="Poner en la canción"
        onPress={() => {
          h.select();
          onDone({
            label: `${inst} · ${PLACE_NAME[place]}`,
            abc: transposeAbc(finishAbc(src), storeShift(written, capo)),
            place,
            line: place === 'here' ? at : undefined,
          });
        }}
        disabled={
          !hasMusic(src) || busy || (place === 'here' && at === undefined)
        }
        color={t.accent}
      />
    </SheetScrollView>
  );
}

type AbcWindow = {
  __abcSet?: (abc: string) => void;
  __abcBeep?: (midi: number) => void;
};

function Tool({
  icon,
  label,
  onPress,
  disabled,
  a11y,
}: {
  icon?: React.ComponentProps<typeof MaterialIcons>['name'];
  label?: string;
  onPress: () => void;
  disabled?: boolean;
  a11y?: string;
}) {
  const t = useTheme();
  return (
    <PressableFeedback
      onPress={() => {
        h.tap();
        onPress();
      }}
      isDisabled={disabled}
      style={[
        styles.tool,
        { backgroundColor: t.cardRaised, opacity: disabled ? 0.4 : 1 },
      ]}
      accessibilityRole="button"
      accessibilityLabel={a11y ?? label}
      accessibilityState={{ disabled: !!disabled }}
    >
      {icon ? <MaterialIcons name={icon} size={18} color={t.text} /> : null}
      {label ? (
        <Text style={[styles.toolText, { color: t.text }]}>{label}</Text>
      ) : null}
    </PressableFeedback>
  );
}

// El teclado es un piano: teclas claras y oscuras en los dos temas.
const KEYS = Palette.light;
const INK_KEYS = Palette.dark;

const styles = StyleSheet.create({
  root: { gap: spacing.md, paddingBottom: spacing.md },
  written: { gap: spacing.xs },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    alignItems: 'center',
  },
  chip: {
    minHeight: TouchTarget.min,
    paddingHorizontal: spacing.md,
    borderRadius: radii.pillFull,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: { ...typography.button },
  dur: { minWidth: TouchTarget.min, paddingHorizontal: spacing.sm },
  left: { textAlign: 'left' },
  lines: { gap: spacing.xs },
  lineRow: { gap: spacing.sm, paddingRight: spacing.md },
  lineChip: { maxWidth: 220 },
  preview: { height: 200, borderRadius: radii.md, overflow: 'hidden' },
  piano: { height: 150, position: 'relative' },
  white: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    backgroundColor: KEYS.card,
    borderWidth: 1,
    borderColor: KEYS.textMuted,
    borderBottomLeftRadius: radii.sm,
    borderBottomRightRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: spacing.xs,
  },
  whiteText: { ...typography.caption, color: KEYS.textSecondary },
  black: {
    position: 'absolute',
    top: 0,
    height: '60%',
    backgroundColor: INK_KEYS.card,
    borderBottomLeftRadius: radii.xs,
    borderBottomRightRadius: radii.xs,
    zIndex: 2,
  },
  tool: {
    minHeight: TouchTarget.min,
    minWidth: TouchTarget.min,
    paddingHorizontal: spacing.md,
    borderRadius: radii.sm,
    flexDirection: 'row',
    gap: spacing.xs,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toolText: { ...typography.button },
  recBox: { gap: spacing.md, alignItems: 'center' },
  bpm: { ...typography.title, minWidth: 96, textAlign: 'center' },
  recBtn: {
    minHeight: TouchTarget.live,
    paddingHorizontal: spacing.xl,
    borderRadius: radii.pillFull,
    borderWidth: 1,
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: { width: 12, height: 12, borderRadius: radii.pillFull },
  recText: { ...typography.button },
  help: { ...typography.caption, textAlign: 'center' },
});
