/**
 * Lugares y cajas del inventario técnico (`13-inventario-tecnico.md` §5.5):
 * las zonas (Iglesia, Salón de actos…) con su color de cinta y sus
 * estancias, cuánto material hay en cada una, y las cajas (Ricky, la bolsa
 * de regletas…) con lo que llevan dentro.
 *
 * - Tocar un lugar abre el inventario filtrado por él (con lo de debajo).
 * - ✎ edita el lugar (nombre, dónde cuelga, color, fuera del colegio).
 * - La primera vez, un toque crea la Iglesia y el Salón de actos con sus
 *   estancias de siempre: dar de alta los espacios se hace una vez.
 */
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import TechGate from '@/components/montaje/KeyPrompt';
import LugarSheet from '@/components/inventario/LugarSheet';
import {
  BlockTitle,
  CatIcon,
  SyncLine,
  ZoneDot,
} from '@/components/inventario/parts';
import BottomBar, { BOTTOM_BAR_SPACE } from '@/components/ui/BottomBar';
import EmptyState from '@/components/ui/EmptyState';
import AppPrimaryButton from '@/components/ui/AppPrimaryButton';
import { MaterialIcons } from '@/components/ui/icons';
import { useTheme } from '@/hooks/useTheme';
import {
  useInventarioActions,
  useInventarioIndex,
  useInventarioState,
} from '@/hooks/useInventario';
import {
  colorDe,
  contenido,
  dondeLabel,
  lugarDe,
  piezaName,
  rutaLugar,
  type Index,
  type Lugar,
  type Pieza,
} from '@/services/inventario';
import { openCantoral } from '@/utils/cantoralNavigation';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { h } from '@/utils/haptics';

/** Los espacios de siempre (usuario, 13/12/2026). */
const SEMILLA: { name: string; hijos: string[] }[] = [
  {
    name: 'Iglesia',
    hijos: [
      'Bajo coro',
      'Coro',
      'Interior del bajo coro',
      'Sala bajo las escaleras',
    ],
  },
  {
    name: 'Salón de actos',
    hijos: [
      'Cabina',
      'Escenario',
      'Almacén técnico',
      'Truss frontal',
      'Truss lateral',
    ],
  },
];

/** Unidades en cada lugar, con lo de debajo (sin lo retirado). */
function unitsByLugar(ix: Index): Map<string, number> {
  const out = new Map<string, number>();
  for (const p of ix.inv.piezas) {
    if (p.st === 'baja') continue;
    const l = lugarDe(ix, p);
    if (!l) continue;
    for (const r of rutaLugar(ix, l.id)) {
      out.set(r.id, (out.get(r.id) ?? 0) + p.qty);
    }
  }
  return out;
}

const unitsLabel = (n: number) => (n === 1 ? '1 unidad' : `${n} unidades`);

export default function LugaresScreen() {
  return (
    <TechGate>
      <LugaresBody />
    </TechGate>
  );
}

