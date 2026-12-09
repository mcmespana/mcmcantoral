/**
 * Crear un montaje (vacío o desde otro: «Villancicos 2026» → «Villancicos
 * 2027») o cambiar su nombre, fecha y sitio.
 */
import React, { useEffect, useState } from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import BottomSheet from '@/components/BottomSheet';
import AppPrimaryButton from '@/components/ui/AppPrimaryButton';
import FilterChip from '@/components/ui/FilterChip';
import { useTheme } from '@/hooks/useTheme';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import {
  copyTitle,
  dateInput,
  montajeStore,
  parseDayInput,
  type MontajeMeta,
} from '@/services/montaje';
import { useMontajeRead, useMontajes } from '@/hooks/useMontajes';
import SheetScrollView from '@/components/sheet/sheetScroll';

export interface MontajeFormValue {
  title: string;
  date?: string;
  place?: string;
  /** Montaje del que se copia (solo al crear). */
  from?: string;
}

export default function MontajeFormSheet({
  visible,
  onClose,
  editing,
  initialFrom,
  onSubmit,
}: {
  visible: boolean;
  onClose: () => void;
  /** Cambiar uno que ya existe (sin «empezar desde»). */
  editing?: MontajeMeta | null;
  /** Abrir ya con la copia de este montaje elegida. */
  initialFrom?: string;
  onSubmit: (v: MontajeFormValue) => void;
}) {
  const t = useTheme();
  const styles = createStyles(t);
  const { height } = useWindowDimensions();
  const all = useMontajes();
  const sources = [...all.active, ...all.archived];

  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [place, setPlace] = useState('');
  const [from, setFrom] = useState<string | undefined>();

  // Se rellena al ABRIR, ajustando el estado durante el render (patrón de
  // React para «cambiar estado cuando cambia una prop»).
  const [lastVisible, setLastVisible] = useState(visible);
  if (visible !== lastVisible) {
    setLastVisible(visible);
    if (visible && editing) {
      setTitle(editing.title);
      setDate(dateInput(editing.date));
      setPlace(editing.place ?? '');
      setFrom(undefined);
    } else if (visible) {
      const src = sources.find((s) => s.id === initialFrom);
      setTitle(src ? copyTitle(src.title) : '');
      setDate('');
      setPlace(src?.place ?? '');
      setFrom(src?.id);
    }
  }

  // Para copiar hacen falta sus datos: se abren mientras se elige.
  useEffect(() => (from ? montajeStore.open(from) : undefined), [from]);
  const source = useMontajeRead(() =>
    from ? montajeStore.montaje(from) : null,
  );
  const sourceReady = !from || !!source;

  const parsedDate = date.trim() ? parseDayInput(date, new Date()) : null;
  const badDate = !!date.trim() && !parsedDate;
  const canSubmit = !!title.trim() && !badDate && sourceReady;

  const pick = (id?: string) => {
    setFrom(id);
    const src = sources.find((s) => s.id === id);
    if (src && !title.trim()) setTitle(copyTitle(src.title));
    if (src && !place.trim() && src.place) setPlace(src.place);
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={editing ? 'Datos del montaje' : 'Nuevo montaje'}
    >
      <SheetScrollView
        style={{ maxHeight: height * 0.72 }}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
      >
        <Text style={styles.label}>Nombre</Text>
        <TextInput
          value={title}
          onChangeText={setTitle}
          placeholder="Villancicos Solidarios 2026"
          placeholderTextColor={t.textMuted}
          style={styles.input}
          autoCapitalize="sentences"
          maxLength={120}
          accessibilityLabel="Nombre del montaje"
        />
        <View style={styles.row}>
          <View style={styles.flex}>
            <Text style={styles.label}>Fecha</Text>
            <TextInput
              value={date}
              onChangeText={setDate}
              placeholder="19/12/2026"
              placeholderTextColor={t.textMuted}
              style={[styles.input, badDate && styles.inputBad]}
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
              placeholder="Teatro, iglesia…"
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

        {!editing && sources.length ? (
          <>
            <Text style={[styles.label, styles.gap]}>Empezar desde</Text>
            <Text style={styles.help}>
              Copia el material, los equipos con sus funciones y las tareas; las
              personas y las marcas empiezan de cero.
            </Text>
            <SheetScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.chips}
            >
              <FilterChip
                label="Vacío"
                selected={!from}
                onPress={() => pick(undefined)}
                onCard
              />
              {sources.map((s) => (
                <FilterChip
                  key={s.id}
                  label={s.title}
                  selected={from === s.id}
                  onPress={() => pick(s.id)}
                  onCard
                />
              ))}
            </SheetScrollView>
          </>
        ) : null}

        <AppPrimaryButton
          label={
            editing
              ? 'Guardar'
              : from && !sourceReady
                ? 'Cargando lo que se copia…'
                : from
                  ? 'Crear la copia'
                  : 'Crear montaje'
          }
          icon={editing ? 'check' : 'add'}
          disabled={!canSubmit}
          color={t.accent}
          textColor={t.onAccent}
          style={styles.button}
          onPress={() => {
            if (!canSubmit) return;
            onSubmit({
              title: title.trim(),
              date: parsedDate ?? undefined,
              place: place.trim() || undefined,
              from,
            });
          }}
        />
      </SheetScrollView>
    </BottomSheet>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    content: { paddingBottom: spacing.md },
    label: {
      ...typography.sectionLabel,
      color: t.textSecondary,
      marginBottom: spacing.xs,
      marginTop: spacing.sm,
    },
    gap: { marginTop: spacing.lg },
    help: {
      ...typography.caption,
      color: t.textMuted,
      marginBottom: spacing.sm,
    },
    input: {
      ...typography.body,
      color: t.text,
      backgroundColor: t.cardRaised,
      borderRadius: radii.md,
      paddingHorizontal: spacing.md,
      minHeight: TouchTarget.live,
      borderWidth: 1.5,
      borderColor: 'transparent',
    },
    inputBad: { borderColor: t.danger },
    bad: { ...typography.caption, color: t.danger, marginTop: spacing.xs },
    row: { flexDirection: 'row', gap: spacing.sm },
    flex: { flex: 1 },
    flex2: { flex: 1.6 },
    chips: { gap: spacing.sm, paddingVertical: spacing.xs },
    button: { marginTop: spacing.lg, minHeight: TouchTarget.live },
  });
