/**
 * Las vistas Mesa y Escenario del mapeo (`14-mapeo-de-direcciones.md` §6) y
 * sus bloques: tiras de fader por bloques de 4, tarjetas de DCA, la cabecera
 * de cada caja, las tablas tal cual y las pastillas de la cabecera. Cada
 * canal lo pinta la pantalla (`card` / `grid`), que sabe abrirlo y marcarlo.
 */
import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialIcons } from '@/components/ui/icons';
import { mono } from '@/components/mapeo/parts';
import { useTheme } from '@/hooks/useTheme';
import {
  estadoDe,
  faderLabel,
  type Canal,
  type Mapeo,
  type Seccion,
} from '@/services/mapeo';
import {
  bancos,
  escenario,
  type DcaInfo,
  type Filtro,
  type GrupoEscenario,
} from '@/services/mapeo/vistas';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { h } from '@/utils/haptics';

const useStyles = () => {
  const t = useTheme();
  return { t, styles: useMemo(() => createStyles(t), [t]) };
};

type Grid = (cs: Canal[]) => React.ReactNode;

/**
 * Mesa: los bancos de entradas (en tiras, por bloques de 4, como en la
 * mesa, si hay sitio y no se filtra), los DCA, las salidas y las tablas.
 */
export function VistaMesa({
  mapeo,
  filtro,
  tiras,
  mitad,
  dosCol,
  dcas,
  sec,
  visible,
  card,
  grid,
  onCanal,
}: {
  mapeo: Mapeo;
  filtro: Filtro;
  tiras: boolean;
  /** Dos bloques de 4 por fila (iPad apaisado, escritorio). */
  mitad: boolean;
  dosCol: boolean;
  dcas: DcaInfo[];
  sec: Map<string, Seccion>;
  visible: (c: Canal) => boolean;
  card: (c: Canal, strip: boolean, s: Seccion) => React.ReactNode;
  grid: Grid;
  onCanal: (id: string) => void;
}) {
  const { styles } = useStyles();
  const todo = filtro === 'todo';
  return (
    <>
      {bancos(mapeo, 'entradas').map((b) => (
        <View key={b.sec.id} style={styles.block}>
          <Text style={styles.blockTitle} accessibilityRole="header">
            {b.sec.banco ? `Banco ${b.sec.banco}` : b.sec.t}
          </Text>
          {tiras ? (
            <View style={styles.bloques}>
              {b.bloques.map((bl, i) => (
                <View key={i} style={[styles.bloque, mitad && styles.mitad]}>
                  {bl.map((c) => (
                    <View key={c.id} style={styles.stripCell}>
                      {card(c, true, b.sec)}
                    </View>
                  ))}
                  {Array.from(
                    { length: Math.max(0, 4 - bl.length) },
                    (_, k) => (
                      <View key={`h${k}`} style={styles.stripCell} />
                    ),
                  )}
                </View>
              ))}
            </View>
          ) : (
            <View style={styles.list}>
              {b.bloques.map((bl, i) => {
                const cs = bl.filter(visible);
                if (!cs.length) return null;
                return (
                  <View key={i} style={styles.list}>
                    {cs.map((c) => card(c, false, b.sec))}
                    <View style={styles.bloqueSep} />
                  </View>
                );
              })}
            </View>
          )}
        </View>
      ))}
      {todo ? (
        <DcaCards dcas={dcas} dosCol={dosCol} sec={sec} onCanal={onCanal} />
      ) : null}
      {bancos(mapeo, 'salidas').map((b) => {
        const cs = b.bloques.flat().filter(visible);
        if (!cs.length) return null;
        return (
          <View key={b.sec.id} style={styles.block}>
            <Text style={styles.blockTitle} accessibilityRole="header">
              {b.sec.t}
            </Text>
            {grid(cs)}
          </View>
        );
      })}
      {todo
        ? mapeo.secciones
            .filter((s) => s.k === 'tabla' && !/^dca/i.test(s.cols?.[0] ?? s.t))
            .map((s) => <Tabla key={s.id} s={s} mapeo={mapeo} />)
        : null}
    </>
  );
}

/** Escenario: por caja, en el orden en que se conecta. */
export function VistaEscenario({
  mapeo,
  filtro,
  visible,
  grid,
  onTodo,
}: {
  mapeo: Mapeo;
  filtro: Filtro;
  visible: (c: Canal) => boolean;
  grid: Grid;
  /** «Todo conectado»: los ids que faltan por conectar de esa caja. */
  onTodo: (g: GrupoEscenario, ids: string[]) => void;
}) {
  const { styles } = useStyles();
  return (
    <>
      {escenario(mapeo).map((g) => {
        const cs = g.canales.filter(visible);
        if (!cs.length) return null;
        const pend = g.canales
          .filter((c) => estadoDe(mapeo, c.id) === 'pend')
          .map((c) => c.id);
        const con = g.canales.filter((c) => {
          const e = estadoDe(mapeo, c.id);
          return e === 'con' || e === 'ok';
        }).length;
        return (
          <View key={g.key} style={styles.block}>
            <GrupoHead
              g={g}
              con={con}
              porConectar={filtro === 'todo' ? pend.length : 0}
              onTodo={() => onTodo(g, pend)}
            />
            {grid(cs)}
          </View>
        );
      })}
    </>
  );
}

