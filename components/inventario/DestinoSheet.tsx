/**
 * Elegir dónde va algo (`13-inventario-tecnico.md` §5.3-§5.5): un **lugar**
 * del árbol (Iglesia › Coro) o una **caja** (Ricky, la bolsa de regletas),
 * o «Sin sitio» si se permite. Lo usan el contexto del alta en ráfaga y
 * «Mover a…».
 *
 * - Con buscador (sin tildes) arriba: lugares y cajas por nombre.
 * - Las cajas que no valen (las que se mueven, o las que van dentro de
 *   ellas) no salen (`cabeEn`).
 * - «＋ Nuevo lugar» se crea aquí mismo (nombre y dónde cuelga) y queda
 *   elegido: así no se pierde lo que se estaba haciendo.
 */
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import BottomSheet from '@/components/BottomSheet';
import SheetScrollView from '@/components/sheet/sheetScroll';
import AppPrimaryButton from '@/components/ui/AppPrimaryButton';
import { MaterialIcons } from '@/components/ui/icons';
import {
  CatIcon,
  ChipStrip,
  Choice,
  ZoneDot,
} from '@/components/inventario/parts';
import { useTheme } from '@/hooks/useTheme';
import {
  useInventarioActions,
  useInventarioIndex,
} from '@/hooks/useInventario';
import {
  cabeEn,
  colorDe,
  dondeLabel,
  fold,
  lugarLabel,
  piezaName,
  type Destino,
  type Index,
  type Lugar,
  type Pieza,
} from '@/services/inventario';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { h } from '@/utils/haptics';

/** El árbol de lugares en orden, con su profundidad. */
function tree(ix: Index): { lugar: Lugar; depth: number }[] {
  const out: { lugar: Lugar; depth: number }[] = [];
  const seen = new Set<string>();
  const walk = (parent: string, depth: number) => {
    for (const l of ix.hijos.get(parent) ?? []) {
      if (seen.has(l.id)) continue;
      seen.add(l.id);
      out.push({ lugar: l, depth });
      walk(l.id, depth + 1);
    }
  };
  walk('', 0);
  return out;
}

