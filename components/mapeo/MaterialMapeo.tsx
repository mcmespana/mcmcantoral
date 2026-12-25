/**
 * El material del mapeo (`14-mapeo-de-direcciones.md` §5): cuántos micros,
 * cajas de inyección y cables hacen falta, sacado de la columna «Medio», y
 * cuántos hay en el inventario de lo que se parece.
 *
 * - Lo que pone el documento y lo **deducido** por la app (el cable XLR de
 *   cada micro con cable hasta su caja), separado y dicho.
 * - El inventario es una pista: se enseñan las fichas que se parecen, para
 *   que una persona decida. Aquí no se escribe en el inventario (añadirlo de
 *   golpe al material del montaje es la siguiente iteración).
 */
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialIcons } from '@/components/ui/icons';
import { useTheme } from '@/hooks/useTheme';
import { useInventarioIndex } from '@/hooks/useInventario';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import {
  enInventario,
  material,
  usoCorto,
  type FichaBusqueda,
  type LineaK,
  type LineaMaterial,
  type Mapeo,
} from '@/services/mapeo';
import { totalFicha } from '@/services/inventario';
import { mono, type Glyph } from './parts';
import { h } from '@/utils/haptics';

const K_ICON: Record<LineaK, Glyph> = {
  micro: 'mic',
  caja: 'settings-input-component',
  cable: 'cable',
  otro: 'category',
};
const K_TITULO: Record<LineaK, string> = {
  micro: 'Micros y fuentes',
  caja: 'Cajas de inyección',
  cable: 'Cables',
  otro: 'Otras cosas',
};

export default function MaterialMapeo({
  mapeo,
  onCanal,
}: {
  mapeo: Mapeo;
  onCanal: (cid: string) => void;
}) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const ix = useInventarioIndex();
  const lineas = useMemo(() => material(mapeo), [mapeo]);
  const fichas: FichaBusqueda[] = useMemo(
    () =>
      ix.inv.fichas.map((f) => ({
        id: f.id,
        name: f.name,
        texto: [f.name, f.marca, f.modelo, f.tipo].filter(Boolean).join(' '),
      })),
    [ix],
  );
  const inv = useMemo(
    () =>
      new Map(
        lineas.map((l) => [
          l.key,
          enInventario(l, fichas, (id) => totalFicha(ix, id)),
        ]),
      ),
    [lineas, fichas, ix],
  );
  const [abierta, setAbierta] = useState<string | null>(null);
  const canales = useMemo(
    () => new Map(mapeo.canales.map((c) => [c.id, c])),
    [mapeo.canales],
  );

  const total = lineas.reduce((s, l) => s + l.n, 0);
  const faltan = lineas.filter((l) => {
    const e = inv.get(l.key);
    return e && e.n < l.n;
  }).length;

  if (!lineas.length) {
    return (
      <Text style={styles.muted}>
        La columna «Medio» no dice qué material hace falta.
      </Text>
    );
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.summary}>
        <Text style={styles.summaryBig}>{total}</Text>
        <Text style={styles.summaryText}>
          cosas para llevar, sacadas del mapeo
          {faltan ? ` · en ${faltan} hay menos en el inventario` : ''}.
          Compruébalo: es una cuenta, no una lista de carga.
        </Text>
      </View>
      {(['micro', 'caja', 'cable', 'otro'] as LineaK[]).map((k) => {
        const list = lineas.filter((l) => l.k === k);
        if (!list.length) return null;
        return (
          <View key={k} style={styles.group}>
            <Text style={styles.groupTitle} accessibilityRole="header">
              {K_TITULO[k]}
            </Text>
            <View style={styles.list}>
              {list.map((l) => (
                <Linea
                  key={l.key}
                  l={l}
                  inv={inv.get(l.key) ?? null}
                  abierta={abierta === l.key}
                  onToggle={() => {
                    h.toggle();
                    setAbierta((a) => (a === l.key ? null : l.key));
                  }}
                  usos={l.canales
                    .map((cid) => canales.get(cid))
                    .filter((c) => !!c)
                    .map((c) => ({ id: c.id, label: usoCorto(c) }))}
                  onCanal={onCanal}
                />
              ))}
            </View>
          </View>
        );
      })}
    </View>
  );
}

