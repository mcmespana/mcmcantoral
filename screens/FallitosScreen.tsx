/**
 * Equipo técnico · Fallitos: lo que salió mal cada año, para no repetirlo
 * (`services/fallitos`). Un año por pestaña (el de ahora, primero); lo que
 * queda por arreglar arriba y lo arreglado al final y en tenue.
 *
 * - Tocar el círculo: arreglado / otra vez pendiente.
 * - Tocar el texto: corregirlo, pasarlo al año siguiente o borrarlo.
 * - «＋ Apuntar un fallito» arriba, encima de la lista (al final lo tapaba
 *   el teclado); se queda abierto para otro.
 */
import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import TechGate from '@/components/montaje/KeyPrompt';
import { AddLine, ByBadge } from '@/components/montaje/parts';
import FilterChip from '@/components/ui/FilterChip';
import { MaterialIcons } from '@/components/ui/icons';
import ContextMenuSheet, {
  type ContextMenuAction,
} from '@/components/ContextMenuSheet';
import { useTheme } from '@/hooks/useTheme';
import { useFallitos } from '@/hooks/useFallitos';
import {
  ofYear,
  summaryOf,
  yearsOf,
  type Fallito,
} from '@/services/fallitos/model';
import { confirmAsync } from '@/utils/confirmDialog';
import { h } from '@/utils/haptics';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';

export default function FallitosScreen() {
  return (
    <TechGate>
      <FallitosBody />
    </TechGate>
  );
}

function FallitosBody() {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const { list, synced, actions } = useFallitos();
  const [now] = useState(() => Date.now());
  const years = useMemo(() => yearsOf(list, now), [list, now]);
  const [year, setYear] = useState(() => new Date(now).getFullYear());
  const rows = useMemo(() => ofYear(list, year), [list, year]);
  const [menu, setMenu] = useState<Fallito | null>(null);
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(
    null,
  );

  const saveEdit = () => {
    if (editing) actions.corregir(editing.id, editing.text);
    setEditing(null);
  };

  const menuActions: ContextMenuAction[] = menu
    ? [
        {
          key: 'edit',
          label: 'Corregir el texto',
          icon: 'edit',
          onPress: () => setEditing({ id: menu.id, text: menu.text }),
        },
        {
          key: 'next',
          label: `Pasarlo a ${menu.year + 1}`,
          icon: 'redo',
          onPress: () => actions.moverDeAño(menu.id, menu.year + 1),
        },
        {
          key: 'del',
          label: 'Borrar',
          icon: 'delete-outline',
          destructive: true,
          onPress: () => {
            const f = menu;
            void confirmAsync({
              title: '¿Borrar este fallito?',
              message: f.text,
              confirmLabel: 'Borrar',
              destructive: true,
            }).then((ok) => ok && actions.borrar(f.id));
          },
        },
      ]
    : [];

  return (
    <View style={styles.screen}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        keyboardDismissMode="interactive"
        contentContainerStyle={styles.content}
      >
        <Text style={styles.intro}>
          Lo que salió mal, para no repetirlo. Repásalo antes de preparar el
          siguiente montaje.
        </Text>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chips}
        >
          {years.map((y) => (
            <FilterChip
              key={y}
              label={String(y)}
              selected={y === year}
              onPress={() => setYear(y)}
              accessibilityRole="tab"
            />
          ))}
        </ScrollView>

        <Text style={styles.summary}>
          {!synced && !list.length ? 'Cargando…' : summaryOf(rows)}
        </Text>

        {/* Arriba de la lista: al final, el teclado la tapaba. */}
        <AddLine
          label="Apuntar un fallito"
          placeholder={`Qué salió mal en ${year}`}
          onSubmit={(text) => actions.apuntar(list, year, text)}
        />
        {rows.length ? (
          <View style={styles.card}>
            {rows.map((f, i) => {
              const last = i === rows.length - 1;
              const isEditing = editing?.id === f.id;
              return (
                <View key={f.id} style={[styles.row, !last && styles.rowSep]}>
                  <Pressable
                    onPress={() => {
                      if (f.done) h.tap();
                      else h.success();
                      actions.marcar(f.id, !f.done);
                    }}
                    style={styles.checkHit}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: f.done }}
                    accessibilityLabel={`${f.text}: ${f.done ? 'arreglado' : 'por arreglar'}`}
                    accessibilityHint={
                      f.done
                        ? 'Toca para dejarlo por arreglar'
                        : 'Toca para marcarlo como arreglado'
                    }
                  >
                    <View style={[styles.check, f.done && styles.checkDone]}>
                      {f.done ? (
                        <MaterialIcons
                          name="check"
                          size={22}
                          color={t.accentText}
                        />
                      ) : null}
                    </View>
                  </Pressable>
                  {isEditing ? (
                    <TextInput
                      autoFocus
                      multiline
                      value={editing.text}
                      onChangeText={(text) => setEditing({ id: f.id, text })}
                      onBlur={saveEdit}
                      onSubmitEditing={saveEdit}
                      submitBehavior="blurAndSubmit"
                      returnKeyType="done"
                      style={[styles.text, styles.input]}
                      accessibilityLabel="Corregir el fallito"
                    />
                  ) : (
                    <Pressable
                      onPress={() => {
                        h.menuOpen();
                        setMenu(f);
                      }}
                      style={({ pressed }) => [
                        styles.textHit,
                        pressed && styles.pressed,
                      ]}
                      accessibilityRole="button"
                      accessibilityHint="Toca para corregirlo, pasarlo de año o borrarlo"
                    >
                      <Text style={[styles.text, f.done && styles.textDone]}>
                        {f.text}
                      </Text>
                      <ByBadge by={f.by} />
                    </Pressable>
                  )}
                </View>
              );
            })}
          </View>
        ) : null}
      </ScrollView>

      <ContextMenuSheet
        visible={!!menu}
        onClose={() => setMenu(null)}
        title={menu?.text}
        actions={menuActions}
      />
    </View>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.background },
    content: {
      padding: spacing.md,
      paddingBottom: spacing.xl,
      gap: spacing.sm,
      width: '100%',
      maxWidth: 720,
      alignSelf: 'center',
    },
    intro: { ...typography.subhead, color: t.textSecondary },
    chips: { gap: spacing.xs, paddingVertical: spacing.xs },
    summary: { ...typography.caption, color: t.textSecondary },
    card: {
      backgroundColor: t.card,
      borderRadius: radii.lg,
      overflow: 'hidden',
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: TouchTarget.live,
      paddingRight: spacing.md,
    },
    rowSep: {
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: t.separator,
    },
    checkHit: {
      width: TouchTarget.live,
      minHeight: TouchTarget.live,
      alignItems: 'center',
      justifyContent: 'center',
    },
    check: {
      width: 30,
      height: 30,
      borderRadius: radii.pillFull,
      borderWidth: 2.5,
      borderColor: t.accent,
      alignItems: 'center',
      justifyContent: 'center',
    },
    checkDone: { borderColor: t.accentSoft, backgroundColor: t.accentSoft },
    textHit: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingVertical: spacing.sm,
      minHeight: TouchTarget.live,
    },
    pressed: { opacity: 0.7 },
    text: { ...typography.body, color: t.text, flex: 1 },
    textDone: { color: t.textMuted, textDecorationLine: 'line-through' },
    input: { paddingVertical: spacing.sm },
  });