/** Los DCA, con lo que lleva cada uno (toca un canal para abrirlo). */
export function DcaCards({
  dcas,
  dosCol,
  sec,
  onCanal,
}: {
  dcas: DcaInfo[];
  dosCol: boolean;
  sec: Map<string, Seccion>;
  onCanal: (id: string) => void;
}) {
  const { styles } = useStyles();
  if (!dcas.length) return null;
  return (
    <View style={styles.block}>
      <Text style={styles.blockTitle} accessibilityRole="header">
        DCA
      </Text>
      <View style={dosCol ? styles.grid2 : styles.list}>
        {dcas.map((d) => (
          <View key={d.n} style={[styles.dca, dosCol && styles.cell2]}>
            <View style={styles.dcaHead}>
              <Text style={styles.dcaN}>DCA {d.n}</Text>
              <Text style={styles.dcaName} numberOfLines={1}>
                {d.nombre ?? ''}
              </Text>
              {d.boton ? (
                <Text style={styles.dcaMeta}>Botón {d.boton}</Text>
              ) : null}
            </View>
            {d.tiras.length ? (
              <Text style={styles.dcaMeta}>Su tira: {d.tiras.join(', ')}</Text>
            ) : null}
            <View style={styles.dcaCanales}>
              {d.canales.length ? (
                d.canales.map((c) => (
                  <Pressable
                    key={c.id}
                    onPress={() => onCanal(c.id)}
                    hitSlop={spacing.xs}
                    style={({ pressed }) => [
                      styles.dcaCanal,
                      pressed && styles.pressed,
                    ]}
                    accessibilityRole="button"
                  >
                    <Text style={styles.dcaCode}>
                      {faderLabel(c, sec.get(c.s)) || c.mesa}
                    </Text>
                    <Text style={styles.dcaCanalName} numberOfLines={1}>
                      {c.origen.replace(/\s*\(.*$/, '')}
                    </Text>
                  </Pressable>
                ))
              ) : (
                <Text style={styles.dcaMeta}>Ningún canal va aquí</Text>
              )}
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

/** La cabecera de una caja en Escenario, con «Todo conectado». */
export function GrupoHead({
  g,
  con,
  porConectar,
  onTodo,
}: {
  g: GrupoEscenario;
  con: number;
  /** Los que faltan por conectar (con más de uno sale «Todo conectado»). */
  porConectar: number;
  onTodo: () => void;
}) {
  const { t, styles } = useStyles();
  return (
    <View style={styles.groupHead}>
      <MaterialIcons
        name={
          g.k === 'salidas'
            ? 'speaker'
            : g.directo
              ? 'cable'
              : 'settings-input-component'
        }
        size={22}
        color={t.textSecondary}
      />
      <View style={styles.flex}>
        <Text style={styles.groupTitle} accessibilityRole="header">
          {g.k === 'salidas'
            ? g.directo
              ? 'Salidas directas de la mesa'
              : `Salidas por la ${g.caja}`
            : g.directo
              ? 'Directo a la mesa'
              : g.caja}
        </Text>
        <Text style={styles.groupSub}>
          {con} de {g.canales.length} conectados
        </Text>
      </View>
      {porConectar > 1 ? (
        <Pressable
          onPress={onTodo}
          style={({ pressed }) => [
            styles.groupAction,
            pressed && styles.pressed,
          ]}
          accessibilityRole="button"
          accessibilityLabel={`Marcar los ${porConectar} de ${g.caja} como conectados`}
        >
          <MaterialIcons name="done-all" size={18} color={t.text} />
          <Text style={styles.groupActionText}>Todo conectado</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** Tarjetas o tabla (como el documento), en la vista Todo. */
export function FormaToggle({
  tabla,
  onChange,
}: {
  tabla: boolean;
  onChange: (tabla: boolean) => void;
}) {
  const { t, styles } = useStyles();
  const opcion = (
    v: boolean,
    icon: 'view-agenda' | 'table-chart',
    l: string,
  ) => (
    <Pressable
      onPress={() => onChange(v)}
      accessibilityRole="tab"
      accessibilityState={{ selected: tabla === v }}
      style={({ pressed }) => [
        styles.seg,
        tabla === v && { backgroundColor: t.cardRaised },
        pressed && styles.pressed,
      ]}
    >
      <MaterialIcons
        name={icon}
        size={18}
        color={tabla === v ? t.text : t.textSecondary}
      />
      <Text
        style={[
          styles.segText,
          { color: tabla === v ? t.text : t.textSecondary },
        ]}
      >
        {l}
      </Text>
    </Pressable>
  );
  return (
    <View style={styles.segWrap} accessibilityRole="tablist">
      {opcion(false, 'view-agenda', 'Tarjetas')}
      {opcion(true, 'table-chart', 'Tabla')}
    </View>
  );
}

/** Una pastilla de la cabecera («2 fallan», «17 por revisar»). */
export function Pill({
  icon,
  color,
  label,
  onPress,
}: {
  icon: 'report-problem' | 'fact-check' | 'lightbulb-outline';
  color: string;
  label: string;
  onPress: () => void;
}) {
  const { t, styles } = useStyles();
  return (
    <Pressable
      onPress={() => {
        h.tap();
        onPress();
      }}
      accessibilityRole="button"
      hitSlop={6}
      style={({ pressed }) => [
        styles.pill,
        { backgroundColor: t.backgroundSunken },
        pressed && styles.pressed,
      ]}
    >
      <MaterialIcons name={icon} size={16} color={color} />
      <Text style={styles.pillText}>{label}</Text>
    </Pressable>
  );
}

/** Una tabla de la mesa tal cual (mute groups, assign…). */
export function Tabla({ s, mapeo }: { s: Seccion; mapeo: Mapeo }) {
  const { styles } = useStyles();
  const filas = mapeo.canales.filter((c) => c.s === s.id);
  if (!filas.length) return null;
  return (
    <View style={styles.block}>
      <Text style={styles.blockTitle} accessibilityRole="header">
        {s.t}
      </Text>
      <View style={styles.tabla}>
        {s.cols?.length ? (
          <View style={styles.tablaRow}>
            {s.cols.map((h2, i) => (
              <Text key={i} style={[styles.tablaCell, styles.tablaHead]}>
                {h2}
              </Text>
            ))}
          </View>
        ) : null}
        {filas.map((c) => (
          <View key={c.id} style={styles.tablaRow}>
            {(c.vals ?? []).map((v, i) => (
              <Text key={i} style={styles.tablaCell}>
                {v}
              </Text>
            ))}
          </View>
        ))}
      </View>
    </View>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    flex: { flex: 1 },
    pressed: { opacity: 0.7 },
    block: { gap: spacing.sm },
    blockTitle: {
      ...typography.sectionLabel,
      color: t.textSecondary,
      marginTop: spacing.sm,
    },
    list: { gap: spacing.xs },
    grid2: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
    cell2: { width: '49.6%', flexGrow: 1 },
    bloques: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
    bloque: { flexDirection: 'row', gap: spacing.xs, width: '100%' },
    mitad: { width: '49%', flexGrow: 1 },
    stripCell: { flex: 1, minWidth: 0 },
    bloqueSep: { height: spacing.sm },
    segWrap: {
      flexDirection: 'row',
      alignSelf: 'flex-start',
      backgroundColor: t.card,
      borderRadius: radii.md,
      padding: 3,
      gap: 3,
    },
    seg: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      minHeight: TouchTarget.min - 6,
      paddingHorizontal: spacing.md,
      borderRadius: radii.sm,
    },
    segText: { ...typography.button },
    pill: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      minHeight: 32,
      paddingHorizontal: spacing.sm + 2,
      borderRadius: radii.pillFull,
    },
    pillText: { ...typography.caption, fontWeight: '700', color: t.text },
    groupHead: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      marginTop: spacing.sm,
    },
    groupTitle: { ...typography.h3, color: t.text },
    groupSub: { ...typography.caption, color: t.textSecondary },
    groupAction: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      minHeight: TouchTarget.min,
      paddingHorizontal: spacing.md,
      borderRadius: radii.md,
      backgroundColor: t.card,
    },
    groupActionText: { ...typography.button, color: t.text },
    dca: {
      backgroundColor: t.card,
      borderRadius: radii.lg,
      padding: spacing.md,
      gap: spacing.xs,
    },
    dcaHead: { flexDirection: 'row', alignItems: 'baseline', gap: spacing.sm },
    dcaN: { ...typography.title, color: t.text, fontFamily: mono },
    dcaName: { ...typography.title, color: t.text, flex: 1 },
    dcaMeta: { ...typography.caption, color: t.textSecondary },
    dcaCanales: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.xs,
      marginTop: 4,
    },
    dcaCanal: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: t.backgroundSunken,
      borderRadius: radii.sm,
      paddingHorizontal: spacing.sm,
      minHeight: 36,
      maxWidth: 220,
    },
    dcaCode: {
      ...typography.caption,
      fontFamily: mono,
      fontWeight: '700',
      color: t.textSecondary,
    },
    dcaCanalName: { ...typography.subhead, color: t.text, flexShrink: 1 },
    tabla: {
      backgroundColor: t.card,
      borderRadius: radii.lg,
      overflow: 'hidden',
    },
    tablaRow: {
      flexDirection: 'row',
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: t.separator,
    },
    tablaCell: {
      ...typography.subhead,
      color: t.text,
      flex: 1,
      paddingHorizontal: spacing.sm,
      paddingVertical: spacing.sm,
    },
    tablaHead: { color: t.textSecondary, fontWeight: '700' },
  });
