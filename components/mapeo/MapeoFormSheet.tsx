/**
 * Nombre, fecha, sitio, mesa y montaje de un mapeo: para cambiarlos o para
 * duplicarlo (el del año que viene, sin marcas).
 */
import React, { useMemo, useState } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import BottomSheet from '@/components/BottomSheet';
import AppPrimaryButton from '@/components/ui/AppPrimaryButton';
import { Choice } from '@/components/inventario/parts';
import SheetScrollView from '@/components/sheet/sheetScroll';
import { useTheme } from '@/hooks/useTheme';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { dateInput, parseDayInput, type MontajeMeta } from '@/services/montaje';
import type { MapeoMeta } from '@/services/mapeo';

export interface MapeoForm {
  title: string;
  date?: string;
  place?: string;
  mesa?: string;
  montaje?: string;
}

export default function MapeoFormSheet({
  visible,
  onClose,
  mode,
  meta,
  montajes,
  onSave,
}: {
  visible: boolean;
  onClose: () => void;
  mode: 'edit' | 'dup';
  meta?: MapeoMeta;
  montajes: MontajeMeta[];
  onSave: (v: MapeoForm) => void;
}) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const { height } = useWindowDimensions();
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [place, setPlace] = useState('');
  const [mesa, setMesa] = useState('');
  const [montaje, setMontaje] = useState<string | undefined>();

  const [lastVisible, setLastVisible] = useState(visible);
  if (visible !== lastVisible) {
    setLastVisible(visible);
    if (visible) {
      setTitle(
        mode === 'dup'
          ? `${meta?.title ?? 'Mapeo'} (copia)`
          : (meta?.title ?? ''),
      );
      setDate(mode === 'dup' ? '' : dateInput(meta?.date));
      setPlace(meta?.place ?? '');
      setMesa(meta?.mesa ?? '');
      setMontaje(mode === 'dup' ? undefined : meta?.montaje);
    }
  }

  const iso = date.trim() ? parseDayInput(date, new Date()) : undefined;
  const badDate = iso === null;

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={mode === 'dup' ? 'Duplicar el mapeo' : 'Datos del mapeo'}
    >
      <SheetScrollView
        style={{ maxHeight: height * 0.8 }}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
      >
        {mode === 'dup' ? (
          <Text style={styles.help}>
            Una copia con los mismos canales, sin marcas ni notas: para el año
            que viene o para otro sitio con el mismo montaje.
          </Text>
        ) : null}
        <Text style={styles.label}>Nombre</Text>
        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder="Mapeo Edificio Hucha 2026"
          placeholderTextColor={t.textMuted}
          style={styles.input}
          maxLength={120}
          accessibilityLabel="Nombre del mapeo"
        />
        <View style={styles.row}>
          <View style={styles.flex}>
            <Text style={styles.label}>Fecha</Text>
            <TextInput
              value={date}
              onChangeText={setDate}
              placeholder="19/12/2026"
              placeholderTextColor={t.textMuted}
              style={[styles.input, badDate && { borderColor: t.danger }]}
              keyboardType="numbers-and-punctuation"
              maxLength={10}
              accessibilityLabel="Fecha, día barra mes barra año"
            />
          </View>
          <View style={styles.flex2}>
            <Text style={styles.label}>Sitio</Text>
            <TextInput
              value={place}
              onChangeText={setPlace}
              placeholder="Edificio Hucha · Castellón"
              placeholderTextColor={t.textMuted}
              style={styles.input}
              maxLength={120}
              accessibilityLabel="Sitio"
            />
          </View>
        </View>
        {badDate ? (
          <Text style={styles.bad}>Pon la fecha como 19/12/2026.</Text>
        ) : null}
        <Text style={styles.label}>Mesa</Text>
        <TextInput
          value={mesa}
          onChangeText={setMesa}
          placeholder="Allen & Heath SQ + QU-PAC"
          placeholderTextColor={t.textMuted}
          style={styles.input}
          maxLength={120}
          accessibilityLabel="Mesa de sonido"
        />
        <Text style={styles.label}>Es del montaje</Text>
        <View style={styles.choices}>
          <Choice
            label="Ninguno (suelto)"
            selected={!montaje}
            onPress={() => setMontaje(undefined)}
          />
          {montajes.map((m) => (
            <Choice
              key={m.id}
              label={m.title}
              icon="construction"
              selected={montaje === m.id}
              onPress={() => setMontaje(m.id)}
            />
          ))}
        </View>
        <AppPrimaryButton
          label={mode === 'dup' ? 'Duplicar' : 'Guardar'}
          icon={mode === 'dup' ? 'content-copy' : 'check'}
          onPress={() =>
            onSave({
              title: title.trim() || 'Mapeo de direcciones',
              date: iso ?? undefined,
              place: place.trim() || undefined,
              mesa: mesa.trim() || undefined,
              montaje,
            })
          }
          disabled={badDate || !title.trim()}
          color={t.accent}
          textColor={t.onAccent}
          style={styles.submit}
        />
      </SheetScrollView>
    </BottomSheet>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    flex: { flex: 1 },
    flex2: { flex: 2 },
    content: { gap: spacing.xs, paddingBottom: spacing.xl },
    help: { ...typography.subhead, color: t.textSecondary },
    label: {
      ...typography.sectionLabel,
      color: t.textSecondary,
      marginTop: spacing.sm,
    },
    input: {
      ...typography.body,
      color: t.text,
      backgroundColor: t.card,
      borderRadius: radii.md,
      borderWidth: 1,
      borderColor: 'transparent',
      minHeight: TouchTarget.min,
      paddingHorizontal: spacing.md,
    },
    row: { flexDirection: 'row', gap: spacing.sm },
    bad: { ...typography.caption, color: t.danger },
    choices: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
    submit: { marginTop: spacing.lg },
  });