function LugaresBody() {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const insets = useSafeAreaInsets();
  const state = useInventarioState();
  const ix = useInventarioIndex();
  const actions = useInventarioActions();
  const [sheet, setSheet] = useState<{
    lugarId?: string;
    parent?: string;
  } | null>(null);

  const counts = useMemo(() => unitsByLugar(ix), [ix]);
  const zonas = ix.hijos.get('') ?? [];
  const cajas = useMemo(
    () =>
      ix.inv.piezas
        .filter((p) => p.caja && p.st !== 'baja')
        .map((p) => ({
          p,
          name: piezaName(ix, p),
          where: dondeLabel(ix, p),
          inside: contenido(ix, p.id).reduce((s, x) => s + x.qty, 0),
        }))
        .sort((a, b) => a.name.localeCompare(b.name, 'es')),
    [ix],
  );

  const openLugar = (id: string) =>
    openCantoral('Inventario', { f: JSON.stringify({ lugares: [id] }) });

  const seed = () => {
    for (const z of SEMILLA) {
      const parent = actions.saveLugar({ name: z.name });
      for (const name of z.hijos) actions.saveLugar({ name, parent });
    }
    h.success();
  };

  /** Las estancias de una zona, en árbol, con su profundidad. */
  const subTree = (zona: Lugar) => {
    const out: { lugar: Lugar; depth: number }[] = [];
    const seen = new Set<string>([zona.id]);
    const walk = (id: string, depth: number) => {
      for (const l of ix.hijos.get(id) ?? []) {
        if (seen.has(l.id)) continue;
        seen.add(l.id);
        out.push({ lugar: l, depth });
        walk(l.id, depth + 1);
      }
    };
    walk(zona.id, 0);
    return out;
  };

  const editButton = (l: Lugar) => (
    <Pressable
      onPress={() => {
        h.select();
        setSheet({ lugarId: l.id });
      }}
      hitSlop={spacing.xs}
      accessibilityRole="button"
      accessibilityLabel={`Editar ${l.name}`}
      style={({ pressed }) => [
        styles.edit,
        pressed && { backgroundColor: t.accentSoft },
      ]}
    >
      <MaterialIcons name="edit" size={20} color={t.textSecondary} />
    </Pressable>
  );

  const zoneCard = (z: Lugar) => {
    const n = counts.get(z.id) ?? 0;
    const color = colorDe(ix, z.id);
    return (
      <View key={z.id} style={styles.card}>
        <View style={styles.zoneHead}>
          <Pressable
            onPress={() => openLugar(z.id)}
            accessibilityRole="button"
            accessibilityLabel={`${z.name}, ${unitsLabel(n)}`}
            style={({ pressed }) => [
              styles.zoneMain,
              pressed && { backgroundColor: t.accentSoft },
            ]}
          >
            <ZoneDot color={color} size={14} />
            <View style={styles.flex}>
              <Text style={styles.zoneName} numberOfLines={1}>
                {z.name}
              </Text>
              <Text style={styles.meta}>
                {unitsLabel(n)}
                {z.ext ? ' · fuera del colegio' : ''}
              </Text>
            </View>
            <MaterialIcons name="chevron-right" size={24} color={t.textMuted} />
          </Pressable>
          {editButton(z)}
        </View>
        {subTree(z).map(({ lugar, depth }) => {
          const c = counts.get(lugar.id) ?? 0;
          return (
            <View key={lugar.id} style={styles.subRow}>
              <Pressable
                onPress={() => openLugar(lugar.id)}
                accessibilityRole="button"
                accessibilityLabel={`${lugar.name}, ${unitsLabel(c)}`}
                style={({ pressed }) => [
                  styles.subMain,
                  { paddingLeft: spacing.md + depth * spacing.lg },
                  pressed && { backgroundColor: t.accentSoft },
                ]}
              >
                {lugar.color ? (
                  <ZoneDot color={lugar.color} />
                ) : (
                  <View style={styles.dotGap} />
                )}
                <Text style={[styles.subName, styles.flex]} numberOfLines={1}>
                  {lugar.name}
                </Text>
                <Text style={styles.count}>{c || ''}</Text>
              </Pressable>
              {editButton(lugar)}
            </View>
          );
        })}
        <Pressable
          onPress={() => {
            h.select();
            setSheet({ parent: z.id });
          }}
          accessibilityRole="button"
          accessibilityLabel={`Añadir una estancia en ${z.name}`}
          style={({ pressed }) => [
            styles.addRow,
            pressed && { backgroundColor: t.accentSoft },
          ]}
        >
          <MaterialIcons name="add" size={20} color={t.accentText} />
          <Text style={styles.addText}>Estancia</Text>
        </Pressable>
      </View>
    );
  };

  const cajaRow = ({
    p,
    name,
    where,
    inside,
  }: {
    p: Pieza;
    name: string;
    where: string;
    inside: number;
  }) => (
    <Pressable
      key={p.id}
      onPress={() => openCantoral('Ficha', { id: p.f })}
      accessibilityRole="button"
      accessibilityLabel={`${name}, en ${where}, lleva ${unitsLabel(inside)}`}
      style={({ pressed }) => [
        styles.cajaRow,
        pressed && { backgroundColor: t.accentSoft },
      ]}
    >
      <CatIcon cat={ix.ficha.get(p.f)?.cat ?? 'cajas'} />
      <View style={styles.flex}>
        <Text style={styles.subName} numberOfLines={1}>
          {name}
        </Text>
        <Text style={styles.meta} numberOfLines={1}>
          {where}
        </Text>
      </View>
      <Text style={styles.count}>{inside ? `${inside} dentro` : 'Vacía'}</Text>
      <MaterialIcons name="chevron-right" size={22} color={t.textMuted} />
    </Pressable>
  );

  return (
    <View style={styles.screen}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[
          styles.content,
          { paddingBottom: BOTTOM_BAR_SPACE + insets.bottom + spacing.lg },
        ]}
      >
        <SyncLine online={state.online} pending={state.pending} />

        {zonas.length === 0 ? (
          <View style={styles.empty}>
            <EmptyState
              icon="place"
              title="Aún no hay lugares"
              subtitle="Las zonas (Iglesia, Salón de actos…) y sus estancias. Se dan de alta una vez y ya está."
              accentColor={t.accentText}
            />
            <AppPrimaryButton
              label="Empezar con Iglesia y Salón de actos"
              icon="auto-awesome"
              color={t.accent}
              textColor={t.onAccent}
              style={styles.bigButton}
              onPress={seed}
            />
            <AppPrimaryButton
              label="Crear una zona"
              icon="add"
              color={t.card}
              textColor={t.text}
              style={styles.bigButton}
              onPress={() => setSheet({})}
            />
          </View>
        ) : (
          zonas.map(zoneCard)
        )}

        {cajas.length ? (
          <>
            <BlockTitle title="Cajas" />
            <View style={styles.card}>{cajas.map(cajaRow)}</View>
          </>
        ) : null}
      </ScrollView>

      <BottomBar
        items={[
          {
            key: 'zona',
            icon: 'add-location-alt',
            label: 'Nueva zona',
            // Vacío, el ámbar es «Empezar con Iglesia…»: uno por pantalla.
            primary: zonas.length > 0,
            showLabel: true,
            live: true,
            onPress: () => setSheet({}),
          },
          {
            key: 'caja',
            icon: 'luggage',
            label: 'Nueva caja',
            showLabel: true,
            live: true,
            onPress: () => openCantoral('Alta', { cat: 'cajas' }),
          },
        ]}
      />

      <LugarSheet
        visible={!!sheet}
        onClose={() => setSheet(null)}
        lugarId={sheet?.lugarId}
        parent={sheet?.parent}
      />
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
    empty: { gap: spacing.sm },
    bigButton: { minHeight: TouchTarget.live },
    card: {
      backgroundColor: t.card,
      borderRadius: radii.lg,
      overflow: 'hidden',
      paddingVertical: spacing.xs,
    },
    zoneHead: { flexDirection: 'row', alignItems: 'center' },
    zoneMain: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      minHeight: TouchTarget.live,
      paddingLeft: spacing.md,
      paddingRight: spacing.xs,
    },
    zoneName: { ...typography.h3, color: t.text },
    meta: { ...typography.caption, color: t.textMuted },
    edit: {
      width: TouchTarget.min,
      height: TouchTarget.min,
      borderRadius: radii.sm,
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: spacing.xs,
    },
    subRow: {
      flexDirection: 'row',
      alignItems: 'center',
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: t.separator,
    },
    subMain: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      minHeight: TouchTarget.live,
      paddingRight: spacing.xs,
    },
    dotGap: { width: 10 },
    subName: { ...typography.body, color: t.text },
    count: {
      ...typography.subhead,
      color: t.textSecondary,
      fontVariant: ['tabular-nums'],
    },
    addRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      minHeight: TouchTarget.min,
      paddingHorizontal: spacing.md,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: t.separator,
    },
    addText: { ...typography.button, color: t.accentText },
    cajaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      minHeight: TouchTarget.live,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.xs,
    },
  });
