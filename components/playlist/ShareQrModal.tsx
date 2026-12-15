/**
 * Modal de QR para compartir una playlist o sesión de coro. Soporta dos modos:
 *
 *  - **En la nube** (`url` + `code`): enlace universal
 *    https://mcm.expo.app/playlist?p=XXXX (o /coro?c=XXXX). El receptor
 *    descarga la playlist de Firebase → requiere internet.
 *  - **Sin conexión** (`offlineUrl`): enlace mcmapp://playlist?d=<payload> con
 *    la playlist entera embebida. El receptor (con la app cacheada) la abre sin
 *    internet escaneando con la cámara normal.
 *
 * Si se pasan ambos, muestra un toggle para alternar entre los dos QR.
 */
import { radii } from '@/constants/uiStyles';
import React, { useMemo, useState } from 'react';
import {
  Modal,
  View,
  Text,
  StyleSheet,
  Pressable,
  TouchableWithoutFeedback,
} from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import * as Clipboard from 'expo-clipboard';
import { MaterialIcons } from '@/components/ui/icons';
import { useColorScheme } from '@/hooks/useColorScheme';
import { h } from '@/utils/haptics';
import brand from '@/constants/colors';
import typography from '@/constants/typography';
import spacing from '@/constants/spacing';
import SegmentedControl from '@/components/ui/SegmentedControl';
import { useListVocab } from '@/hooks/useListVocab';
import {
  createDialogStyles,
  dialogRoles,
} from '@/components/playlist/dialogStyles';

interface Props {
  visible: boolean;
  title: string;
  /** Enlace universal "en la nube" (requiere internet en el receptor). */
  url?: string;
  /** Código de 4 dígitos, mostrado en grande bajo el QR (modo nube). */
  code?: string;
  /** Enlace offline mcmapp://playlist?d=... con la playlist embebida. */
  offlineUrl?: string;
  /** Modo inicial cuando ambos están disponibles. Por defecto 'online'. */
  defaultMode?: 'online' | 'offline';
  /**
   * Si se pasa, la pestaña "con código" sigue disponible aunque todavía no
   * haya `url`: muestra una invitación a subir la playlist a la nube.
   */
  onRequestUpload?: () => void;
  onClose: () => void;
}

const MODE_OPTIONS: { value: 'online' | 'offline'; label: string }[] = [
  { value: 'online', label: 'Con código' },
  { value: 'offline', label: 'Sin conexión' },
];

