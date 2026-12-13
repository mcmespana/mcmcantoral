/**
 * Día de pruebas (F5, `13-inventario-tecnico.md` §5.7): lo que está por
 * probar, averiado o en reparación, en fila. De cada cosa: **funciona**
 * (vuelve a Bien), **sigue mal** (Averiado) o **retirar** (Por retirar), con
 * una nota opcional. Queda en su historial y en «visto» (probado).
 *
 * Lo probado en esta visita se queda en la lista, atenuado y con el
 * resultado, para poder deshacer el despiste con otro toque.
 */
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import TechGate from '@/components/montaje/KeyPrompt';
import {
  CatIcon,
  EstadoTag,
  SyncLine,
  estadoTone,
} from '@/components/inventario/parts';
import { MaterialIcons } from '@/components/ui/icons';
import { useTheme } from '@/hooks/useTheme';
import {
  useInventarioActions,
  useInventarioIndex,
  useInventarioState,
} from '@/hooks/useInventario';
import {
  cajaDe,
  dondeAhora,
  paraProbar,
  piezaName,
  type Pieza,
  type Prueba,
} from '@/services/inventario';
import { openCantoral } from '@/utils/cantoralNavigation';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { h } from '@/utils/haptics';
import KeyboardScroll from '@/components/ui/KeyboardScroll';

type Glyph = keyof typeof MaterialIcons.glyphMap;

export default function PruebasScreen() {
  return (
    <TechGate>
      <PruebasBody />
    </TechGate>
  );
}

const RESULTADOS: { id: Prueba; label: string; icon: Glyph }[] = [
  { id: 'funciona', label: 'Funciona', icon: 'check' },
  { id: 'mal', label: 'Sigue mal', icon: 'report-problem' },
  { id: 'retirar', label: 'Retirar', icon: 'delete-outline' },
];

