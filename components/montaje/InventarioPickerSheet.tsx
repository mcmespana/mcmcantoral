/**
 * «Del inventario» (`13-inventario-tecnico.md` §5.6, F4): pedir material del
 * inventario para un montaje. Buscador, lo de siempre por categoría (las
 * cajas y lo que tiene mote, cada uno en su fila: «Ricky»), cuántas quedan
 * libres (lo que tiene otro montaje no cuenta) y un contador por fila.
 *
 * Tocar la fila suma una; el contador afina. «Añadir N» crea las líneas con
 * su `ref`; lo que ya estaba en la lista sube de unidades.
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
import EmptyState from '@/components/ui/EmptyState';
import { MaterialIcons } from '@/components/ui/icons';
import { CatIcon } from '@/components/inventario/parts';
import { Stepper } from '@/components/montaje/ItemSheet';
import { useTheme } from '@/hooks/useTheme';
import { useInventarioIndex } from '@/hooks/useInventario';
import { agrupar, filtrar, NO_FILTER, type Fila } from '@/services/inventario';
import {
  libresDeFila,
  lineaDeFila,
  sitioDeRef,
  refDeFila,
  type NuevaLinea,
} from '@/services/montaje/inventario';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { h } from '@/utils/haptics';
import SheetScrollView from '@/components/sheet/sheetScroll';

export default function InventarioPickerSheet({
  visible,
  onClose,
  selfUso,
  onAdd,
}: {
  visible: boolean;
  onClose: () => void;
  /** El montaje: lo que ya tiene cuenta como libre. */
  selfUso?: string;
  onAdd: (lineas: NuevaLinea[]) => void;
}) {
  const t = useTheme();
  const styles = createStyles(t);
  const { height } = useWindowDimensions();
  const ix = useInventarioIndex();
  const [q, setQ] = useState('');
  const [picks, setPicks] = useState<Map<string, { fila: Fila; n: number }>>(
    new Map(),
  );

  // Se vacía al ABRIR (patrón de React para «cambiar estado cuando cambia
  // una prop»).
  const [lastVisible, setLastVisible] = useState(visible);
  if (visible !== lastVisible) {
    setLastVisible(visible);
    if (visible) {
      setQ('');
      setPicks(new Map());
    }
  }

  const grupos = useMemo(
    () => agrupar(ix, filtrar(ix, { ...NO_FILTER, q }), 'categoria'),
    [ix, q],
  );

  const setN = (fila: Fila, n: number) =>
    setPicks((prev) => {
      const next = new Map(prev);
      if (n <= 0) next.delete(fila.key);
      else next.set(fila.key, { fila, n });
      return next;
    });

  const total = [...picks.values()].reduce((s, p) => s + p.n, 0);
  const empty = ix.inv.piezas.length === 0;

  const row = (fila: Fila) => {
    const { total: units, libres } = libresDeFila(ix, fila, selfUso);
    const n = picks.get(fila.key)?.n ?? 0;
    // Una pieza concreta (Ricky) es una sola.
    const max = refDeFila(fila).p ? 1 : Math.max(units, 1);
    const name = fila.title ?? fila.ficha.name;
    const where = sitioDeRef(ix, refDeFila(fila), selfUso);
    const sub = [
      fila.title && fila.title !== fila.ficha.name ? fila.ficha.name : '',
      units > 1 || libres < units
        ? libres === units
          ? `${units} unidades`
          : `${libres} libres de ${units}`
        : '',
      where ?? '',
    ].filter(Boolean);
    return (
      <View key={fila.key} style={[styles.row, n > 0 && styles.rowOn]}>
        <Pressable
          onPress={() => {
            if (n >= max) {
              h.limit();
              return;
            }
            h.select();
            setN(fila, n + 1);
          }}
          style={({ pressed }) => [styles.rowMain, pressed && styles.pressed]}
          accessibilityRole="button"
          accessibilityLabel={`${name}${sub.length ? `, ${sub.join(', ')}` : ''}${n ? `, ${n} pedidas` : ''}`}
          accessibilityHint="Toca para pedir una más"
        >
          <CatIcon cat={fila.ficha.cat} />
          <View style={styles.body}>
            <Text style={styles.name} numberOfLines={2}>
              {name}
            </Text>
            {sub.length ? (
              <Text
                style={[styles.sub, libres < units && styles.subWarn]}
                numberOfLines={2}
              >
                {sub.join(' · ')}
              </Text>
            ) : null}
          </View>
        </Pressable>
        {n > 0 ? (
          <Stepper
            value={n}
            min={0}
            max={max}
            onChange={(v) => setN(fila, v)}
            label={`Cuántas de ${name}`}
          />
        ) : (
          <MaterialIcons name="add" size={24} color={t.accentText} />
        )}
      </View>
    );
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} title="Del inventario">
      <TextInput
        value={q}
        onChangeText={setQ}
        placeholder="Buscar: sm58, xlr, ricky…"
        placeholderTextColor={t.textMuted}
        style={styles.search}
        autoCorrect={false}
        returnKeyType="search"
        accessibilityLabel="Buscar en el inventario"
      />
      <SheetScrollView
        style={{ maxHeight: height * 0.58 }}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
      >
        {empty ? (
          <EmptyState
            icon="inventory-2"
            title="El inventario está vacío"
            subtitle="Da de alta el material en Equipo técnico › Dar de alta."
            accentColor={t.accentText}
          />
        ) : grupos.length === 0 ? (
          <Text style={styles.none}>Nada con «{q}».</Text>
        ) : (
          grupos.map((g) => (
            <View key={g.key}>
              <Text style={styles.group}>{g.title}</Text>
              <View style={styles.card}>{g.filas.map(row)}</View>
            </View>
          ))
        )}
      </SheetScrollView>
      <AppPrimaryButton
        label={
          total
            ? `Añadir ${total} ${total === 1 ? 'cosa' : 'cosas'}`
            : 'Elige qué llevar'
        }
        icon="playlist-add"
        disabled={!total}
        color={t.accent}
        textColor={t.onAccent}
        style={styles.button}
        onPress={() => {
          if (!total) return;
          h.success();
          onAdd(
            [...picks.values()].map(({ fila, n }) =>
              lineaDeFila(ix, fila, n, selfUso),
            ),
          );
          onClose();
        }}
      />
    </BottomSheet>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    search: {
      ...typography.body,
      color: t.text,
      backgroundColor: t.cardRaised,
      borderRadius: radii.md,
      paddingHorizontal: spacing.md,
      minHeight: TouchTarget.live,
      marginBottom: spacing.sm,
    },
    content: { paddingBottom: spacing.md, gap: spacing.xs },
    group: {
      ...typography.sectionLabel,
      color: t.textSecondary,
      marginTop: spacing.sm,
      marginBottom: spacing.xs,
    },
    card: {
      backgroundColor: t.cardRaised,
      borderRadius: radii.lg,
      overflow: 'hidden',
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingRight: spacing.sm,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: t.separator,
    },
    rowOn: { backgroundColor: t.accentSoft },
    rowMain: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      minHeight: TouchTarget.live,
      paddingVertical: spacing.xs,
      paddingLeft: spacing.md,
    },
    pressed: { opacity: 0.7 },
    body: { flex: 1, gap: 2 },
    name: { ...typography.title, color: t.text },
    sub: { ...typography.caption, color: t.textSecondary },
    subWarn: { color: t.accentText },
    none: {
      ...typography.body,
      color: t.textMuted,
      textAlign: 'center',
      paddingVertical: spacing.lg,
    },
    button: { marginTop: spacing.sm, minHeight: TouchTarget.live },
  });
