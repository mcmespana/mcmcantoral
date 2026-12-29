/**
 * «Canal alpha» en Ajustes: suscribe este dispositivo al canal `preview` de
 * EAS Update para probar las OTA antes que nadie (como el «Laboratorio Alpha»
 * de MCM App). Siempre a la vista en Ajustes (modo alpha): con él encendido,
 * Inicio enseña un indicador de versión (`AlphaBadge`) y el pie de Ajustes
 * añade «· alpha».
 *
 * La mecánica y el porqué: `services/previewChannel.ts`.
 */
import React, { useEffect, useSyncExternalStore } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { PressableFeedback } from 'heroui-native';
import { MaterialIcons } from '@/components/ui/icons';
import { useTheme } from '@/hooks/useTheme';
import {
  usePreviewChannel,
  type PreviewChannelStatus,
} from '@/contexts/PreviewChannelContext';
import type { UnsupportedReason } from '@/services/previewChannel';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { getWebStatus, subscribeWebStatus } from '@/utils/webCatalog';
import { h } from '@/utils/haptics';

const UNSUPPORTED_TEXT: Record<UnsupportedReason, string> = {
  web: 'En la web no hay canales: siempre va la última versión publicada.',
  dev: 'En desarrollo no se usan las OTA.',
  disabled: 'Esta instalación no recibe actualizaciones OTA.',
  build:
    'Esta versión de la app no permite cambiar de canal. Hace falta una build nueva.',
};

/** Qué decir tras el último cambio (null: nada). */
export function statusText(
  status: PreviewChannelStatus,
  enabled: boolean,
): string | null {
  switch (status.kind) {
    case 'idle':
      return null;
    case 'switching':
      return 'Cambiando de canal…';
    case 'ready':
      return 'Descargada. Reinicia para estrenarla.';
    case 'up-to-date':
      return enabled
        ? 'Ya tienes lo último del canal alpha.'
        : 'Ya tienes la versión de todos.';
    case 'offline':
      return 'Sin conexión: el canal ya está cambiado y se descargará al volver a abrir la app con red.';
    case 'unsupported':
      return UNSUPPORTED_TEXT[status.reason];
    case 'error':
      return `No se pudo: ${status.message}`;
  }
}

export default function PreviewChannelSettings() {
  const t = useTheme();
  const styles = createStyles(t);
  const {
    enabled,
    hydrated,
    status,
    unsupported,
    diagnostics,
    setEnabled,
    restart,
    refreshDiagnostics,
  } = usePreviewChannel();

  useEffect(() => {
    refreshDiagnostics();
  }, [refreshDiagnostics]);

  const web = useSyncExternalStore(subscribeWebStatus, getWebStatus);

  const busy = status.kind === 'switching';
  const blocked = !hydrated || busy || unsupported !== null;
  const message = unsupported
    ? UNSUPPORTED_TEXT[unsupported]
    : statusText(status, enabled);
  const now = [
    diagnostics.activeChannel ? `canal ${diagnostics.activeChannel}` : null,
    diagnostics.runtimeVersion ? `runtime ${diagnostics.runtimeVersion}` : null,
    diagnostics.updateId
      ? `update ${diagnostics.updateId.slice(0, 7)}`
      : diagnostics.isEmbeddedLaunch
        ? 'la de la tienda'
        : null,
    // De dónde salen las canciones: la web del editor (Neon) o la reserva.
    web
      ? web.ok
        ? `canciones de Neon, versión ${web.foto}`
        : 'Neon no contesta: canciones de la reserva'
      : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <View style={styles.block}>
      <Text style={styles.label}>Canal alpha</Text>
      <PressableFeedback
        onPress={() => {
          h.tap();
          void setEnabled(!enabled);
        }}
        isDisabled={blocked}
        style={[styles.row, blocked && !busy && styles.disabled]}
        accessibilityRole="switch"
        accessibilityState={{ checked: enabled, disabled: blocked }}
        accessibilityLabel="Recibir las versiones de prueba (canal alpha)"
      >
        <PressableFeedback.Highlight />
        <MaterialIcons name="science" size={22} color={t.text} />
        <Text style={styles.title}>Recibir las versiones de prueba</Text>
        {busy ? (
          <ActivityIndicator color={t.accent} />
        ) : (
          <MaterialIcons
            name={enabled ? 'toggle-on' : 'toggle-off'}
            size={40}
            color={enabled ? t.accent : t.textMuted}
          />
        )}
      </PressableFeedback>
      {message ? <Text style={styles.status}>{message}</Text> : null}
      {status.kind === 'ready' ? (
        <PressableFeedback
          onPress={() => {
            h.tap();
            void restart();
          }}
          style={styles.restart}
          accessibilityRole="button"
          accessibilityLabel="Reiniciar la app"
        >
          <PressableFeedback.Highlight />
          <MaterialIcons name="restart-alt" size={20} color={t.onAccent} />
          <Text style={styles.restartText}>Reiniciar</Text>
        </PressableFeedback>
      ) : null}
      <Text style={styles.help}>
        Llegan antes las novedades, y alguna puede fallar. Para volver, apágalo
        y reinicia.{now ? ` Ahora: ${now}.` : ''}
      </Text>
    </View>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    block: { marginBottom: spacing.lg },
    label: {
      ...typography.sectionLabel,
      color: t.textSecondary,
      marginBottom: spacing.sm,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      minHeight: TouchTarget.min,
      borderRadius: radii.md,
      overflow: 'hidden',
    },
    title: { ...typography.body, color: t.text, flex: 1 },
    disabled: { opacity: 0.45 },
    status: { ...typography.subhead, color: t.text, marginTop: spacing.xs },
    restart: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'flex-start',
      gap: spacing.sm,
      minHeight: TouchTarget.min,
      paddingHorizontal: spacing.lg,
      marginTop: spacing.sm,
      borderRadius: radii.pillFull,
      backgroundColor: t.accent,
      overflow: 'hidden',
    },
    restartText: { ...typography.button, color: t.onAccent },
    help: { ...typography.caption, color: t.textMuted, marginTop: spacing.xs },
  });
