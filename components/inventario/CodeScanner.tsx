/**
 * Escáner de códigos del inventario técnico (`13-inventario-tecnico.md` I-08,
 * F3): QR propios `MCM-…`, Code128 de las etiquetas de cable, EAN…
 *
 * - **Un código** (abrir, asignar): se cierra tras el primero que vale.
 * - **En ráfaga** (`continuous`: etiquetar un lote, alta escaneando): sigue
 *   abierto, cuenta las leídas y enseña abajo qué ha pasado con la última.
 * - Siempre hay un campo para **escribir el código**: en el ordenador (donde
 *   no se monta la cámara: el decodificador web no es fiable, ver
 *   `QrScannerModal`), con un lector USB (teclea el código y Enter) y para
 *   etiquetas rotas. Si falta la cámara o el permiso, queda solo el campo.
 *
 * `expo-camera` se carga con `require` dentro de un try/catch, como en
 * `QrScannerModal`: un binario sin el módulo enseña el campo en vez de
 * romperse. Siempre oscuro (la cámara ocupa la pantalla).
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@/components/ui/icons';
import { cleanScan } from '@/services/inventario';
import { TouchTarget, theme } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { h } from '@/utils/haptics';
import { logger } from '@/utils/logger';

export type ScanFeedback = {
  tone: 'ok' | 'warn' | 'error';
  text: string;
  close?: boolean;
};

type Props = {
  visible: boolean;
  /** «Escanear», «Etiquetar XLR 10 m»… */
  title: string;
  /** Ayuda debajo del título («quedan 8 sin etiqueta»). */
  subtitle?: string;
  /** Sigue abierto tras cada código (por defecto se cierra con el primero). */
  continuous?: boolean;
  /** El código ya limpio. Sin respuesta = bien (y se cierra si no es ráfaga). */
  onCode: (code: string) => ScanFeedback | void;
  onClose: () => void;
  /** Ya no está en pantalla (iOS: `onDismiss` del Modal). */
  onDismissed?: () => void;
};

/** El mismo código otra vez antes de esto no cuenta (la cámara lo ve 20 veces). */
const SAME_CODE_MS = 2000;
/** Lo que se deja ver el ✓ antes de cerrar. */
const CLOSE_DELAY_MS = 350;

const BARCODE_TYPES = [
  'qr',
  'code128',
  'code39',
  'code93',
  'datamatrix',
  'ean13',
  'ean8',
  'upc_a',
  'upc_e',
  'itf14',
  'codabar',
  'pdf417',
] as const;

type CameraModule = typeof import('expo-camera');
let cached: CameraModule | null | undefined;

function getCamera(): CameraModule | null {
  if (Platform.OS === 'web') return null;
  if (cached === undefined) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      cached = require('expo-camera') as CameraModule;
    } catch (e) {
      logger.warn('expo-camera no disponible en este binario', e);
      cached = null;
    }
  }
  return cached;
}

/** Siempre en oscuro: la cámara llena la pantalla. */
const t = theme(true);

