/**
 * Importar el material de un CSV (`10` §3): de un fichero (Archivos, Drive,
 * lo que te pasen por WhatsApp) o pegado. Columnas: sitio, categoría,
 * nombre, unidades, nota; con o sin cabecera, con comas, punto y coma o
 * tabuladores (lo que sale de copiar de una hoja de cálculo). Antes de
 * importar se ve lo que ha entendido.
 */
import React, { useMemo, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import BottomSheet from '@/components/BottomSheet';
import AppPrimaryButton from '@/components/ui/AppPrimaryButton';
import FilterChip from '@/components/ui/FilterChip';
import { MaterialIcons } from '@/components/ui/icons';
import { CategoryIcon } from '@/components/montaje/parts';
import { useTheme } from '@/hooks/useTheme';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { parseMaterialCsv, type CsvMaterialRow } from '@/services/montaje';
import { pickTextFile } from '@/utils/montajeShare';
import { confirmAsync } from '@/utils/confirmDialog';
import { h } from '@/utils/haptics';
import { logger } from '@/utils/logger';
import { getNativeFontFamily } from '@/utils/fontUtils';
import SheetScrollView from '@/components/sheet/sheetScroll';

const EXAMPLE = `sitio;categoría;nombre;unidades;nota
Almacén;audio;Micro inalámbrico;4;con pilas
Almacén;cables;XLR 10 m;12;
Iglesia;escenario;Atril;6;`;

export default function ImportSheet({
  visible,
  onClose,
  hasItems,
  onImport,
}: {
  visible: boolean;
  onClose: () => void;
  /** Ya hay material: se elige si añadir o sustituir. */
  hasItems: boolean;
  onImport: (rows: CsvMaterialRow[], mode: 'add' | 'replace') => void;
}) {
  const t = useTheme();
  const styles = createStyles(t);
  const { height } = useWindowDimensions();
  const [text, setText] = useState('');
  const [fileName, setFileName] = useState<string | null>(null);
  const [mode, setMode] = useState<'add' | 'replace'>('add');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Se rellena al ABRIR, ajustando el estado durante el render (patrón
  // de React para «cambiar estado cuando cambia una prop»).
  const [lastVisible, setLastVisible] = useState(visible);
  if (visible !== lastVisible) {
    setLastVisible(visible);
    if (visible) {
      setText('');
      setFileName(null);
      setMode('add');
      setError(null);
    }
  }

  const parsed = useMemo(() => parseMaterialCsv(text), [text]);
  const sites = new Set(parsed.rows.map((r) => r.site)).size;

  const pick = async () => {
    setBusy(true);
    setError(null);
    try {
      const file = await pickTextFile();
      if (file) {
        setText(file.text);
        setFileName(file.name);
      }
    } catch (e) {
      logger.warn('[montaje] no se pudo leer el fichero', e);
      setError('No se ha podido leer ese fichero. Prueba a pegarlo.');
    } finally {
      setBusy(false);
    }
  };

  const submit = async () => {
    if (!parsed.rows.length) return;
    if (hasItems && mode === 'replace') {
      const ok = await confirmAsync({
        title: '¿Sustituir toda la lista?',
        message:
          'Se quita el material que hay ahora, con lo que esté marcado, para todo el equipo.',
        confirmLabel: 'Sustituir',
        destructive: true,
      });
      if (!ok) return;
    }
    h.success();
    onImport(parsed.rows, hasItems ? mode : 'add');
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Importar material">
      <SheetScrollView
        style={{ maxHeight: height * 0.78 }}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
      >
        <Pressable
          onPress={() => void pick()}
          disabled={busy}
          style={({ pressed }) => [styles.pick, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel="Elegir un fichero CSV"
        >
          <MaterialIcons name="upload-file" size={26} color={t.accentText} />
          <View style={styles.flex}>
            <Text style={styles.pickTitle}>
              {fileName ?? 'Elegir un fichero'}
            </Text>
            <Text style={styles.pickSub}>
              {fileName
                ? 'Toca para elegir otro'
                : 'CSV de Archivos, Drive o lo que te hayan mandado'}
            </Text>
          </View>
        </Pressable>

        <Text style={styles.label}>O pégalo aquí</Text>
        <TextInput
          value={text}
          onChangeText={(v) => {
            setText(v);
            setFileName(null);
          }}
          placeholder={EXAMPLE}
          placeholderTextColor={t.textMuted}
          style={styles.area}
          multiline
          autoCapitalize="none"
          autoCorrect={false}
          accessibilityLabel="Texto del CSV"
        />
        <Text style={styles.help}>
          Columnas: sitio, categoría, nombre, unidades y nota. Vale copiar las
          filas de una hoja de cálculo, o una cosa por línea.
        </Text>
        {error ? <Text style={styles.bad}>{error}</Text> : null}

        {text.trim() ? (
          <View style={styles.preview} accessibilityLiveRegion="polite">
            <Text style={styles.previewTitle}>
              {parsed.rows.length
                ? `${parsed.rows.length} ${parsed.rows.length === 1 ? 'cosa' : 'cosas'} en ${sites} ${sites === 1 ? 'sitio' : 'sitios'}`
                : 'No he encontrado nada que importar'}
            </Text>
            {parsed.skipped ? (
              <Text style={styles.help}>
                {parsed.skipped} {parsed.skipped === 1 ? 'fila' : 'filas'} sin
                nombre se saltan.
              </Text>
            ) : null}
            {parsed.rows.slice(0, 6).map((r, i) => (
              <View key={i} style={styles.previewRow}>
                <CategoryIcon cat={r.cat} />
                <View style={styles.flex}>
                  <Text style={styles.previewName} numberOfLines={1}>
                    {r.name}
                  </Text>
                  <Text style={styles.previewSite} numberOfLines={1}>
                    {[r.site, r.note].filter(Boolean).join(' · ')}
                  </Text>
                </View>
                <Text style={styles.previewUnits}>×{r.units}</Text>
              </View>
            ))}
            {parsed.rows.length > 6 ? (
              <Text style={styles.help}>y {parsed.rows.length - 6} más…</Text>
            ) : null}
          </View>
        ) : null}

        {hasItems && parsed.rows.length ? (
          <>
            <Text style={styles.label}>Con lo que ya hay</Text>
            <View style={styles.chips}>
              <FilterChip
                label="Añadir y actualizar"
                selected={mode === 'add'}
                onPress={() => setMode('add')}
                onCard
              />
              <FilterChip
                label="Sustituir la lista"
                selected={mode === 'replace'}
                onPress={() => setMode('replace')}
                onCard
              />
            </View>
            <Text style={styles.help}>
              {mode === 'add'
                ? 'Lo que ya está (mismo sitio y nombre) se actualiza y conserva sus marcas.'
                : 'Se quita todo lo que hay y queda solo lo del fichero.'}
            </Text>
          </>
        ) : null}

        <AppPrimaryButton
          label={
            parsed.rows.length ? `Importar ${parsed.rows.length}` : 'Importar'
          }
          icon="download"
          disabled={!parsed.rows.length}
          color={t.accent}
          textColor={t.onAccent}
          style={styles.button}
          onPress={() => void submit()}
        />
      </SheetScrollView>
    </BottomSheet>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    content: { paddingBottom: spacing.md },
    flex: { flex: 1 },
    pick: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      minHeight: TouchTarget.live,
      padding: spacing.md,
      borderRadius: radii.md,
      backgroundColor: t.cardRaised,
    },
    pickTitle: { ...typography.title, color: t.text },
    pickSub: { ...typography.caption, color: t.textSecondary },
    label: {
      ...typography.sectionLabel,
      color: t.textSecondary,
      marginTop: spacing.md,
      marginBottom: spacing.xs,
    },
    area: {
      ...typography.subhead,
      fontFamily: getNativeFontFamily('monospace'),
      color: t.text,
      backgroundColor: t.cardRaised,
      borderRadius: radii.md,
      padding: spacing.md,
      minHeight: 120,
      maxHeight: 200,
      textAlignVertical: 'top',
    },
    help: { ...typography.caption, color: t.textMuted, marginTop: spacing.xs },
    bad: { ...typography.caption, color: t.danger, marginTop: spacing.xs },
    preview: {
      marginTop: spacing.md,
      padding: spacing.md,
      borderRadius: radii.md,
      backgroundColor: t.backgroundSunken,
      gap: spacing.sm,
    },
    previewTitle: { ...typography.title, color: t.text },
    previewRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    previewName: { ...typography.body, color: t.text },
    previewSite: { ...typography.caption, color: t.textSecondary },
    previewUnits: {
      ...typography.subhead,
      color: t.textSecondary,
      fontWeight: '700',
      fontVariant: ['tabular-nums'],
    },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
    button: { marginTop: spacing.lg, minHeight: TouchTarget.live },
    pressed: { opacity: 0.7 },
  });
