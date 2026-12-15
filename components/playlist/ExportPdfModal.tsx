/**
 * Modal de configuración antes de exportar la playlist como PDF.
 *
 * El usuario decide:
 *   - Nombre de la playlist (cabecera del PDF)
 *   - La fecha que sale impresa en la portada (texto libre; vacío = sin fecha)
 *   - Si quiere una canción por página (page-break-after)
 *   - Si quiere mostrar los acordes o sólo la letra
 *   - Tamaño base de la letra
 *
 * Independientemente de "salto por canción", el HTML aplica
 * `break-inside: avoid` a cada canción, así que si caben enteras en una
 * página no se parten; si una canción es más larga que A4, el motor de
 * impresión la parte por filas (sin perder cabecera).
 *
 * Los interruptores son el `Switch` del sistema: el de heroui-native se
 * pintaba invisible dentro de este Modal RN (estilos Tailwind sin resolver).
 */
import React, { useState, useMemo } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  View,
  Text,
  StyleSheet,
  Pressable,
  Switch,
  TouchableWithoutFeedback,
  Platform,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import AppTextField from '@/components/ui/AppTextField';
import { useColorScheme } from '@/hooks/useColorScheme';
import { useListVocab } from '@/hooks/useListVocab';
import { h } from '@/utils/haptics';
import typography from '@/constants/typography';
import spacing from '@/constants/spacing';
import { TouchTarget } from '@/constants/theme';
import SegmentedControl from '@/components/ui/SegmentedControl';
import {
  createDialogStyles,
  dialogRoles,
  onAccentInk,
} from '@/components/playlist/dialogStyles';

export interface PdfExportConfig {
  playlistName: string;
  /** Texto de fecha que se imprime en la portada. Vacío = no imprimir. */
  printedDate: string;
  pageBreakPerSong: boolean;
  showChords: boolean;
  lyricsFontPt: number;
  /** Estribillos repetidos plegados en una línea. */
  compact: boolean;
  /** Dos columnas por canción. */
  twoColumns: boolean;
}

interface Props {
  visible: boolean;
  initialName: string;
  songCount: number;
  /** Valor inicial de «estribillos repetidos en una línea» (la vista de la app). */
  defaultCompact?: boolean;
  onClose: () => void;
  onSubmit: (cfg: PdfExportConfig) => Promise<void> | void;
}

const FONT_SIZES = [11, 12, 13, 14, 15];