function PruebasBody() {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const insets = useSafeAreaInsets();
  const ix = useInventarioIndex();
  const state = useInventarioState();
  const actions = useInventarioActions();

  // Lo probado ahora: sigue a la vista aunque ya no esté «por probar».
  const [hechas, setHechas] = useState<Record<string, Prueba>>({});
  const [nota, setNota] = useState<Record<string, string>>({});
  const [notaAbierta, setNotaAbierta] = useState<string | null>(null);

  const lista = useMemo(() => {
    const pendientes = paraProbar(ix);
    const ids = new Set(pendientes.map((p) => p.id));
    const probadas = Object.keys(hechas)
      .filter((id) => !ids.has(id))
      .map((id) => ix.pieza.get(id))
      .filter((p): p is Pieza => !!p);
    return [...pendientes, ...probadas];
  }, [ix, hechas]);

  const quedan = lista.filter((p) => !hechas[p.id]).length;

  const resolver = (p: Pieza, r: Prueba) => {
    if (r === 'funciona') h.success();
    else h.toggle();
    actions.probada(p.id, r, nota[p.id]?.trim() || undefined);
    setHechas((x) => ({ ...x, [p.id]: r }));
    setNotaAbierta((id) => (id === p.id ? null : id));
  };

  return (
    <View style={styles.screen}>
      <KeyboardScroll
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + spacing.xl },
        ]}
      >
        <SyncLine online={state.online} pending={state.pending} />
        <Text style={styles.lead}>
          {lista.length
            ? quedan
              ? `${quedan} por probar. Enchufa, prueba y toca el resultado.`
              : 'Todo probado. ¡Buen trabajo!'
            : 'No hay nada por probar ni averiado.'}
        </Text>

        {lista.map((p) => {
          const f = ix.ficha.get(p.f);
          const r = hechas[p.id];
          const caja = cajaDe(ix, p);
          const name = piezaName(ix, p);
          return (
            <View key={p.id} style={[styles.card, r && styles.cardDone]}>
              <Pressable
                onPress={() => {
                  h.tap();
                  openCantoral('Ficha', { id: p.f, pieza: p.id });
                }}
                style={({ pressed }) => [styles.top, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel={`${name}. Abrir su ficha`}
              >
                <CatIcon cat={f?.cat ?? 'otros'} dim={!!r} />
                <View style={styles.flex}>
                  <Text style={styles.title} numberOfLines={2}>
                    {name}
                    {p.qty > 1 ? ` ×${p.qty}` : ''}
                  </Text>
                  <Text style={styles.meta} numberOfLines={1}>
                    {caja ? `En ${piezaName(ix, caja)} · ` : ''}
                    {dondeAhora(ix, p)}
                    {p.code ? ` · ${p.code}` : ''}
                  </Text>
                  <EstadoTag st={p.st} small />
                </View>
              </Pressable>
              {p.note ? (
                <Text style={styles.note} numberOfLines={3}>
                  {p.note}
                </Text>
              ) : null}

              {notaAbierta === p.id ? (
                <TextInput
                  value={nota[p.id] ?? ''}
                  onChangeText={(v) => setNota((x) => ({ ...x, [p.id]: v }))}
                  placeholder="Qué le pasa (opcional)"
                  placeholderTextColor={t.textMuted}
                  style={styles.input}
                  autoFocus
                />
              ) : (
                <Pressable
                  onPress={() => {
                    h.select();
                    setNotaAbierta(p.id);
                  }}
                  style={styles.addNote}
                  accessibilityRole="button"
                >
                  <MaterialIcons
                    name="edit-note"
                    size={18}
                    color={t.textSecondary}
                  />
                  <Text style={styles.meta}>
                    {nota[p.id]?.trim() ? nota[p.id] : 'Añadir una nota'}
                  </Text>
                </Pressable>
              )}

              <View style={styles.actions}>
                {RESULTADOS.map((x) => {
                  const on = r === x.id;
                  const color =
                    x.id === 'funciona'
                      ? t.success
                      : estadoTone(t, x.id === 'mal' ? 'averiado' : 'retirar');
                  return (
                    <Pressable
                      key={x.id}
                      onPress={() => resolver(p, x.id)}
                      style={({ pressed }) => [
                        styles.action,
                        on && [styles.actionOn, { borderColor: color }],
                        pressed && styles.pressed,
                      ]}
                      accessibilityRole="button"
                      accessibilityState={{ selected: on }}
                      accessibilityLabel={`${name}: ${x.label}`}
                    >
                      <MaterialIcons
                        name={x.icon}
                        size={20}
                        color={on || !r ? color : t.textMuted}
                      />
                      <Text
                        style={[styles.actionText, on && { color }]}
                        numberOfLines={1}
                      >
                        {x.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          );
        })}
      </KeyboardScroll>
    </View>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.background },
    content: {
      padding: spacing.md,
      gap: spacing.sm,
      width: '100%',
      maxWidth: 720,
      alignSelf: 'center',
    },
    flex: { flex: 1 },
    pressed: { opacity: 0.7 },
    lead: { ...typography.body, color: t.textSecondary },
    meta: { ...typography.caption, color: t.textSecondary },
    card: {
      backgroundColor: t.card,
      borderRadius: radii.lg,
      padding: spacing.md,
      gap: spacing.sm,
    },
    cardDone: { opacity: 0.75 },
    top: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
    title: { ...typography.title, color: t.text },
    note: { ...typography.subhead, color: t.textSecondary },
    addNote: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      minHeight: TouchTarget.min,
    },
    input: {
      ...typography.body,
      color: t.text,
      backgroundColor: t.cardRaised,
      borderRadius: radii.md,
      paddingHorizontal: spacing.md,
      minHeight: TouchTarget.min,
    },
    actions: { flexDirection: 'row', gap: spacing.sm },
    action: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.xs,
      minHeight: TouchTarget.live,
      borderRadius: radii.md,
      backgroundColor: t.cardRaised,
      borderWidth: 2,
      borderColor: 'transparent',
    },
    actionOn: { backgroundColor: t.backgroundSunken },
    actionText: { ...typography.subhead, color: t.text },
  });