export default function DestinoSheet({
  visible,
  onClose,
  onCloseComplete,
  title = '¿Dónde va?',
  value,
  excluding = [],
  allowNone,
  onPick,
}: {
  visible: boolean;
  onClose: () => void;
  onCloseComplete?: () => void;
  title?: string;
  value?: Destino;
  /** Las piezas que se mueven: ni ellas ni lo suyo valen como caja. */
  excluding?: string[];
  allowNone?: boolean;
  onPick: (d: Destino) => void;
}) {
  const t = useTheme();
  const styles = createStyles(t);
  const ix = useInventarioIndex();
  const actions = useInventarioActions();
  const [q, setQ] = useState('');
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newParent, setNewParent] = useState<string | undefined>(undefined);

  // Limpio cada vez que se abre.
  const [lastVisible, setLastVisible] = useState(visible);
  if (visible !== lastVisible) {
    setLastVisible(visible);
    if (visible) {
      setQ('');
      setCreating(false);
      setNewName('');
      setNewParent(value && 'lugar' in value ? value.lugar : undefined);
    }
  }

  const lugares = useMemo(() => tree(ix), [ix]);
  const cajas = useMemo(
    () =>
      ix.inv.piezas.filter(
        (p) =>
          p.caja &&
          p.st !== 'baja' &&
          !excluding.some((id) => !cabeEn(ix, id, p.id)),
      ),
    [ix, excluding],
  );

  const needle = fold(q.trim());
  const shownLugares = needle
    ? lugares.filter(({ lugar }) =>
        fold(lugarLabel(ix, lugar.id)).includes(needle),
      )
    : lugares;
  const shownCajas = needle
    ? cajas.filter((p) =>
        fold(`${piezaName(ix, p)} ${dondeLabel(ix, p)}`).includes(needle),
      )
    : cajas;

  const isSel = (d: Destino) =>
    !d
      ? value === null
      : !!value &&
        ('lugar' in d
          ? 'lugar' in value && value.lugar === d.lugar
          : 'dentro' in value && value.dentro === d.dentro);

  const pick = (d: Destino) => {
    h.select();
    onPick(d);
  };

  const create = () => {
    const name = newName.trim();
    if (!name) return;
    const id = actions.saveLugar({
      name,
      ...(newParent && ix.lugar.has(newParent) ? { parent: newParent } : {}),
    });
    h.success();
    onPick({ lugar: id });
  };

  const row = (
    key: string,
    d: Destino,
    content: React.ReactNode,
    label: string,
    depth = 0,
  ) => {
    const sel = isSel(d);
    return (
      <Pressable
        key={key}
        onPress={() => pick(d)}
        accessibilityRole="button"
        accessibilityState={{ selected: sel }}
        accessibilityLabel={label}
        style={({ pressed }) => [
          styles.row,
          { paddingLeft: spacing.md + depth * spacing.lg },
          pressed && { backgroundColor: t.accentSoft },
        ]}
      >
        {content}
        {sel ? (
          <MaterialIcons name="check" size={22} color={t.accentText} />
        ) : null}
      </Pressable>
    );
  };

  const cajaRow = (p: Pieza) => {
    const f = ix.ficha.get(p.f);
    const name = piezaName(ix, p);
    const where = dondeLabel(ix, p);
    return row(
      `c:${p.id}`,
      { dentro: p.id },
      <>
        <CatIcon cat={f?.cat ?? 'cajas'} />
        <View style={styles.flex}>
          <Text style={styles.name} numberOfLines={1}>
            {name}
          </Text>
          <Text style={styles.meta} numberOfLines={1}>
            {where}
          </Text>
        </View>
      </>,
      `${name}, en ${where}`,
    );
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      onCloseComplete={onCloseComplete}
      title={title}
    >
      <TextInput
        value={q}
        onChangeText={setQ}
        placeholder="Buscar lugar o caja"
        placeholderTextColor={t.textMuted}
        style={styles.search}
        autoCorrect={false}
        clearButtonMode="while-editing"
        accessibilityLabel="Buscar lugar o caja"
      />
      <SheetScrollView keyboardShouldPersistTaps="handled">
        {allowNone && !needle
          ? row(
              'none',
              null,
              <>
                <View style={styles.dotSlot}>
                  <MaterialIcons
                    name="help-outline"
                    size={20}
                    color={t.textMuted}
                  />
                </View>
                <Text style={[styles.name, styles.flex]}>Sin sitio</Text>
              </>,
              'Sin sitio',
            )
          : null}

        {shownLugares.length ? (
          <Text style={styles.section}>Lugares</Text>
        ) : null}
        {shownLugares.map(({ lugar, depth }) => {
          const label = needle ? lugarLabel(ix, lugar.id) : lugar.name;
          return row(
            `l:${lugar.id}`,
            { lugar: lugar.id },
            <>
              <View style={styles.dotSlot}>
                <ZoneDot color={colorDe(ix, lugar.id)} size={12} />
              </View>
              <Text
                style={[styles.name, styles.flex, depth === 0 && styles.zone]}
                numberOfLines={1}
              >
                {label}
              </Text>
            </>,
            lugarLabel(ix, lugar.id),
            needle ? 0 : depth,
          );
        })}

        {creating ? (
          <View style={styles.create}>
            <TextInput
              value={newName}
              onChangeText={setNewName}
              placeholder="Nombre del lugar nuevo"
              placeholderTextColor={t.textMuted}
              style={styles.input}
              autoFocus
              autoCapitalize="sentences"
              maxLength={80}
              returnKeyType="done"
              onSubmitEditing={create}
              accessibilityLabel="Nombre del lugar nuevo"
            />
            <Text style={styles.label}>Dentro de</Text>
            <ChipStrip>
              <Choice
                label="Arriba del todo"
                selected={!newParent}
                onPress={() => setNewParent(undefined)}
                onCard
              />
              {lugares.map(({ lugar }) => (
                <Choice
                  key={lugar.id}
                  label={lugarLabel(ix, lugar.id)}
                  selected={newParent === lugar.id}
                  onPress={() => setNewParent(lugar.id)}
                  onCard
                />
              ))}
            </ChipStrip>
            <AppPrimaryButton
              label="Crear y elegir"
              icon="add"
              disabled={!newName.trim()}
              color={t.accent}
              textColor={t.onAccent}
              style={styles.button}
              onPress={create}
            />
          </View>
        ) : (
          <Pressable
            onPress={() => {
              h.select();
              setCreating(true);
              if (q.trim()) setNewName(q.trim());
            }}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.row,
              pressed && { backgroundColor: t.accentSoft },
            ]}
          >
            <View style={styles.dotSlot}>
              <MaterialIcons name="add" size={22} color={t.accentText} />
            </View>
            <Text style={[styles.name, styles.flex, { color: t.accentText }]}>
              Nuevo lugar
            </Text>
          </Pressable>
        )}

        {shownCajas.length ? <Text style={styles.section}>Cajas</Text> : null}
        {shownCajas.map(cajaRow)}

        {needle && !shownLugares.length && !shownCajas.length ? (
          <Text style={styles.empty}>
            Nada con «{q.trim()}». Créalo con «Nuevo lugar».
          </Text>
        ) : null}
      </SheetScrollView>
    </BottomSheet>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    flex: { flex: 1 },
    search: {
      ...typography.body,
      color: t.text,
      backgroundColor: t.cardRaised,
      borderRadius: radii.md,
      paddingHorizontal: spacing.md,
      minHeight: TouchTarget.min,
      marginBottom: spacing.sm,
    },
    section: {
      ...typography.sectionLabel,
      color: t.textSecondary,
      marginTop: spacing.md,
      marginBottom: spacing.xs,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      minHeight: TouchTarget.live,
      paddingRight: spacing.md,
      borderRadius: radii.md,
    },
    dotSlot: { width: 24, alignItems: 'center' },
    name: { ...typography.body, color: t.text },
    zone: { fontWeight: '700' },
    meta: { ...typography.caption, color: t.textMuted },
    create: {
      backgroundColor: t.card,
      borderRadius: radii.lg,
      padding: spacing.md,
      marginTop: spacing.sm,
    },
    label: {
      ...typography.sectionLabel,
      color: t.textSecondary,
      marginTop: spacing.md,
      marginBottom: spacing.xs,
    },
    input: {
      ...typography.body,
      color: t.text,
      backgroundColor: t.cardRaised,
      borderRadius: radii.md,
      paddingHorizontal: spacing.md,
      minHeight: TouchTarget.live,
    },
    button: { marginTop: spacing.md, minHeight: TouchTarget.live },
    empty: {
      ...typography.caption,
      color: t.textMuted,
      paddingVertical: spacing.md,
      textAlign: 'center',
    },
  });
