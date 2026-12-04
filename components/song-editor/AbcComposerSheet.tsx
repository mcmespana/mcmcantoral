/**
 * «🎼 Partitura» en el editor de canciones (cola 4d): escribir lo que toca un
 * instrumento —la intro del violín, el riff de la trompeta— sin saber ABC,
 * y meterlo en el `.cho` como `{start_of_abc: Trompeta · Intro}`. Al guardar
 * la canción, la ve todo el mundo (y en un directo, quien dirige la manda ya
 * con la canción).
 *
 * Dos maneras, con la partitura pintada encima mientras se escribe (y ▶ para
 * oírla):
 *  - 🎹 **Teclado**: eliges la duración y tocas las teclas
 *    (`utils/abcCompose.ts`, con la armadura de la canción).
 *  - 🎤 **Grabar**: lo tarareas o lo tocas a un tempo y sale escrito
 *    (`hooks/useAbcRecorder.ts` + `utils/abcFromPitch.ts`). Se revisa con el
 *    teclado (⌫) o en Texto.
 */
import React, { useMemo, useState } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { PressableFeedback } from 'heroui-native';
import BottomSheet from '@/components/BottomSheet';
import AppPrimaryButton from '@/components/ui/AppPrimaryButton';
import { MaterialIcons } from '@/components/ui/icons';
import { themeColors } from '@/constants/colors';
import { TouchTarget } from '@/constants/theme';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { radii } from '@/constants/uiStyles';
import { useColorScheme } from '@/hooks/useColorScheme';
import { useAbcRecorder } from '@/hooks/useAbcRecorder';
import { abcFromPitch } from '@/utils/abcFromPitch';
import {
  appendBar,
  appendNote,
  finishAbc,
  hasMusic,
  newAbc,
  replaceMusic,
  undoLast,
} from '@/utils/abcCompose';
import { abcViewerHtml } from '@/utils/abcParts';
import { ABCJS_JS } from '@/utils/songSheetAbcjs';
import { h } from '@/utils/haptics';

const INSTRUMENTS = [
  'Violín',
  'Trompeta',
  'Flauta',
  'Saxo',
  'Piano',
  'Guitarra',
  'Voz',
];
const PLACES = [
  { v: 'intro', label: 'Intro' },
  { v: 'outro', label: 'Final' },
] as const;
const DURATIONS = [
  { v: 1 / 16, label: '𝅘𝅥𝅯', name: 'Semicorchea' },
  { v: 1 / 8, label: '♪', name: 'Corchea' },
  { v: 1 / 4, label: '♩', name: 'Negra' },
  { v: 3 / 8, label: '♩.', name: 'Negra con puntillo' },
  { v: 1 / 2, label: '𝅗𝅥', name: 'Blanca' },
  { v: 1, label: '𝅝', name: 'Redonda' },
];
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
  place: 'intro' | 'outro';
}