function Linea({
  l,
  inv,
  abierta,
  onToggle,
  usos,
  onCanal,
}: {
  l: LineaMaterial;
  inv: ReturnType<typeof enInventario>;
  abierta: boolean;
  onToggle: () => void;
  usos: { id: string; label: string }[];
  onCanal: (cid: string) => void;
}) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const corto = inv && inv.n < l.n;
  const invText = !inv
    ? 'No sale en el inventario'
    : corto
      ? `En el inventario: ${inv.n} (faltan ${l.n - inv.n})`
      : `En el inventario: ${inv.n}`;
  return (
    <View style={styles.row}>
      <Pressable
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityState={{ expanded: abierta }}
        accessibilityLabel={`${l.n} ${l.label}. ${invText}`}
        style={({ pressed }) => [styles.rowHead, pressed && styles.pressed]}
      >
        <Text style={styles.n}>{l.n}</Text>
        <MaterialIcons name={K_ICON[l.k]} size={22} color={t.textSecondary} />
        <View style={styles.flex}>
          <Text style={styles.label}>{l.label}</Text>
          <Text
            style={[
              styles.inv,
              corto && { color: t.danger },
              !inv && { color: t.textMuted },
            ]}
          >
            {invText}
            {l.deducido ? ' · calculado por la app' : ''}
            {l.alternativas?.length ? ` · o ${l.alternativas.join(', ')}` : ''}
          </Text>
        </View>
        <MaterialIcons
          name={abierta ? 'expand-less' : 'expand-more'}
          size={22}
          color={t.textMuted}
        />
      </Pressable>
      {abierta ? (
        <View style={styles.body}>
          {inv?.fichas.length ? (
            <Text style={styles.muted}>
              Se parece a:{' '}
              {inv.fichas.map((f) => `${f.name} (${f.n})`).join(', ')}
            </Text>
          ) : null}
          <View style={styles.usos}>
            {usos.map((u) => (
              <Pressable
                key={u.id}
                onPress={() => {
                  h.navigate();
                  onCanal(u.id);
                }}
                hitSlop={spacing.xs}
                style={({ pressed }) => [styles.uso, pressed && styles.pressed]}
                accessibilityRole="button"
                accessibilityLabel={`Ver el canal de ${u.label}`}
              >
                <Text style={styles.usoText} numberOfLines={1}>
                  {u.label}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      ) : null}
    </View>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    flex: { flex: 1 },
    pressed: { opacity: 0.7 },
    wrap: { gap: spacing.lg },
    muted: { ...typography.subhead, color: t.textSecondary },
    summary: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      backgroundColor: t.card,
      borderRadius: radii.lg,
      padding: spacing.md,
    },
    summaryBig: {
      ...typography.h1,
      color: t.text,
      fontVariant: ['tabular-nums'],
    },
    summaryText: { ...typography.subhead, color: t.textSecondary, flex: 1 },
    group: { gap: spacing.sm },
    groupTitle: { ...typography.sectionLabel, color: t.textSecondary },
    list: { gap: spacing.xs },
    row: { backgroundColor: t.card, borderRadius: radii.lg },
    rowHead: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      minHeight: TouchTarget.live,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
    },
    n: {
      ...typography.h3,
      fontFamily: mono,
      color: t.text,
      minWidth: 32,
      textAlign: 'right',
      fontVariant: ['tabular-nums'],
    },
    label: { ...typography.title, color: t.text },
    inv: { ...typography.caption, color: t.textSecondary },
    body: {
      paddingHorizontal: spacing.md,
      paddingBottom: spacing.md,
      gap: spacing.sm,
    },
    usos: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
    uso: {
      backgroundColor: t.backgroundSunken,
      borderRadius: radii.sm,
      paddingHorizontal: spacing.sm,
      minHeight: 36,
      justifyContent: 'center',
      maxWidth: 220,
    },
    usoText: { ...typography.subhead, color: t.text },
  });
