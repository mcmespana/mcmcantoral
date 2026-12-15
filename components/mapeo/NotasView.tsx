/**
 * Incidencias y notas del mapeo (`14-mapeo-de-direcciones.md` §6): lo que ha
 * fallado («Falla: cable · DP»), lo que se ha cambiado («Medio: Beta →
 * SM58») y lo apuntado, de todo el equipo y lo último primero. Cada una
 * lleva al canal del que habla.
 */
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { MaterialIcons } from '@/components/ui/icons';
import FilterChip from '@/components/ui/FilterChip';
import { useTheme } from '@/hooks/useTheme';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { nombreCanal, type Mapeo, type NotaK } from '@/services/mapeo';
import { cuando } from './CanalDetalle';
import { h } from '@/utils/haptics';

const K_ICON = {
  falla: 'report-problem',
  cambio: 'edit',
  nota: 'notes',
} as const;

export default function NotasView({
  mapeo,
  onCanal,
  onNota,
}: {
  mapeo: Mapeo;
  onCanal: (cid: string) => void;
  onNota: (txt: string) => void;
}) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const [k, setK] = useState<NotaK | 'todo'>('todo');
  const [txt, setTxt] = useState('');
  const canales = useMemo(
    () => new Map(mapeo.canales.map((c) => [c.id, c])),
    [mapeo.canales],
  );
  const secs = useMemo(
    () => new Map(mapeo.secciones.map((s) => [s.id, s])),
    [mapeo.secciones],
  );
  const notas = [...mapeo.notas]
    .filter((n) => k === 'todo' || n.k === k)
    .sort((a, b) => b.at - a.at);
  const cuenta = (x: NotaK) => mapeo.notas.filter((n) => n.k === x).length;

  const enviar = () => {
    if (!txt.trim()) return;
    h.add();
    onNota(txt);
    setTxt('');
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.inputRow}>
        <TextInput
          value={txt}
          onChangeText={setTxt}
          placeholder="Apuntar algo («la QU-PAC va detrás del altar»)"
          placeholderTextColor={t.textMuted}
          style={[styles.input, styles.flex]}
          onSubmitEditing={enviar}
          returnKeyType="send"
          accessibilityLabel="Nota del mapeo"
        />
        <Pressable
          onPress={enviar}
          disabled={!txt.trim()}
          accessibilityRole="button"
          accessibilityLabel="Guardar nota"
          style={({ pressed }) => [
            styles.send,
            { opacity: !txt.trim() ? 0.35 : pressed ? 0.7 : 1 },
          ]}
        >
          <MaterialIcons name="send" size={20} color={t.background} />
        </Pressable>
      </View>
      <View style={styles.chips}>
        <FilterChip
          label="Todo"
          selected={k === 'todo'}
          onPress={() => setK('todo')}
        />
        <FilterChip
          label={`Fallos · ${cuenta('falla')}`}
          selected={k === 'falla'}
          onPress={() => setK('falla')}
        />
        <FilterChip
          label={`Cambios · ${cuenta('cambio')}`}
          selected={k === 'cambio'}
          onPress={() => setK('cambio')}
        />
        <FilterChip
          label={`Notas · ${cuenta('nota')}`}
          selected={k === 'nota'}
          onPress={() => setK('nota')}
        />
      </View>
      {notas.length === 0 ? (
        <Text style={styles.muted}>
          {k === 'todo'
            ? 'Aún no hay nada apuntado. Lo que falle, se cambie o se apunte en un canal sale aquí.'
            : 'Nada de esto todavía.'}
        </Text>
      ) : null}
      {notas.map((n) => {
        const c = n.c ? canales.get(n.c) : undefined;
        return (
          <Pressable
            key={n.id}
            onPress={
              c
                ? () => {
                    h.navigate();
                    onCanal(c.id);
                  }
                : undefined
            }
            accessibilityRole={c ? 'button' : undefined}
            style={({ pressed }) => [
              styles.nota,
              pressed && c && styles.pressed,
            ]}
          >
            <MaterialIcons
              name={K_ICON[n.k]}
              size={20}
              color={n.k === 'falla' ? t.danger : t.textSecondary}
            />
            <View style={styles.flex}>
              {c ? (
                <Text style={styles.canal} numberOfLines={1}>
                  {nombreCanal(c, secs.get(c.s))}
                </Text>
              ) : null}
              <Text style={styles.txt}>{n.txt}</Text>
              <Text style={styles.meta}>
                {[n.by, cuando(n.at)].filter(Boolean).join(' · ')}
              </Text>
            </View>
            {c ? (
              <MaterialIcons
                name="chevron-right"
                size={22}
                color={t.textMuted}
              />
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    flex: { flex: 1 },
    pressed: { opacity: 0.7 },
    wrap: { gap: spacing.sm },
    muted: {
      ...typography.subhead,
      color: t.textSecondary,
      paddingVertical: spacing.md,
    },
    inputRow: { flexDirection: 'row', gap: spacing.xs },
    input: {
      ...typography.body,
      color: t.text,
      backgroundColor: t.card,
      borderRadius: radii.md,
      minHeight: TouchTarget.min,
      paddingHorizontal: spacing.md,
    },
    send: {
      width: TouchTarget.min,
      height: TouchTarget.min,
      borderRadius: radii.md,
      backgroundColor: t.text,
      alignItems: 'center',
      justifyContent: 'center',
    },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
    nota: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      backgroundColor: t.card,
      borderRadius: radii.lg,
      padding: spacing.md,
      minHeight: TouchTarget.min,
    },
    canal: { ...typography.caption, color: t.textSecondary, fontWeight: '700' },
    txt: { ...typography.body, color: t.text },
    meta: { ...typography.caption, color: t.textMuted },
  });
