/**
 * Una fila del inventario (`13-inventario-tecnico.md` §5.2): una ficha en un
 * grupo. Icono de categoría, nombre y «×24»; debajo, dónde está (punto del
 * color de la zona) y lo que pide atención (averiado, fuera…).
 *
 * - Tocar = la ficha. Mantener = elegir varias (la barra cambia).
 * - Eligiendo, tocar marca o desmarca; la marca va a la izquierda.
 */
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PressableFeedback } from 'heroui-native';
import { MaterialIcons } from '@/components/ui/icons';
import { CatIcon, EstadoTag, ZoneDot } from '@/components/inventario/parts';
import { useTheme } from '@/hooks/useTheme';
import { TouchTarget } from '@/constants/theme';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { specsLine, type Fila } from '@/services/inventario';
import { h } from '@/utils/haptics';

export default function InvRow({
  fila,
  showWhere,
  selecting,
  selected,
  onPress,
  onLongPress,
}: {
  fila: Fila;
  /** Enseñar dónde está (no hace falta si el grupo ya es el sitio). */
  showWhere: boolean;
  selecting: boolean;
  selected: boolean;
  onPress: () => void;
  onLongPress: () => void;
}) {
  const t = useTheme();
  const styles = createStyles(t);
  const { ficha, qty, sitios, avisos, fuera, piezas } = fila;
  const single = piezas.length === 1 ? piezas[0] : null;
  // Con nombre propio («Ricky»), la ficha («Flight case») va debajo.
  const name = fila.title ?? ficha.name;
  const sub = [
    fila.title && fila.title !== ficha.name ? ficha.name : '',
    ficha.marca && !ficha.name.includes(ficha.marca)
      ? [ficha.marca, ficha.modelo].filter(Boolean).join(' ')
      : '',
    !fila.title && single?.alias && single.alias !== ficha.name
      ? `«${single.alias}»`
      : '',
    single?.code ? single.code : '',
  ]
    .filter(Boolean)
    .join(' · ');
  const spec = specsLine(ficha.cat, ficha.tipo, ficha.specs);
  const where = sitios[0];

  return (
    <PressableFeedback
      onPress={onPress}
      onLongPress={() => {
        h.menuOpen();
        onLongPress();
      }}
      style={[styles.row, selected && styles.rowSelected]}
      accessibilityRole="button"
      accessibilityState={selecting ? { selected } : undefined}
      accessibilityLabel={[
        name,
        qty > 1 ? `${qty} unidades` : '',
        showWhere && where ? where.label : '',
        avisos.length ? avisos.join(', ') : '',
        fuera ? `${fuera} fuera` : '',
      ]
        .filter(Boolean)
        .join(', ')}
      accessibilityHint={
        selecting
          ? 'Toca para elegirla o quitarla'
          : 'Mantén pulsado para elegir varias'
      }
    >
      <PressableFeedback.Highlight />
      {selecting ? (
        <MaterialIcons
          name={selected ? 'check-circle' : 'radio-button-unchecked'}
          size={26}
          color={selected ? t.accentText : t.textMuted}
        />
      ) : null}
      <CatIcon cat={ficha.cat} />
      <View style={styles.body}>
        <View style={styles.titleLine}>
          <Text style={styles.name} numberOfLines={2}>
            {name}
          </Text>
          {qty > 1 ? <Text style={styles.qty}>×{qty}</Text> : null}
        </View>
        {sub || (spec && !ficha.name.includes(spec)) ? (
          <Text style={styles.meta} numberOfLines={1}>
            {sub || spec}
          </Text>
        ) : null}
        {showWhere && where ? (
          <View style={styles.whereLine}>
            <ZoneDot color={where.color} size={8} />
            <Text style={styles.meta} numberOfLines={1}>
              {sitios.length > 1
                ? `${where.qty} en ${shortWhere(where.label)} · +${sitios.length - 1} sitio${sitios.length > 2 ? 's' : ''}`
                : where.label}
            </Text>
          </View>
        ) : null}
        {avisos.length || fuera ? (
          <View style={styles.tags}>
            {avisos.map((st) => (
              <EstadoTag key={st} st={st} small />
            ))}
            {fuera ? <Text style={styles.fuera}>{fuera} fuera</Text> : null}
          </View>
        ) : null}
      </View>
      {!selecting ? (
        <MaterialIcons name="chevron-right" size={22} color={t.textMuted} />
      ) : null}
    </PressableFeedback>
  );
}

/** El último trozo del camino: «Ricky» en vez de «Salón › Almacén › Ricky». */
export function shortWhere(label: string): string {
  const parts = label.split(' › ');
  return parts[parts.length - 1];
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      minHeight: TouchTarget.live + spacing.sm,
      paddingVertical: spacing.sm,
      paddingHorizontal: spacing.md,
      backgroundColor: t.card,
      overflow: 'hidden',
    },
    rowSelected: { backgroundColor: t.accentSoftSolid },
    body: { flex: 1, gap: 2 },
    titleLine: {
      flexDirection: 'row',
      alignItems: 'baseline',
      gap: spacing.sm,
    },
    name: { ...typography.title, color: t.text, flexShrink: 1 },
    qty: {
      ...typography.title,
      color: t.textSecondary,
      fontVariant: ['tabular-nums'],
    },
    meta: { ...typography.caption, color: t.textSecondary, flexShrink: 1 },
    whereLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
    tags: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
      marginTop: 2,
    },
    fuera: {
      ...typography.footnote,
      fontWeight: '600',
      color: t.accentText,
    },
  });