const todayPrintedDate = () =>
  new Date().toLocaleDateString('es-ES', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

/** Un interruptor del sistema, con el ámbar del tema. */
const ToggleSwitch: React.FC<{
  value: boolean;
  onToggle: (v: boolean) => void;
  isDark: boolean;
  accessibilityLabel: string;
}> = ({ value, onToggle, isDark, accessibilityLabel }) => {
  const t = dialogRoles(isDark);
  return (
    <Switch
      value={value}
      onValueChange={(next) => {
        h.toggle();
        onToggle(next);
      }}
      trackColor={{ false: t.separator, true: t.accent }}
      accessibilityLabel={accessibilityLabel}
    />
  );
};

const FONT_OPTIONS = FONT_SIZES.map((s) => ({
  value: String(s),
  label: String(s),
}));

const ExportPdfModal: React.FC<Props> = ({
  visible,
  initialName,
  songCount,
  defaultCompact = false,
  onClose,
  onSubmit,
}) => {
  const scheme = useColorScheme();
  const isDark = scheme === 'dark';
  const styles = useMemo(() => createStyles(isDark), [isDark]);
  const v = useListVocab();

  const [name, setName] = useState(initialName);
  const [printedDate, setPrintedDate] = useState(todayPrintedDate);
  const [pageBreakPerSong, setPageBreakPerSong] = useState(false);
  const [showChords, setShowChords] = useState(true);
  const [lyricsFontPt, setLyricsFontPt] = useState(13);
  const [compact, setCompact] = useState(defaultCompact);
  const [twoColumns, setTwoColumns] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Al ABRIR se recupera el nombre de la playlist y se refresca la fecha de
  // impresión. Se ajusta durante el render (el patrón que documenta React para
  // "cambiar estado cuando cambia una prop"), no con un efecto: así el diálogo
  // no llega a pintarse con el nombre de la exportación anterior.
  const [lastOpen, setLastOpen] = useState({ visible, initialName });
  if (lastOpen.visible !== visible || lastOpen.initialName !== initialName) {
    setLastOpen({ visible, initialName });
    if (visible) {
      setName(initialName);
      setPrintedDate(todayPrintedDate());
      setSubmitting(false);
    }
  }

  const handleSubmit = async () => {
    if (!name.trim() || submitting) return;
    setSubmitting(true);
    try {
      await onSubmit({
        playlistName: name.trim(),
        printedDate: printedDate.trim(),
        pageBreakPerSong,
        showChords,
        lyricsFontPt,
        compact,
        twoColumns,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <TouchableWithoutFeedback onPress={onClose}>
        {/* Android (edge-to-edge): el Modal no se redimensiona con el teclado,
            así que la tarjeta sube con el relleno del KeyboardAvoidingView. */}
        <KeyboardAvoidingView
          style={styles.backdrop}
          behavior={Platform.OS === 'web' ? undefined : 'padding'}
        >
          <TouchableWithoutFeedback>
            <View style={styles.card}>
              {/* Con todas las opciones no cabe en un móvil pequeño. */}
              <ScrollView
                bounces={false}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
              >
                <Text style={styles.title}>Exportar a PDF</Text>
                <Text style={styles.description}>
                  {songCount} {songCount === 1 ? 'canción' : 'canciones'}
                </Text>

                <Text style={[styles.label, styles.firstLabel]}>
                  Título del PDF
                </Text>
                <AppTextField
                  value={name}
                  onChangeText={setName}
                  placeholder={v.myDefault}
                  style={styles.input}
                  selectTextOnFocus
                  returnKeyType="done"
                />

                <Text style={styles.label}>Fecha en la portada</Text>
                <AppTextField
                  value={printedDate}
                  onChangeText={setPrintedDate}
                  placeholder="Déjalo vacío para no imprimir fecha"
                  style={styles.input}
                  selectTextOnFocus
                  returnKeyType="done"
                />

                <View style={styles.row}>
                  <View style={styles.rowText}>
                    <Text style={styles.rowTitle}>Una canción por página</Text>
                    <Text style={styles.rowDesc}>
                      Si no, van seguidas sin partir ninguna estrofa
                    </Text>
                  </View>
                  <ToggleSwitch
                    value={pageBreakPerSong}
                    onToggle={setPageBreakPerSong}
                    isDark={isDark}
                    accessibilityLabel="Una canción por página"
                  />
                </View>

                <View style={styles.row}>
                  <View style={styles.rowText}>
                    <Text style={styles.rowTitle}>Mostrar acordes</Text>
                  </View>
                  <ToggleSwitch
                    value={showChords}
                    onToggle={setShowChords}
                    isDark={isDark}
                    accessibilityLabel="Mostrar acordes"
                  />
                </View>

                <View style={styles.row}>
                  <View style={styles.rowText}>
                    <Text style={styles.rowTitle}>
                      Estribillos repetidos en una línea
                    </Text>
                    <Text style={styles.rowDesc}>
                      Como en la vista compacta: entero la primera vez y luego
                      solo su comienzo
                    </Text>
                  </View>
                  <ToggleSwitch
                    value={compact}
                    onToggle={setCompact}
                    isDark={isDark}
                    accessibilityLabel="Estribillos repetidos en una línea"
                  />
                </View>

                <View style={styles.row}>
                  <View style={styles.rowText}>
                    <Text style={styles.rowTitle}>A dos columnas</Text>
                    <Text style={styles.rowDesc}>
                      Casi todas caben en una página; las líneas largas se
                      parten
                    </Text>
                  </View>
                  <ToggleSwitch
                    value={twoColumns}
                    onToggle={setTwoColumns}
                    isDark={isDark}
                    accessibilityLabel="A dos columnas"
                  />
                </View>

                <Text style={[styles.label, styles.fontLabel]}>
                  Tamaño de la letra (puntos)
                </Text>
                <SegmentedControl
                  options={FONT_OPTIONS}
                  value={String(lyricsFontPt)}
                  onChange={(v) => setLyricsFontPt(Number(v))}
                  accessibilityLabel="Tamaño de la letra en puntos"
                />

                <View style={styles.buttons}>
                  <Pressable
                    onPress={onClose}
                    disabled={submitting}
                    style={({ pressed }) => [
                      styles.btn,
                      styles.btnSecondary,
                      pressed && styles.btnPressed,
                    ]}
                    accessibilityRole="button"
                  >
                    <Text style={styles.btnSecondaryText}>Cancelar</Text>
                  </Pressable>
                  <Pressable
                    onPress={handleSubmit}
                    disabled={!name.trim() || submitting}
                    style={({ pressed }) => [
                      styles.btn,
                      styles.btnPrimary,
                      !name.trim() && styles.btnDisabled,
                      pressed && styles.btnPressed,
                    ]}
                    accessibilityRole="button"
                    accessibilityState={{
                      disabled: !name.trim(),
                      busy: submitting,
                    }}
                  >
                    {submitting ? (
                      <ActivityIndicator color={onAccentInk(isDark)} />
                    ) : (
                      <Text style={styles.btnPrimaryText}>
                        {Platform.OS === 'web' ? 'Abrir PDF' : 'Generar PDF'}
                      </Text>
                    )}
                  </Pressable>
                </View>
              </ScrollView>
            </View>
          </TouchableWithoutFeedback>
        </KeyboardAvoidingView>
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
      card: { ...d.card, maxWidth: 440, maxHeight: '92%' },
      firstLabel: { marginTop: spacing.md },
      fontLabel: { marginTop: spacing.md - 4 },
      input: { marginBottom: spacing.md - 2 },
      row: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md - 4,
        minHeight: TouchTarget.min + spacing.sm,
        paddingVertical: spacing.sm,
        borderTopWidth: StyleSheet.hairlineWidth,
        borderTopColor: t.separator,
      },
      rowText: { flex: 1 },
      rowTitle: {
        ...typography.subhead,
        fontWeight: '600',
        color: t.text,
      },
      rowDesc: {
        ...typography.footnote,
        color: t.textSecondary,
        marginTop: 2,
      },
    }),
  };
};

export default ExportPdfModal;