const ShareQrModal: React.FC<Props> = ({
  visible,
  title,
  url,
  code,
  offlineUrl,
  defaultMode = 'online',
  onRequestUpload,
  onClose,
}) => {
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';
  const styles = useMemo(() => createStyles(isDark), [isDark]);
  const t = dialogRoles(isDark);
  const v = useListVocab();
  const [copied, setCopied] = useState<'link' | 'code' | null>(null);

  const hasOnline = !!url;
  const hasOffline = !!offlineUrl;
  // La pestaña "con código" se puede elegir si ya hay enlace o si podemos
  // ofrecer subir la playlist en el momento.
  const onlineSelectable = hasOnline || !!onRequestUpload;
  const [mode, setMode] = useState<'online' | 'offline'>(
    defaultMode === 'offline' && hasOffline ? 'offline' : 'online',
  );

  // Al ABRIR se vuelve a la pestaña por defecto y se olvida el "¡copiado!" de
  // la vez anterior. Se ajusta durante el render (el patrón que documenta React
  // para "cambiar estado cuando cambia una prop") en vez de con un efecto, así
  // el modal no llega a pintarse un instante con la pestaña anterior.
  const [lastVisible, setLastVisible] = useState(visible);
  if (visible !== lastVisible) {
    setLastVisible(visible);
    if (visible) {
      setCopied(null);
      setMode(defaultMode === 'offline' && hasOffline ? 'offline' : 'online');
    }
  }

  // Modo efectivo: si solo hay uno disponible, ignoramos el toggle.
  const effectiveMode: 'online' | 'offline' = !onlineSelectable
    ? 'offline'
    : !hasOffline
      ? 'online'
      : mode;
  // En la pestaña online sin enlace todavía, invitamos a subir.
  const showUploadPrompt = effectiveMode === 'online' && !hasOnline;
  const showTabs = hasOffline && onlineSelectable;
  const activeUrl = (effectiveMode === 'offline' ? offlineUrl : url) ?? '';

  const switchMode = (next: 'online' | 'offline') => {
    h.tap();
    setMode(next);
    setCopied(null);
  };

  const copy = (what: 'link' | 'code') => {
    h.tap();
    void Clipboard.setStringAsync(what === 'link' ? activeUrl : (code ?? ''));
    setCopied(what);
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.backdrop}>
          <TouchableWithoutFeedback>
            <View style={styles.card}>
              <Text style={styles.title}>{title}</Text>

              {showTabs ? (
                <SegmentedControl
                  options={MODE_OPTIONS}
                  value={effectiveMode}
                  onChange={switchMode}
                  haptic={false}
                  style={styles.toggle}
                  accessibilityLabel="Cómo compartir"
                />
              ) : null}

              {showUploadPrompt ? null : (
                <Text style={styles.subtitle}>
                  {effectiveMode === 'offline'
                    ? `Escanéalo con la cámara: ${v.theOne} se abre en la app sin internet.`
                    : 'Escanéalo con la cámara. Se abre en la app o, si no la tiene, en el navegador.'}
                </Text>
              )}

              {showUploadPrompt ? (
                <View style={styles.uploadPrompt}>
                  <MaterialIcons
                    name="cloud-upload"
                    size={48}
                    color={t.accentText}
                  />
                  <Text style={styles.uploadPromptText}>
                    Para tener código, {v.theOne} tiene que estar en la nube.
                  </Text>
                </View>
              ) : (
                <>
                  <View style={styles.qrWrap}>
                    <QRCode
                      value={activeUrl}
                      size={200}
                      backgroundColor={brand.white}
                    />
                  </View>

                  {effectiveMode === 'online' && code ? (
                    <>
                      <Text style={styles.codeLabel}>
                        O el código, en «Tengo un código»
                      </Text>
                      <Text
                        style={styles.code}
                        accessibilityLabel={`Código ${code.split('').join(' ')}`}
                      >
                        {code}
                      </Text>
                    </>
                  ) : (
                    <View style={styles.codeSpacer} />
                  )}
                </>
              )}

              <View style={styles.buttons}>
                {showUploadPrompt ? (
                  <Pressable
                    onPress={() => {
                      h.tap();
                      onRequestUpload?.();
                    }}
                    style={({ pressed }) => [
                      styles.btn,
                      styles.btnPrimary,
                      pressed && styles.btnPressed,
                    ]}
                    accessibilityRole="button"
                  >
                    <MaterialIcons
                      name="cloud-upload"
                      size={18}
                      color={t.onAccent}
                    />
                    <Text style={styles.btnPrimaryText}>
                      Subir y crear código
                    </Text>
                  </Pressable>
                ) : (
                  <>
                    <Pressable
                      onPress={() => copy('link')}
                      style={({ pressed }) => [
                        styles.btn,
                        styles.btnPrimary,
                        pressed && styles.btnPressed,
                      ]}
                      accessibilityRole="button"
                    >
                      <MaterialIcons
                        name={copied === 'link' ? 'check' : 'link'}
                        size={18}
                        color={t.onAccent}
                      />
                      <Text style={styles.btnPrimaryText}>
                        {copied === 'link' ? 'Enlace copiado' : 'Copiar enlace'}
                      </Text>
                    </Pressable>
                    {effectiveMode === 'online' && code ? (
                      <Pressable
                        onPress={() => copy('code')}
                        style={({ pressed }) => [
                          styles.btn,
                          styles.btnSecondary,
                          pressed && styles.btnPressed,
                        ]}
                        accessibilityRole="button"
                      >
                        <Text style={styles.btnSecondaryText}>
                          {copied === 'code'
                            ? 'Código copiado'
                            : 'Copiar código'}
                        </Text>
                      </Pressable>
                    ) : null}
                  </>
                )}
                <Pressable
                  onPress={onClose}
                  style={({ pressed }) => [
                    styles.btn,
                    styles.btnSecondary,
                    pressed && styles.btnPressed,
                  ]}
                  accessibilityRole="button"
                >
                  <Text style={styles.btnSecondaryText}>Cerrar</Text>
                </Pressable>
              </View>
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
};

const createStyles = (isDark: boolean) => {
  const d = createDialogStyles(isDark);
  const t = dialogRoles(isDark);
  return {
    ...d,
    ...StyleSheet.create({
      card: { ...d.card, maxWidth: 360, alignItems: 'center' },
      title: { ...d.title, textAlign: 'center', alignSelf: 'stretch' },
      subtitle: {
        ...typography.footnote,
        lineHeight: 17,
        color: t.textSecondary,
        textAlign: 'center',
        marginTop: spacing.sm,
        marginBottom: spacing.md - 2,
      },
      toggle: { alignSelf: 'stretch', marginTop: spacing.md - 4 },
      // Marco blanco siempre: los lectores QR necesitan contraste.
      qrWrap: {
        backgroundColor: brand.white,
        padding: spacing.md - 2,
        borderRadius: radii.lg,
      },
      uploadPrompt: {
        height: 228,
        alignItems: 'center',
        justifyContent: 'center',
        gap: spacing.md - 4,
        paddingHorizontal: spacing.md,
      },
      uploadPromptText: {
        ...typography.subhead,
        fontWeight: '600',
        color: t.textSecondary,
        textAlign: 'center',
      },
      codeSpacer: { height: spacing.lg },
      codeLabel: {
        ...typography.footnote,
        color: t.textSecondary,
        marginTop: spacing.md - 4,
      },
      code: {
        ...typography.h1,
        fontWeight: '800',
        letterSpacing: 8,
        // El tracking deja aire a la derecha: se compensa para centrar.
        marginRight: -8,
        color: t.accentText,
        marginBottom: spacing.md - 2,
        fontVariant: ['tabular-nums'],
      },
      buttons: { alignSelf: 'stretch', gap: spacing.sm },
      btn: { ...d.btn, flex: 0 },
    }),
  };
};

export default ShareQrModal;
