/**
 * Una partitura de la canción **en grande** (`utils/abcParts.ts`): se abre
 * tocando el pentagrama en la hoja o con la lupa de una plegada (antes la
 * lupa era un vistazo sin sonido; ahora es lo mismo, para poder oírla;
 * usuario, 12/12/2026). A pantalla entera, en horizontal si se
 * gira, con **▶ Escuchar** (a 0,75×, 1×, 1,25× o 1,5×) para aprender el
 * riff y, a su lado, **−½ / tono / +½** (usuario, 16/12/2026): si en un
 * ensayo se ve que está en otro tono, se mueve aquí y se queda así en este
 * aparato (`hooks/useAbcShifts.ts`; la hoja la pinta igual al cerrar). El
 * admin puede guardarla así en el cantoral, para todos. Sin red: abcjs va en
 * línea (`utils/songSheetAbcjs.ts`) y el sonido es WebAudio (`ABC_PLAY_JS`),
 * sin soundfont.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Modal, Platform, StyleSheet, Text, View } from 'react-native';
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
  /** Su posición entre las partituras de la canción. */
  index?: number;
  /** Semitonos con que se ve en la hoja (el tono de cada uno), sin `shift`. */
  tr: number;
  /** Lo que ya lleva transportado en este aparato (`useAbcShifts`). */
  shift?: number;
  /** Los acordes, en la notación de la app. */
  notation?: 'EN' | 'ES';
}

/** `{type:'abc-tr', shift}` de la página (`ABC_TONE_JS`) → los semitonos. */
function pageShift(raw: unknown): number | null {
  try {
    const d = typeof raw === 'string' ? JSON.parse(raw) : null;
    return d?.type === 'abc-tr' && typeof d.shift === 'number'
      ? wrapSemis(d.shift)
      : null;
  } catch {
    return null;
  }
}

export default function AbcViewer({
  source,
  onClose,
  onSave,
}: {
  source: AbcViewerSource | null;
  /** Al cerrar, con lo transportado aquí (para guardarlo en el aparato). */
  onClose: (shift: number) => void;
  /** Admin: guardarla en el cantoral así transportada. */
  onSave?: (shift: number) => void;
}) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const styles = useMemo(() => createStyles(t), [t]);
  // Lo transportado aquí (lo dicen −½ / +½ desde la página).
  const [extra, setExtra] = useState(source?.shift ?? 0);
  const [last, setLast] = useState(source);
  if (last !== source) {
    setLast(source);
    setExtra(source?.shift ?? 0);
  }
  const pal = SheetPalette[t.isDark ? 'dark' : 'light'];
  // Se carga UNA vez por partitura: −½ / +½ la repintan por dentro.
  const html = useMemo(
    () =>
      source
        ? abcViewerHtml({
            abc: source.abc,
            tr: source.tr,
            shift: source.shift ?? 0,
            notation: source.notation,
            colors: { bg: pal.bg, text: pal.text, chord: pal.chord },
            abcjs: ABCJS_JS,
          })
        : '',
    [source, pal],
  );
  const frameRef = useRef<HTMLIFrameElement | null>(null);
  const onPage = (raw: unknown) => {
    const n = pageShift(raw);
    if (n === null) return;
    h.tap();
    setExtra(n);
  };
  const open = !!source;
  useEffect(() => {
    if (Platform.OS !== 'web' || !open) return;
    const fn = (ev: MessageEvent) => {
      if (ev.source !== frameRef.current?.contentWindow) return;
      const n = pageShift(ev.data);
      if (n === null) return;
      h.tap();
      setExtra(n);
    };
    window.addEventListener('message', fn);
    return () => window.removeEventListener('message', fn);
  }, [open]);
  if (!source) return null;
  const top = insets.top + spacing.sm;
  const close = () => {
    h.tap();
    onClose(extra);
  };
  const save = () => {
    if (!onSave || !extra) return;
    const n = Math.abs(extra);
    const what = `${extra > 0 ? 'subida' : 'bajada'} ${n} ${
      n === 1 ? 'semitono' : 'semitonos'
    }`;
    const name = source.label ? `«${source.label}»` : 'la partitura';
    const go = () => {
      h.formSuccess();
      onSave(extra);
    };
    const msg = `${name[0].toUpperCase()}${name.slice(1)} se guarda ${what}, para todos: se reescriben su armadura, sus notas y sus acordes.`;
    if (Platform.OS === 'web') {
      if (window.confirm(`Guardar en el cantoral\n\n${msg}`)) go();
      return;
    }
    Alert.alert('Guardar en el cantoral', msg, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Guardar', onPress: go },
    ]);
  };

  return (
    <Modal
      visible
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={close}
      supportedOrientations={['portrait', 'landscape']}
    >
      <View style={[styles.root, { backgroundColor: pal.bg }]}>
        <View style={[styles.header, { paddingTop: top }]}>
          <PressableFeedback
            onPress={close}
            style={styles.icon}
            accessibilityRole="button"
            accessibilityLabel="Cerrar la partitura"
          >
            <PressableFeedback.Highlight />
            <MaterialIcons name="close" size={24} color={t.text} />
          </PressableFeedback>
          <View style={styles.titles}>
            <Text style={styles.title} numberOfLines={1}>
              {source.label || 'Partitura'}
            </Text>
            {extra ? (
              <Text style={styles.semis} numberOfLines={1}>
                {`Tono ${semisLabel(extra)} en este aparato`}
              </Text>
            ) : null}
          </View>
          {onSave && extra ? (
            <PressableFeedback
              onPress={save}
              style={styles.save}
              accessibilityRole="button"
              accessibilityLabel="Guardar así en el cantoral, para todos"
            >
              <PressableFeedback.Highlight />
              <Text style={styles.saveText}>Guardar</Text>
            </PressableFeedback>
          ) : null}
        </View>
        <View style={styles.body}>
          {Platform.OS === 'web' ? (
            // @ts-ignore — iframe solo existe en web
            <iframe
              ref={frameRef}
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
              onMessage={(e) => onPage(e.nativeEvent.data)}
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
    titles: { flex: 1 },
    title: { ...typography.title, color: t.text },
    semis: { ...typography.caption, color: t.accentText },
    save: {
      minHeight: TouchTarget.min,
      paddingHorizontal: spacing.md,
      borderRadius: radii.pillFull,
      backgroundColor: t.accent,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    saveText: { ...typography.button, color: t.onAccent },
    body: { flex: 1 },
  });
