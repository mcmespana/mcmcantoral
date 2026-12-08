/**
 * Sacar un informe del montaje para mandarlo por WhatsApp (o donde sea): un
 * PDF en A4 que se lee bien en el móvil y se puede imprimir; o el material en
 * CSV para la hoja de cálculo del año que viene.
 */
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import BottomSheet from '@/components/BottomSheet';
import SheetScroll from '@/components/ui/SheetScroll';
import { MaterialIcons } from '@/components/ui/icons';
import { useTheme } from '@/hooks/useTheme';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import {
  buildReportHtml,
  materialToCsv,
  reportFileName,
  reportOptions,
  reportTitle,
  type Montaje,
  type MontajeMeta,
  type ReportKind,
} from '@/services/montaje';
import { sharePdf, shareCsv } from '@/utils/montajeShare';
import { h } from '@/utils/haptics';
import { logger } from '@/utils/logger';

const ICON: Record<
  ReportKind | 'csv',
  React.ComponentProps<typeof MaterialIcons>['name']
> = {
  resumen: 'summarize',
  falta: 'pending-actions',
  material: 'checklist',
  equipos: 'groups',
  csv: 'table-chart',
};

export default function ReportSheet({
  visible,
  onClose,
  meta,
  montaje,
}: {
  visible: boolean;
  onClose: () => void;
  meta: Pick<MontajeMeta, 'title' | 'date' | 'place'>;
  montaje: Montaje;
}) {
  const t = useTheme();
  const styles = createStyles(t);
  const [busy, setBusy] = useState<ReportKind | 'csv' | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = async (kind: ReportKind | 'csv') => {
    if (busy) return;
    h.tap();
    setBusy(kind);
    setError(null);
    try {
      if (kind === 'csv') {
        await shareCsv(
          materialToCsv(montaje),
          `Material · ${meta.title}`.replace(/[^\p{L}\p{N}\-_ ·]/gu, ''),
        );
      } else {
        const ok = await sharePdf(
          buildReportHtml(meta, montaje, kind, new Date()),
          reportFileName(kind, montaje.phase, meta.title),
          reportTitle(kind, montaje.phase),
        );
        if (!ok) {
          setError(
            'El navegador ha bloqueado la ventana: permite las ventanas emergentes y vuelve a probar.',
          );
          return;
        }
      }
      onClose();
    } catch (e) {
      logger.warn('[montaje] no se pudo sacar el informe', e);
      h.error();
      setError('No se ha podido sacar el informe. Vuelve a probar.');
    } finally {
      setBusy(null);
    }
  };

  const row = (
    kind: ReportKind | 'csv',
    title: string,
    hint: string,
    first = false,
  ) => (
    <Pressable
      key={kind}
      onPress={() => void run(kind)}
      disabled={!!busy}
      style={({ pressed }) => [
        styles.row,
        !first && styles.rowSep,
        pressed && styles.pressed,
        busy && busy !== kind && styles.dim,
      ]}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${hint}`}
      accessibilityState={{ busy: busy === kind, disabled: !!busy }}
    >
      <View style={styles.icon}>
        <MaterialIcons name={ICON[kind]} size={24} color={t.accentText} />
      </View>
      <View style={styles.flex}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.hint}>{hint}</Text>
      </View>
      {busy === kind ? (
        <ActivityIndicator color={t.accentText} />
      ) : (
        <MaterialIcons
          name={kind === 'csv' ? 'download' : 'ios-share'}
          size={22}
          color={t.textMuted}
        />
      )}
    </Pressable>
  );

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title="Compartir un informe"
    >
      <SheetScroll contentContainerStyle={styles.content}>
        <Text style={styles.lead}>
          En PDF, para mandarlo al grupo por WhatsApp o imprimirlo.
        </Text>
        <View style={styles.card}>
          {reportOptions(montaje.phase).map((o, i) =>
            row(o.kind, o.title, o.hint, i === 0),
          )}
        </View>
        <View style={styles.card}>
          {row(
            'csv',
            'Material en CSV',
            'Para la hoja de cálculo o para importarlo el año que viene',
            true,
          )}
        </View>
        {error ? (
          <Text style={styles.error} accessibilityLiveRegion="polite">
            {error}
          </Text>
        ) : null}
      </SheetScroll>
    </BottomSheet>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    content: { gap: spacing.md, paddingBottom: spacing.md },
    lead: { ...typography.subhead, color: t.textSecondary },
    card: {
      backgroundColor: t.cardRaised,
      borderRadius: radii.lg,
      paddingHorizontal: spacing.md,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      minHeight: TouchTarget.live + spacing.sm,
      paddingVertical: spacing.sm,
    },
    rowSep: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: t.separator,
    },
    icon: {
      width: 40,
      height: 40,
      borderRadius: radii.md,
      backgroundColor: t.accentSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    flex: { flex: 1 },
    title: { ...typography.title, color: t.text },
    hint: { ...typography.caption, color: t.textSecondary },
    error: { ...typography.caption, color: t.danger },
    pressed: { opacity: 0.7 },
    dim: { opacity: 0.45 },
  });
