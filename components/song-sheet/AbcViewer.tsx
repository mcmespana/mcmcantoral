/**
 * Una partitura de la canción **en grande** (`utils/abcParts.ts`): se abre
 * tocando el pentagrama en la hoja. A pantalla entera, en horizontal si se
 * gira, con **transportar** (− / +) por si se toca en otro tono y
 * **▶ Escuchar** (a 0,75×, 1×, 1,25× o 1,5×) para aprender el riff. Sin red: abcjs va
 * en línea (`utils/songSheetAbcjs.ts`) y el sonido es WebAudio
 * (`ABC_PLAY_JS`), sin soundfont.
 *
 * Con `peek` (la lupa de una partitura plegada) es un vistazo: una ficha (en
 * el iPad, centrada), solo el pentagrama y cerrar, sin escuchar ni
 * transportar; la hoja de detrás no se toca (usuario, 10/12/2026).
 */
import React, { useMemo, useState } from 'react';
import { Modal, Platform, StyleSheet, Text, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { PressableFeedback } from 'heroui-native';
import { MaterialIcons } from '@/components/ui/icons';
import { useTheme } from '@/hooks/useTheme';
import { SheetPalette, TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { abcViewerHtml } from '@/utils/abcParts';
import { ABCJS_JS } from '@/utils/songSheetAbcjs';
import { semisLabel, wrapSemis } from '@/utils/songVoicing';
import { h } from '@/utils/haptics';

export interface AbcViewerSource {
  label: string;
  abc: string;
  /** Semitonos con que se ve en la hoja (el tono de cada uno). */
  tr: number;
  /** Los acordes, en la notación de la app. */
  notation?: 'EN' | 'ES';
  /** Un vistazo (la lupa): ficha, solo el pentagrama y cerrar. */
  peek?: boolean;
}

export default function AbcViewer({
  source,
  onClose,
}: {
  source: AbcViewerSource | null;
  onClose: () => void;
}) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const styles = useMemo(() => createStyles(t), [t]);
  // Lo que se transporta aquí, encima del tono de la hoja.
  const [extra, setExtra] = useState(0);
  const [last, setLast] = useState(source);
  if (last !== source) {
    setLast(source);
    setExtra(0);
  }
  const pal = SheetPalette[t.isDark ? 'dark' : 'light'];
  const html = useMemo(
    () =>
      source
        ? abcViewerHtml({
            abc: source.abc,
            tr: wrapSemis(source.tr + extra),
            notation: source.notation,
            colors: { bg: pal.bg, text: pal.text, chord: pal.chord },
            abcjs: ABCJS_JS,
            listen: !source.peek,
          })
        : '',
    [source, extra, pal],
  );
  if (!source) return null;
  const peek = !!source.peek;
  // En una ficha de iOS (el vistazo) el margen seguro de arriba no cuenta.
  const top =
    peek && Platform.OS === 'ios' ? spacing.md : insets.top + spacing.sm;

  const step = (d: number) => {
    h.tap();
    setExtra((x) => wrapSemis(x + d));
  };

  return (
    <Modal
      visible
      animationType="slide"
      presentationStyle={peek ? 'formSheet' : 'fullScreen'}
      onRequestClose={onClose}
      supportedOrientations={['portrait', 'landscape']}
    >
      <View style={[styles.root, { backgroundColor: pal.bg }]}>
        <View style={[styles.header, { paddingTop: top }]}>
          <PressableFeedback
            onPress={() => {
              h.tap();
              onClose();
            }}
            style={styles.icon}
            accessibilityRole="button"
            accessibilityLabel="Cerrar la partitura"
          >
            <PressableFeedback.Highlight />
            <MaterialIcons name="close" size={24} color={t.text} />
          </PressableFeedback>
          <Text style={styles.title} numberOfLines={1}>
            🎼 {source.label || 'Partitura'}
          </Text>
          {!peek && (
            <>
              <PressableFeedback
                onPress={() => step(-1)}
                style={styles.icon}
                accessibilityRole="button"
                accessibilityLabel="Bajar medio tono"
              >
                <PressableFeedback.Highlight />
                <MaterialIcons name="remove" size={22} color={t.text} />
              </PressableFeedback>
              <Text
                style={styles.semis}
                accessibilityLabel={
                  extra ? `Transportada ${extra} semitonos` : 'En su tono'
                }
              >
                {semisLabel(extra) || '±0'}
              </Text>
              <PressableFeedback
                onPress={() => step(1)}
                style={styles.icon}
                accessibilityRole="button"
                accessibilityLabel="Subir medio tono"
              >
                <PressableFeedback.Highlight />
                <MaterialIcons name="add" size={22} color={t.text} />
              </PressableFeedback>
            </>
          )}
        </View>
        <View style={styles.body}>
          {Platform.OS === 'web' ? (
            // @ts-ignore — iframe solo existe en web
            <iframe
              srcDoc={html}
              title={source.label || 'Partitura'}
              style={{
                width: '100%',
                height: '100%',
                border: 'none',
                display: 'block',
                background: pal.bg,
              }}
            />
          ) : (
            <WebView
              source={{ html }}
              originWhitelist={['*']}
              // ▶ Escuchar suena con el móvil en silencio (`ABC_PLAYBACK_SESSION_JS`).
              allowsInlineMediaPlayback
              mediaPlaybackRequiresUserAction={false}
              style={{ flex: 1, backgroundColor: pal.bg }}
            />
          )}
        </View>
      </View>
    </Modal>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    root: { flex: 1 },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      paddingHorizontal: spacing.sm,
      paddingBottom: spacing.sm,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: t.separator,
    },
    icon: {
      width: TouchTarget.min,
      height: TouchTarget.min,
      borderRadius: radii.pillFull,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    title: { ...typography.title, color: t.text, flex: 1 },
    semis: {
      ...typography.button,
      color: t.textSecondary,
      minWidth: TouchTarget.min,
      textAlign: 'center',
    },
    body: { flex: 1 },
  });
