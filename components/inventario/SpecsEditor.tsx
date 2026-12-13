/**
 * Los campos de un tipo en chips (`13-inventario-tecnico.md` §5.3): largo
 * (0,5 · 1 · 2 · 3 · 5 · 10 m…), conectores de cada extremo (y «Otro…» a
 * mano para lo raro), tomas, pulgadas, tamaño… Tocar un chip elegido lo
 * quita. Lo que no está en los chips se escribe en «Otro».
 *
 * Lo usan el alta en ráfaga y la hoja de la ficha.
 */
import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { ChipStrip, Choice } from '@/components/inventario/parts';
import { useTheme } from '@/hooks/useTheme';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import {
  CONNECTORS,
  connectorLabel,
  numLabel,
  specFields,
  type SpecField,
  type SpecKey,
  type Specs,
  type SpecValue,
} from '@/services/inventario';

/** Los conectores que salen primero (el resto, con «Más»). */
const COMMON = [
  'xlr-m',
  'xlr-h',
  'jack',
  'jack-st',
  'mini',
  'rca',
  'speakon',
  'schuko',
  'iec',
];

export default function SpecsEditor({
  cat,
  tipo,
  specs,
  onChange,
  onCard,
}: {
  cat: string;
  tipo?: string;
  specs: Specs;
  onChange: (s: Specs) => void;
  /** Va sobre una tarjeta o una hoja (chips con fondo elevado). */
  onCard?: boolean;
}) {
  const fields = specFields(cat, tipo);
  if (!fields.length) return null;
  const set = (k: SpecKey, v: SpecValue | undefined) => {
    const next = { ...specs };
    if (v === undefined || v === '') delete next[k];
    else next[k] = v;
    onChange(next);
  };
  return (
    <View style={styles.wrap}>
      {fields.map((f) => (
        <Field
          key={f.key}
          field={f}
          value={specs[f.key]}
          onChange={(v) => set(f.key, v)}
          onCard={onCard}
        />
      ))}
    </View>
  );
}

function Field({
  field,
  value,
  onChange,
  onCard,
}: {
  field: SpecField;
  value: SpecValue | undefined;
  onChange: (v: SpecValue | undefined) => void;
  onCard?: boolean;
}) {
  const t = useTheme();
  const [custom, setCustom] = useState(false);
  const [moreCon, setMoreCon] = useState(false);
  const [text, setText] = useState('');

  const label =
    field.unit && field.unit !== '"'
      ? `${field.label} (${field.unit})`
      : field.label;
  const toggle = (v: SpecValue) => onChange(value === v ? undefined : v);

  let chips: React.ReactNode;
  if (field.kind === 'con') {
    const known = CONNECTORS.some((c) => c.id === value);
    const list = moreCon
      ? CONNECTORS
      : CONNECTORS.filter((c) => COMMON.includes(c.id));
    chips = (
      <>
        {list.map((c) => (
          <Choice
            key={c.id}
            label={c.short}
            accessibilityLabel={c.label}
            selected={value === c.id}
            onPress={() => toggle(c.id)}
            onCard={onCard}
          />
        ))}
        {!moreCon ? (
          <Choice
            label="Más…"
            onPress={() => setMoreCon(true)}
            onCard={onCard}
          />
        ) : null}
        {value && !known ? (
          <Choice
            label={connectorLabel(value) ?? String(value)}
            selected
            onPress={() => onChange(undefined)}
            onCard={onCard}
          />
        ) : null}
        <Choice
          label="Otro…"
          icon="edit"
          onPress={() => setCustom(true)}
          onCard={onCard}
        />
      </>
    );
  } else if (field.kind === 'bool') {
    chips = (
      <>
        <Choice
          label="Sí"
          selected={value === true}
          onPress={() => toggle(true)}
          onCard={onCard}
        />
        <Choice
          label="No"
          selected={value === false}
          onPress={() => toggle(false)}
          onCard={onCard}
        />
      </>
    );
  } else {
    const quick = field.quick ?? [];
    const inQuick = quick.some((q) => q === value);
    const show = (q: string | number) =>
      typeof q === 'number'
        ? field.unit === '"'
          ? `${numLabel(q)}"`
          : field.unit
            ? `${numLabel(q)} ${field.unit}`
            : numLabel(q)
        : q;
    chips = (
      <>
        {quick.map((q) => (
          <Choice
            key={String(q)}
            label={show(q)}
            selected={value === q}
            onPress={() => toggle(q)}
            onCard={onCard}
          />
        ))}
        {value !== undefined && !inQuick ? (
          <Choice
            label={show(value as number)}
            selected
            onPress={() => onChange(undefined)}
            onCard={onCard}
          />
        ) : null}
        <Choice
          label={quick.length ? 'Otro…' : 'Escribir…'}
          icon="edit"
          onPress={() => setCustom(true)}
          onCard={onCard}
        />
      </>
    );
  }

  const submit = () => {
    const raw = text.trim();
    setCustom(false);
    setText('');
    if (!raw) return;
    if (field.kind === 'num') {
      const n = Number(raw.replace(',', '.'));
      if (Number.isFinite(n) && n > 0) onChange(Math.round(n * 100) / 100);
    } else {
      onChange(raw.slice(0, 40));
    }
  };

  return (
    <View style={styles.field}>
      <Text style={[styles.label, { color: t.textSecondary }]}>{label}</Text>
      <ChipStrip>{chips}</ChipStrip>
      {custom ? (
        <TextInput
          value={text}
          onChangeText={setText}
          autoFocus
          placeholder={
            field.kind === 'num'
              ? `${field.label}${field.unit && field.unit !== '"' ? ` en ${field.unit}` : ''}`
              : field.kind === 'con'
                ? 'Banana, DIN, Lightning…'
                : field.label
          }
          placeholderTextColor={t.textMuted}
          keyboardType={field.kind === 'num' ? 'decimal-pad' : 'default'}
          returnKeyType="done"
          onSubmitEditing={submit}
          onBlur={submit}
          style={[
            styles.input,
            { color: t.text, backgroundColor: onCard ? t.cardRaised : t.card },
          ]}
          accessibilityLabel={field.label}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: spacing.sm },
  field: { gap: 2 },
  label: { ...typography.sectionLabel },
  input: {
    ...typography.body,
    minHeight: TouchTarget.min,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    marginTop: spacing.xs,
  },
});
