/**
 * Documentación y notas del montaje (`10` §6): sus **mapeos de direcciones**
 * (`14`: qué va en cada canal, con quién lo ha conectado y probado), enlaces
 * (rider, carpeta de Drive…; se abren fuera) y notas sueltas («el cuadro
 * eléctrico está detrás del altar»).
 */
import React, { useMemo, useState } from 'react';
import {
  Linking,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import AppPrimaryButton from '@/components/ui/AppPrimaryButton';
import { MaterialIcons } from '@/components/ui/icons';
import { AddLine, ByBadge, parts } from '@/components/montaje/parts';
import { useTheme } from '@/hooks/useTheme';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import {
  normalizeUrl,
  type DocLink,
  type Montaje,
  type Note,
} from '@/services/montaje';
import type { useMontaje } from '@/hooks/useMontajes';
import { confirmAsync } from '@/utils/confirmDialog';
import { h } from '@/utils/haptics';
import KeyboardScroll from '@/components/ui/KeyboardScroll';
import MapeoCard from '@/components/mapeo/MapeoCard';
import { useMapeosDeMontaje } from '@/hooks/useMapeos';
import { openCantoral } from '@/utils/cantoralNavigation';
import { logger } from '@/utils/logger';

type Actions = ReturnType<typeof useMontaje>['actions'];

function hostOf(url: string): string {
  const m = /^[a-z]+:\/\/([^/?#]+)/i.exec(url);
  return (m?.[1] ?? url).replace(/^www\./, '');
}

const noteTime = (at: number) => {
  const d = new Date(at);
  return `${d.getDate()}/${d.getMonth() + 1} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

export default function DocsView({
  montaje,
  actions,
  bottomSpace,
  header,
  onImportMapeo,
}: {
  montaje: Montaje;
  actions: Actions;
  bottomSpace: number;
  header?: React.ReactNode;
  /** Importar un mapeo de direcciones para este montaje. */
  onImportMapeo?: () => void;
}) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const parsed = normalizeUrl(url);
  const badUrl = !!url.trim() && !parsed;

  const open = (d: DocLink) => {
    h.tap();
    Linking.openURL(d.url).catch((e: unknown) =>
      logger.warn('[montaje] no se pudo abrir el enlace', e),
    );
  };
  const askDelete = (label: string, run: () => void) =>
    void confirmAsync({
      title: `¿Quitar «${label}»?`,
      message: 'Se quita para todo el equipo.',
      confirmLabel: 'Quitar',
      destructive: true,
    }).then((ok) => {
      if (ok) {
        h.remove();
        run();
      }
    });

  const notes = [...montaje.notes].sort((a, b) => b.at - a.at);
  const mapeos = useMapeosDeMontaje(montaje.id).filter((m) => !m.archived);

  return (
    <KeyboardScroll
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[styles.content, { paddingBottom: bottomSpace }]}
    >
      {header}
      <Text style={styles.section}>Mapeo de direcciones</Text>
      {mapeos.map((m) => (
        <MapeoCard
          key={m.id}
          m={m}
          onPress={() => openCantoral('Mapeo', { id: m.id })}
        />
      ))}
      {onImportMapeo ? (
        <Pressable
          onPress={onImportMapeo}
          style={({ pressed }) => [parts.addRow, pressed && parts.pressed]}
          accessibilityRole="button"
        >
          <MaterialIcons name="upload-file" size={22} color={t.accentText} />
          <Text style={[parts.addText, { color: t.accentText }]}>
            {mapeos.length
              ? 'Importar otro mapeo'
              : 'Importar el mapeo (Google Docs, CSV…)'}
          </Text>
        </Pressable>
      ) : null}
      <Text style={styles.section}>Enlaces</Text>
      <View style={styles.card}>
        {montaje.docs.length === 0 && !adding ? (
          <Text style={styles.empty}>
            El rider, el mapa de conexiones, la carpeta de Drive…
          </Text>
        ) : null}
        {montaje.docs.map((d, i) => (
          <View key={d.id} style={[styles.row, i > 0 && styles.rowSep]}>
            <Pressable
              onPress={() => open(d)}
              style={({ pressed }) => [
                styles.rowMain,
                pressed && styles.pressed,
              ]}
              accessibilityRole="link"
              accessibilityLabel={`${d.title}, ${hostOf(d.url)}`}
            >
              <View style={styles.docIcon}>
                <MaterialIcons
                  name="description"
                  size={22}
                  color={t.textSecondary}
                />
              </View>
              <View style={styles.flex}>
                <Text style={styles.docTitle} numberOfLines={2}>
                  {d.title}
                </Text>
                <Text style={styles.docHost} numberOfLines={1}>
                  {hostOf(d.url)}
                </Text>
              </View>
              <MaterialIcons name="open-in-new" size={20} color={t.textMuted} />
            </Pressable>
            <Pressable
              onPress={() => askDelete(d.title, () => actions.deleteDoc(d.id))}
              style={styles.iconHit}
              accessibilityRole="button"
              accessibilityLabel={`Quitar ${d.title}`}
            >
              <MaterialIcons name="close" size={20} color={t.textMuted} />
            </Pressable>
          </View>
        ))}
        {adding ? (
          <View style={styles.form}>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder="Qué es («Rider de sonido»)"
              placeholderTextColor={t.textMuted}
              style={styles.input}
              autoFocus
              maxLength={80}
              accessibilityLabel="Título del enlace"
            />
            <TextInput
              value={url}
              onChangeText={setUrl}
              placeholder="Enlace (https://…)"
              placeholderTextColor={t.textMuted}
              style={[styles.input, badUrl && styles.inputBad]}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              maxLength={500}
              accessibilityLabel="Enlace"
            />
            {badUrl ? (
              <Text style={styles.bad}>Eso no parece un enlace.</Text>
            ) : null}
            <View style={styles.formRow}>
              <Pressable
                onPress={() => {
                  setAdding(false);
                  setTitle('');
                  setUrl('');
                }}
                style={({ pressed }) => [
                  styles.cancel,
                  pressed && styles.pressed,
                ]}
                accessibilityRole="button"
              >
                <Text style={styles.cancelText}>Cancelar</Text>
              </Pressable>
              <AppPrimaryButton
                label="Guardar enlace"
                icon="check"
                disabled={!parsed}
                color={t.accent}
                textColor={t.onAccent}
                style={styles.flex}
                onPress={() => {
                  if (!parsed) return;
                  h.add();
                  actions.saveDoc({
                    title: title.trim() || hostOf(parsed),
                    url: parsed,
                  });
                  setAdding(false);
                  setTitle('');
                  setUrl('');
                }}
              />
            </View>
          </View>
        ) : (
          <Pressable
            onPress={() => setAdding(true)}
            style={({ pressed }) => [styles.addRow, pressed && styles.pressed]}
            accessibilityRole="button"
          >
            <MaterialIcons name="add-link" size={22} color={t.accentText} />
            <Text style={styles.addText}>Añadir un enlace</Text>
          </Pressable>
        )}
      </View>

      <Text style={styles.section}>Notas</Text>
      <View style={styles.card}>
        <AddLine
          label="Añadir una nota"
          placeholder="El cuadro eléctrico está detrás del altar"
          onSubmit={(text) => actions.addNote(text)}
        />
        {notes.map((n: Note) => (
          <View key={n.id} style={[styles.row, styles.rowSep]}>
            <View style={[styles.flex, styles.note]}>
              <Text style={styles.noteText}>{n.text}</Text>
              <View style={styles.noteMeta}>
                <ByBadge by={n.by} />
                <Text style={styles.noteTime}>{noteTime(n.at)}</Text>
              </View>
            </View>
            <Pressable
              onPress={() =>
                askDelete(
                  n.text.length > 30 ? `${n.text.slice(0, 30)}…` : n.text,
                  () => actions.deleteNote(n.id),
                )
              }
              style={styles.iconHit}
              accessibilityRole="button"
              accessibilityLabel="Quitar la nota"
            >
              <MaterialIcons name="close" size={20} color={t.textMuted} />
            </Pressable>
          </View>
        ))}
      </View>
    </KeyboardScroll>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    content: {
      padding: spacing.md,
      gap: spacing.sm,
      width: '100%',
      maxWidth: 760,
      alignSelf: 'center',
    },
    flex: { flex: 1 },
    section: {
      ...typography.sectionLabel,
      color: t.textSecondary,
      marginTop: spacing.sm,
    },
    card: {
      backgroundColor: t.card,
      borderRadius: radii.lg,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.xs,
    },
    empty: {
      ...typography.subhead,
      color: t.textMuted,
      paddingVertical: spacing.sm,
    },
    row: { flexDirection: 'row', alignItems: 'center' },
    rowSep: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: t.separator,
    },
    rowMain: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      minHeight: TouchTarget.live,
      paddingVertical: spacing.sm,
    },
    docIcon: {
      width: 40,
      height: 40,
      borderRadius: radii.md,
      backgroundColor: t.backgroundSunken,
      alignItems: 'center',
      justifyContent: 'center',
    },
    docTitle: { ...typography.title, color: t.text },
    docHost: { ...typography.caption, color: t.textSecondary },
    iconHit: {
      width: TouchTarget.min,
      height: TouchTarget.min,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: -spacing.sm,
    },
    form: { gap: spacing.sm, paddingVertical: spacing.sm },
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
    bad: { ...typography.caption, color: t.danger },
    formRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    cancel: {
      minHeight: TouchTarget.live,
      justifyContent: 'center',
      paddingHorizontal: spacing.md,
    },
    cancelText: { ...typography.button, color: t.textSecondary },
    addRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      minHeight: TouchTarget.live,
    },
    addText: { ...typography.button, color: t.accentText },
    note: { paddingVertical: spacing.sm, gap: spacing.xs },
    noteText: { ...typography.body, color: t.text },
    noteMeta: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    noteTime: { ...typography.caption, color: t.textMuted },
    pressed: { opacity: 0.7 },
  });