interface Props {
  visible: boolean;
  onClose: () => void;
  /** Tono de la canción (para la armadura). */
  songKey?: string;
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

function Body({ songKey, onDone }: Props) {
  const isDark = useColorScheme() === 'dark';
  const theme = themeColors(isDark);
  const [inst, setInst] = useState('Trompeta');
  const [place, setPlace] = useState<'intro' | 'outro'>('intro');
  const [mode, setMode] = useState<'keys' | 'rec'>('keys');
  const [src, setSrc] = useState(() => newAbc(songKey));
  const [dur, setDur] = useState(1 / 8);
  const [oct, setOct] = useState(0);
  const [bpm, setBpm] = useState(90);
  const [note, setNote] = useState('');
  const rec = useAbcRecorder();

  const html = useMemo(
    () =>
      abcViewerHtml({
        abc: hasMusic(src) ? finishAbc(src) : `${src}x8 |]`,
        tr: 0,
        colors: {
          bg: theme.backgroundSunken,
          text: theme.text,
          chord: theme.link,
        },
        abcjs: ABCJS_JS,
      }),
    [src, theme],
  );

  const key = (midi: number) => {
    h.tap();
    setSrc((s) => appendNote(s, midi, dur));
  };
  const toggleRec = () => {
    if (rec.status === 'recording') {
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
      setNote('Escrito. Revísalo con el teclado (⌫) o en Texto.');
      setMode('keys');
    } else {
      h.tap();
      setNote('');
      void rec.start();
    }
  };

  const chip = (on: boolean) => [
    styles.chip,
    { backgroundColor: on ? theme.link : theme.backgroundSunken },
  ];
  const chipText = (on: boolean) => [
    styles.chipText,
    { color: on ? theme.background : theme.text },
  ];

  const first = 60 + 12 * oct;
  const whites: number[] = [];
  const blacks: { midi: number; at: number }[] = [];
  for (let m = first; m < first + 12; m++) {
    if (BLACK.includes(m % 12)) blacks.push({ midi: m, at: whites.length });
    else whites.push(m);
  }

  return (
    <View style={styles.root}>
      <View style={styles.row}>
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
      <View style={styles.row}>
        {PLACES.map((p) => (
          <PressableFeedback
            key={p.v}
            onPress={() => setPlace(p.v)}
            style={chip(place === p.v)}
            accessibilityRole="button"
            accessibilityState={{ selected: place === p.v }}
          >
            <Text style={chipText(place === p.v)}>{p.label}</Text>
          </PressableFeedback>
        ))}
      </View>

      <View
        style={[styles.preview, { backgroundColor: theme.backgroundSunken }]}
      >
        {Platform.OS === 'web' ? (
          // @ts-ignore — iframe solo existe en web
          <iframe
            srcDoc={html}
            title="Vista previa de la partitura"
            style={{ width: '100%', height: '100%', border: 'none' }}
          />
        ) : (
          <WebView
            source={{ html }}
            originWhitelist={['*']}
            style={{ flex: 1, backgroundColor: theme.backgroundSunken }}
          />
        )}
      </View>

      <View style={styles.row}>
        <PressableFeedback
          onPress={() => setMode('keys')}
          style={chip(mode === 'keys')}
          accessibilityRole="button"
        >
          <Text style={chipText(mode === 'keys')}>🎹 Teclado</Text>
        </PressableFeedback>
        <PressableFeedback
          onPress={() => setMode('rec')}
          style={chip(mode === 'rec')}
          accessibilityRole="button"
        >
          <Text style={chipText(mode === 'rec')}>🎤 Grabar</Text>
        </PressableFeedback>
      </View>

      {mode === 'keys' ? (
        <>
          <View style={styles.row}>
            {DURATIONS.map((d) => (
              <PressableFeedback
                key={d.name}
                onPress={() => setDur(d.v)}
                style={[chip(dur === d.v), styles.dur]}
                accessibilityRole="button"
                accessibilityLabel={d.name}
                accessibilityState={{ selected: dur === d.v }}
              >
                <Text style={[chipText(dur === d.v), styles.durText]}>
                  {d.label}
                </Text>
              </PressableFeedback>
            ))}
          </View>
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
              disabled={rec.status === 'recording'}
            />
            <Text style={[styles.bpm, { color: theme.text }]}>♩ = {bpm}</Text>
            <Tool
              icon="add"
              onPress={() => setBpm((b) => Math.min(180, b + 5))}
              a11y="Más rápido"
              disabled={rec.status === 'recording'}
            />
          </View>
          <PressableFeedback
            onPress={toggleRec}
            style={[
              styles.recBtn,
              {
                backgroundColor:
                  rec.status === 'recording' ? '#C62828' : theme.link,
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel={
              rec.status === 'recording' ? 'Parar y escribir' : 'Grabar'
            }
          >
            <MaterialIcons
              name={rec.status === 'recording' ? 'stop' : 'mic'}
              size={28}
              color="#fff"
            />
            <Text style={styles.recText}>
              {rec.status === 'recording' ? 'Parar y escribir' : 'Grabar'}
            </Text>
          </PressableFeedback>
          <Text style={[styles.help, { color: theme.textSecondary }]}>
            {rec.status === 'recording'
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
        <Text style={[styles.help, { color: theme.textSecondary }]}>
          {note}
        </Text>
      ) : null}

      <AppPrimaryButton
        label="Poner en la canción"
        onPress={() => {
          h.select();
          onDone({
            label: `${inst} · ${place === 'intro' ? 'Intro' : 'Final'}`,
            abc: finishAbc(src),
            place,
          });
        }}
        disabled={!hasMusic(src) || rec.status === 'recording'}
        color={theme.link}
      />
    </View>
  );
}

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
  const theme = themeColors(useColorScheme() === 'dark');
  return (
    <PressableFeedback
      onPress={() => {
        h.tap();
        onPress();
      }}
      isDisabled={disabled}
      style={[
        styles.tool,
        {
          backgroundColor: theme.backgroundSunken,
          opacity: disabled ? 0.4 : 1,
        },
      ]}
      accessibilityRole="button"
      accessibilityLabel={a11y ?? label}
      accessibilityState={{ disabled: !!disabled }}
    >
      {icon ? <MaterialIcons name={icon} size={18} color={theme.text} /> : null}
      {label ? (
        <Text style={[styles.toolText, { color: theme.text }]}>{label}</Text>
      ) : null}
    </PressableFeedback>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.md, paddingBottom: spacing.md },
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
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipText: { ...typography.button },
  dur: { minWidth: TouchTarget.min, paddingHorizontal: spacing.sm },
  durText: { fontSize: 20, lineHeight: 26 },
  preview: { height: 200, borderRadius: radii.md, overflow: 'hidden' },
  piano: { height: 150, position: 'relative' },
  white: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#9A9A9A',
    borderBottomLeftRadius: radii.sm,
    borderBottomRightRadius: radii.sm,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: spacing.xs,
  },
  whiteText: { ...typography.caption, color: '#555555' },
  black: {
    position: 'absolute',
    top: 0,
    height: '60%',
    backgroundColor: '#1F1F1F',
    borderBottomLeftRadius: 4,
    borderBottomRightRadius: 4,
    zIndex: 2,
  },
  tool: {
    minHeight: TouchTarget.min,
    minWidth: TouchTarget.min,
    paddingHorizontal: spacing.md,
    borderRadius: radii.md,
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
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recText: { ...typography.button, color: '#FFFFFF' },
  help: { ...typography.caption, textAlign: 'center' },
});
