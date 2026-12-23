/**
 * La cabecera de una lista: el nombre (que se cambia ahí mismo al editar),
 * los datos, **dónde está y si está al día** y las tres cosas que se hacen con
 * ella —Añadir, Editar, Compartir— con su nombre puesto
 * (`15-flujos-playlists-y-directo.md` §4).
 */
import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { PressableFeedback } from 'heroui-native';
import StatusText from '@/components/repertorio/StatusText';
import { MaterialIcons } from '@/components/ui/icons';
import { useTheme } from '@/hooks/useTheme';
import type { StatusLine } from '@/utils/listStatus';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { h } from '@/utils/haptics';

export interface HeaderAction {
  key: string;
  icon: keyof typeof MaterialIcons.glyphMap;
  label: string;
  onPress: () => void;
  disabled?: boolean;
}

export default function ListHeader({
  name,
  meta,
  onRename,
  lines,
  choices = [],
  actions,
  link,
  children,
}: {
  name: string;
  meta: string;
  /** Editando: el nombre es un campo. */
  onRename?: (name: string) => void;
  lines: StatusLine[];
  /** Lo que hay que decidir (dos versiones, publicar lo cambiado…). */
  choices?: HeaderAction[];
  actions: HeaderAction[];
  /** «Ver todo Villancicos Solidarios ›». */
  link?: { label: string; onPress: () => void };
  children?: React.ReactNode;
}) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  return (
    <View style={styles.head}>
      {onRename ? (
        <NameInput name={name} onRename={onRename} styles={styles} />
      ) : (
        <Text style={styles.title} accessibilityRole="header">
          {name}
        </Text>
      )}
      <Text style={styles.meta}>{meta}</Text>
      {lines.map((line) => (
        <StatusText key={line.text} line={line} />
      ))}
      <Actions items={choices} styles={styles} />
      <Actions items={actions} styles={styles} />
      {children}
      {link ? (
        <PressableFeedback
          onPress={() => {
            h.tap();
            link.onPress();
          }}
          style={styles.link}
          accessibilityRole="button"
        >
          <PressableFeedback.Highlight />
          <Text style={styles.linkText}>{link.label} ›</Text>
        </PressableFeedback>
      ) : null}
    </View>
  );
}

function NameInput({
  name,
  onRename,
  styles,
}: {
  name: string;
  onRename: (name: string) => void;
  styles: ReturnType<typeof createStyles>;
}) {
  const [text, setText] = useState(name);
  // Un nombre vacío no borra el que había.
  const save = () => {
    const clean = text.trim();
    if (!clean) setText(name);
    else if (clean !== name) onRename(clean);
  };
  return (
    <TextInput
      value={text}
      onChangeText={setText}
      onSubmitEditing={save}
      onBlur={save}
      style={[styles.title, styles.input]}
      returnKeyType="done"
      selectTextOnFocus
      accessibilityLabel="Nombre"
    />
  );
}

function Actions({
  items,
  styles,
}: {
  items: HeaderAction[];
  styles: ReturnType<typeof createStyles>;
}) {
  const t = useTheme();
  if (!items.length) return null;
  return (
    <View style={styles.actions}>
      {items.map((a) => (
        <PressableFeedback
          key={a.key}
          onPress={() => {
            h.tap();
            a.onPress();
          }}
          isDisabled={a.disabled}
          style={[styles.action, a.disabled && styles.off]}
          accessibilityRole="button"
          accessibilityLabel={a.label}
          accessibilityState={{ disabled: a.disabled }}
        >
          <PressableFeedback.Highlight />
          <MaterialIcons name={a.icon} size={20} color={t.accentText} />
          <Text style={styles.actionText} numberOfLines={1}>
            {a.label}
          </Text>
        </PressableFeedback>
      ))}
    </View>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    head: { marginBottom: spacing.md },
    title: { ...typography.h1, color: t.text },
    input: {
      minWidth: 0,
      borderBottomWidth: 1,
      borderBottomColor: t.accent,
      paddingVertical: spacing.xs,
    },
    meta: {
      ...typography.subhead,
      color: t.textSecondary,
      marginTop: spacing.xs,
      marginBottom: spacing.xs,
    },
    actions: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
      marginTop: spacing.sm,
    },
    action: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      minHeight: TouchTarget.min,
      paddingHorizontal: spacing.md,
      borderRadius: radii.pillFull,
      backgroundColor: t.accentSoft,
      overflow: 'hidden',
    },
    actionText: { ...typography.button, color: t.accentText },
    off: { opacity: 0.45 },
    link: {
      alignSelf: 'flex-start',
      minHeight: TouchTarget.min,
      justifyContent: 'center',
      borderRadius: radii.md,
      overflow: 'hidden',
    },
    linkText: { ...typography.button, color: t.accentText },
  });