export default function CodeScanner({
  visible,
  title,
  subtitle,
  continuous = false,
  onCode,
  onClose,
  onDismissed,
}: Props) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const camera = getCamera();

  const [granted, setGranted] = useState<boolean | null>(null);
  const [feedback, setFeedback] = useState<ScanFeedback | null>(null);
  const [count, setCount] = useState(0);
  const [text, setText] = useState('');

  // Al ABRIR se olvida lo de la vez anterior (patrón de React para «cambiar
  // estado cuando cambia una prop»).
  const [lastVisible, setLastVisible] = useState(visible);
  if (visible !== lastVisible) {
    setLastVisible(visible);
    if (visible) {
      setFeedback(null);
      setCount(0);
      setText('');
    }
  }

  // Solo los leen los manejadores, nunca el render.
  const lockedRef = useRef(false);
  const lastRef = useRef<{ code: string; at: number } | null>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (visible) {
      lockedRef.current = false;
      lastRef.current = null;
    }
    return () => {
      if (closeTimer.current) {
        clearTimeout(closeTimer.current);
        closeTimer.current = null;
      }
    };
  }, [visible]);

  // «Ya no estoy en pantalla»: en iOS lo da el `onDismiss` del Modal.
  const wasVisibleRef = useRef(visible);
  useEffect(() => {
    if (Platform.OS !== 'ios' && wasVisibleRef.current && !visible) {
      onDismissed?.();
    }
    wasVisibleRef.current = visible;
  }, [visible, onDismissed]);

  // Permiso al abrir (sin diálogo si ya se dio).
  useEffect(() => {
    if (!visible || !camera) return;
    let alive = true;
    (async () => {
      try {
        const current = await camera.Camera.getCameraPermissionsAsync();
        const res = current.granted
          ? current
          : await camera.Camera.requestCameraPermissionsAsync();
        if (alive) setGranted(res.granted);
      } catch (e) {
        logger.warn('No se pudo pedir permiso de cámara', e);
        if (alive) setGranted(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [visible, camera]);

  const handle = useCallback(
    (raw: string, fromCamera: boolean) => {
      if (lockedRef.current) return;
      const code = cleanScan(raw);
      if (!code) return;
      if (fromCamera) {
        const now = Date.now();
        const last = lastRef.current;
        if (last && last.code === code && now - last.at < SAME_CODE_MS) return;
        lastRef.current = { code, at: now };
      }
      const fb = onCode(code) ?? { tone: 'ok' as const, text: code };
      setFeedback(fb);
      if (fb.tone === 'ok') {
        setCount((n) => n + 1);
        h.success();
      } else if (fb.tone === 'warn') h.limit();
      else h.error();
      if (fb.close || (!continuous && fb.tone === 'ok')) {
        lockedRef.current = true;
        closeTimer.current = setTimeout(() => {
          closeTimer.current = null;
          onClose();
        }, CLOSE_DELAY_MS);
      }
    },
    [continuous, onCode, onClose],
  );

  const submit = () => {
    const value = text;
    setText('');
    handle(value, false);
  };

  const useCamera = !!camera && granted === true;
  const frameW = Math.min(width - spacing.lg * 2, 420);
  const frameH = Math.round(frameW * 0.5);
  const manualOnly = !camera || granted === false;
  const why =
    Platform.OS === 'web'
      ? 'En el ordenador: escribe el código o usa un lector USB.'
      : !camera
        ? 'Esta versión de la app no trae la cámara: escribe el código.'
        : 'Sin permiso de cámara: escribe el código (o dale permiso en Ajustes).';

  const fbColor =
    feedback?.tone === 'ok'
      ? t.success
      : feedback?.tone === 'warn'
        ? t.accentText
        : t.danger;
  const fbIcon =
    feedback?.tone === 'ok'
      ? 'check-circle'
      : feedback?.tone === 'warn'
        ? 'warning'
        : 'error';

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent={false}
      statusBarTranslucent
      onRequestClose={onClose}
      onDismiss={onDismissed}
    >
      <View style={styles.root}>
        {useCamera && camera ? (
          <>
            <camera.CameraView
              style={StyleSheet.absoluteFill}
              facing="back"
              barcodeScannerSettings={{ barcodeTypes: [...BARCODE_TYPES] }}
              onBarcodeScanned={({ data }) => handle(data, true)}
            />
            {/* Penumbra en paneles alrededor del hueco (igual en iOS y Android). */}
            <View style={StyleSheet.absoluteFill} pointerEvents="none">
              <View style={styles.dim} />
              <View style={[styles.dimRow, { height: frameH }]}>
                <View style={styles.dim} />
                <View
                  style={[
                    styles.frame,
                    { width: frameW, height: frameH },
                    feedback?.tone === 'ok' && { borderColor: t.success },
                  ]}
                >
                  <View style={styles.laser} />
                </View>
                <View style={styles.dim} />
              </View>
              <View style={styles.dim} />
            </View>
          </>
        ) : !manualOnly ? (
          <View style={styles.center}>
            <ActivityIndicator color={t.text} size="large" />
          </View>
        ) : (
          <View style={styles.center}>
            <View style={styles.bigIcon}>
              <MaterialIcons
                name="qr-code-scanner"
                size={36}
                color={t.accentText}
              />
            </View>
            <Text style={styles.why}>{why}</Text>
          </View>
        )}

        <View
          style={[styles.header, { paddingTop: insets.top + spacing.sm }]}
          pointerEvents="box-none"
        >
          <View style={styles.headerText}>
            <Text style={styles.title} numberOfLines={2}>
              {title}
            </Text>
            {subtitle ? (
              <Text style={styles.subtitle} numberOfLines={2}>
                {subtitle}
              </Text>
            ) : null}
          </View>
          <Pressable
            onPress={() => {
              h.tap();
              onClose();
            }}
            style={({ pressed }) => [styles.close, pressed && styles.pressed]}
            hitSlop={spacing.sm}
            accessibilityRole="button"
            accessibilityLabel="Cerrar el escáner"
          >
            <MaterialIcons name="close" size={26} color={t.text} />
          </Pressable>
        </View>

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.bottomWrap}
          pointerEvents="box-none"
        >
          <View
            style={[
              styles.bottom,
              { paddingBottom: insets.bottom + spacing.md },
            ]}
          >
            {feedback ? (
              <View
                style={styles.feedback}
                accessibilityLiveRegion="polite"
                accessibilityRole="alert"
              >
                <MaterialIcons name={fbIcon} size={22} color={fbColor} />
                <Text
                  style={[styles.feedbackText, { color: fbColor }]}
                  numberOfLines={2}
                >
                  {feedback.text}
                </Text>
              </View>
            ) : useCamera ? (
              <Text style={styles.hint}>
                Apunta a la etiqueta: se lee sola.
              </Text>
            ) : null}
            {continuous && count > 0 ? (
              <Text style={styles.count}>
                {count === 1 ? '1 leída' : `${count} leídas`}
              </Text>
            ) : null}
            <View style={styles.manual}>
              <TextInput
                value={text}
                onChangeText={setText}
                onSubmitEditing={submit}
                submitBehavior="submit"
                placeholder="Escribir el código"
                placeholderTextColor={t.textMuted}
                autoCapitalize="characters"
                autoCorrect={false}
                autoFocus={visible && (Platform.OS === 'web' || manualOnly)}
                returnKeyType="done"
                style={styles.input}
                accessibilityLabel="Escribir el código"
              />
              <Pressable
                onPress={submit}
                disabled={!text.trim()}
                style={({ pressed }) => [
                  styles.go,
                  !text.trim() && styles.goOff,
                  pressed && styles.pressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Usar este código"
              >
                <MaterialIcons
                  name="arrow-forward"
                  size={24}
                  color={text.trim() ? t.onAccent : t.textMuted}
                />
              </Pressable>
            </View>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: t.background },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    gap: spacing.md,
  },
  bigIcon: {
    width: TouchTarget.live + spacing.md,
    height: TouchTarget.live + spacing.md,
    borderRadius: radii.pillFull,
    backgroundColor: t.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  why: { ...typography.body, color: t.textSecondary, textAlign: 'center' },
  dim: { flex: 1, backgroundColor: t.overlay },
  dimRow: { flexDirection: 'row' },
  frame: {
    borderWidth: 3,
    borderColor: t.text,
    borderRadius: radii.md,
    justifyContent: 'center',
  },
  laser: {
    height: 2,
    marginHorizontal: spacing.md,
    backgroundColor: t.danger,
    opacity: 0.8,
  },
  header: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.sm,
  },
  headerText: { flex: 1, gap: spacing.xs, paddingTop: spacing.xs },
  title: { ...typography.h3, color: t.text },
  subtitle: { ...typography.subhead, color: t.textSecondary },
  close: {
    width: TouchTarget.min,
    height: TouchTarget.min,
    borderRadius: radii.pillFull,
    backgroundColor: t.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.7 },
  bottomWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
  },
  bottom: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    gap: spacing.sm,
    backgroundColor: t.background,
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
  },
  feedback: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: TouchTarget.min,
  },
  feedbackText: { ...typography.title, flex: 1 },
  hint: { ...typography.subhead, color: t.textSecondary },
  count: {
    ...typography.caption,
    color: t.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  manual: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
  input: {
    ...typography.body,
    flex: 1,
    minHeight: TouchTarget.live,
    paddingHorizontal: spacing.md,
    borderRadius: radii.md,
    backgroundColor: t.cardRaised,
    color: t.text,
  },
  go: {
    width: TouchTarget.live,
    height: TouchTarget.live,
    borderRadius: radii.md,
    backgroundColor: t.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  goOff: { backgroundColor: t.card },
});
