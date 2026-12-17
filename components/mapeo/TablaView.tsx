/**
 * La vista de tabla (`14-mapeo-de-direcciones.md` §6): el mapeo como en el
 * documento original —cada tabla con su título, sus columnas en su orden y
 * los bloques de cuatro separados—, con el estado de cada canal delante.
 *
 * Con el lápiz encendido (`editando`) cada celda se escribe ahí mismo (se
 * guarda al salir de ella), se renombran las tablas y se añaden o quitan
 * filas. En el móvil se desliza de lado.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { MaterialIcons } from '@/components/ui/icons';
import { useTheme } from '@/hooks/useTheme';
import {
  anchoDe,
  celda,
  columnas,
  conCelda,
  esLibre,
  esVirtual,
  estadoDe,
  estadoLabel,
  partes,
  type Canal,
  type Columna,
  type Mapeo,
  type Seccion,
} from '@/services/mapeo';
import { colsSemilla } from '@/services/mapeo/semilla';
import { pasaFiltro, type Filtro } from '@/services/mapeo/vistas';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { h } from '@/utils/haptics';
import { ESTADO_ICON, estadoTono, mono } from './parts';

/** Píxeles por carácter de una celda (texto de 15 pt). */
const PX = 8.4;
const COL_ESTADO = 44;
const COL_QUITAR = 48;
/** Columnas de códigos: en monoespaciada, como en la mesa. */
const CODIGOS = new Set(['n', 'manguera', 'mesa', 'dca']);

export default function TablaView({
  mapeo,
  filtro,
  editando,
  sel,
  selec,
  onCanal,
  onCambiar,
  onAnadir,
  onQuitar,
  onRenombrar,
}: {
  mapeo: Mapeo;
  filtro: Filtro;
  editando: boolean;
  /** El canal abierto en el detalle. */
  sel: string | null;
  /** Los elegidos, si se está seleccionando. */
  selec: Set<string> | null;
  /** Tocar una fila: abrirla (o elegirla, si se está seleccionando). */
  onCanal: (cid: string) => void;
  onCambiar: (c: Canal) => void;
  onAnadir: (sid: string) => void;
  onQuitar: (c: Canal) => void;
  onRenombrar: (sid: string, t: string) => void;
}) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  return (
    <View style={styles.wrap}>
      {mapeo.secciones.map((s) => {
        const filas = mapeo.canales.filter(
          (c) => c.s === s.id && (editando || pasaFiltro(mapeo, c, filtro)),
        );
        if (!filas.length && !editando) return null;
        return (
          <TablaSeccion
            key={s.id}
            mapeo={mapeo}
            s={s}
            filas={filas}
            editando={editando}
            sel={sel}
            selec={selec}
            onCanal={onCanal}
            onCambiar={onCambiar}
            onAnadir={onAnadir}
            onQuitar={onQuitar}
            onRenombrar={onRenombrar}
          />
        );
      })}
    </View>
  );
}

function TablaSeccion({
  mapeo,
  s,
  filas,
  editando,
  sel,
  selec,
  onCanal,
  onCambiar,
  onAnadir,
  onQuitar,
  onRenombrar,
}: {
  mapeo: Mapeo;
  s: Seccion;
  filas: Canal[];
  editando: boolean;
  sel: string | null;
  selec: Set<string> | null;
  onCanal: (cid: string) => void;
  onCambiar: (c: Canal) => void;
  onAnadir: (sid: string) => void;
  onQuitar: (c: Canal) => void;
  onRenombrar: (sid: string, t: string) => void;
}) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const cols = useMemo(
    () => columnas(s, mapeo.canales, colsSemilla(mapeo.id, s.id)),
    [s, mapeo.canales, mapeo.id],
  );
  const anchos = useMemo(
    () => cols.map((col) => Math.round(anchoDe(col, filas) * PX + 20)),
    [cols, filas],
  );
  const conEstado = s.k !== 'tabla';

  return (
    <View style={styles.block}>
      {editando ? (
        <TextInput
          defaultValue={s.t}
          onEndEditing={(e) => onRenombrar(s.id, e.nativeEvent.text)}
          onSubmitEditing={(e) => onRenombrar(s.id, e.nativeEvent.text)}
          style={[styles.title, styles.titleInput]}
          accessibilityLabel="Nombre de la tabla"
        />
      ) : (
        <Text style={styles.title} accessibilityRole="header">
          {s.t}
        </Text>
      )}
      <ScrollView horizontal showsHorizontalScrollIndicator>
        <View style={styles.table}>
          <View style={[styles.row, styles.headRow]}>
            {conEstado ? <View style={{ width: COL_ESTADO }} /> : null}
            {cols.map((col, i) => (
              <Text
                key={col.key}
                style={[styles.cell, styles.head, { width: anchos[i] }]}
                numberOfLines={2}
              >
                {col.label}
              </Text>
            ))}
            {editando ? <View style={{ width: COL_QUITAR }} /> : null}
          </View>
          {filas.map((c, i) => (
            <React.Fragment key={c.id}>
              {i > 0 && filas[i - 1].b !== c.b ? (
                <View style={styles.sep} />
              ) : null}
              <Fila
                mapeo={mapeo}
                c={c}
                s={s}
                cols={cols}
                anchos={anchos}
                conEstado={conEstado}
                editando={editando}
                abierta={sel === c.id}
                elegida={selec ? selec.has(c.id) : undefined}
                onCanal={onCanal}
                onCambiar={onCambiar}
                onQuitar={onQuitar}
              />
            </React.Fragment>
          ))}
        </View>
      </ScrollView>
      {editando ? (
        <Pressable
          onPress={() => {
            h.add();
            onAnadir(s.id);
          }}
          accessibilityRole="button"
          style={({ pressed }) => [styles.add, pressed && styles.pressed]}
        >
          <MaterialIcons name="add" size={20} color={t.text} />
          <Text style={styles.addText}>Añadir una fila</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function Fila({
  mapeo,
  c,
  s,
  cols,
  anchos,
  conEstado,
  editando,
  abierta,
  elegida,
  onCanal,
  onCambiar,
  onQuitar,
}: {
  mapeo: Mapeo;
  c: Canal;
  s: Seccion;
  cols: Columna[];
  anchos: number[];
  conEstado: boolean;
  editando: boolean;
  abierta: boolean;
  elegida: boolean | undefined;
  onCanal: (cid: string) => void;
  onCambiar: (c: Canal) => void;
  onQuitar: (c: Canal) => void;
}) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const libre = esLibre(c);
  const virtual = s.k !== 'tabla' && esVirtual(c, s.k);
  const estado = estadoDe(mapeo, c.id);
  const nombre = partes(c.origen).nombre || c.origen || 'Fila libre';

  const celdas = cols.map((col, i) => {
    const v = celda(c, col);
    const estilo = [
      styles.cell,
      { width: anchos[i] },
      col.campo && CODIGOS.has(col.campo) && styles.code,
    ];
    return editando ? (
      <CeldaInput
        key={col.key}
        valor={v}
        label={`${col.label} de ${nombre}`}
        style={[estilo, styles.input]}
        onCommit={(nv) => onCambiar(conCelda(c, col, nv))}
      />
    ) : (
      <Text key={col.key} style={estilo} numberOfLines={3}>
        {v}
      </Text>
    );
  });

  const estadoCell = conEstado ? (
    <View style={[styles.estado, { width: COL_ESTADO }]}>
      {elegida !== undefined ? (
        <MaterialIcons
          name={elegida ? 'check-box' : 'check-box-outline-blank'}
          size={22}
          color={elegida ? t.text : t.textSecondary}
        />
      ) : libre || virtual ? null : (
        <MaterialIcons
          name={ESTADO_ICON[estado]}
          size={20}
          color={estadoTono(t, estado)}
          accessibilityLabel={estadoLabel(estado)}
        />
      )}
    </View>
  ) : null;

  const fondo = [
    styles.row,
    (abierta || elegida) && styles.rowSel,
    libre && !editando && styles.dim,
  ];

  if (editando) {
    return (
      <View style={fondo}>
        {estadoCell}
        {celdas}
        <Pressable
          onPress={() => onQuitar(c)}
          accessibilityRole="button"
          accessibilityLabel={`Quitar la fila ${nombre}`}
          style={({ pressed }) => [
            styles.quitar,
            { width: COL_QUITAR },
            pressed && styles.pressed,
          ]}
        >
          <MaterialIcons name="delete-outline" size={20} color={t.danger} />
        </Pressable>
      </View>
    );
  }
  return (
    <Pressable
      onPress={() => onCanal(c.id)}
      accessibilityRole="button"
      accessibilityLabel={`${nombre}${conEstado && !libre ? `, ${estadoLabel(estado)}` : ''}`}
      style={({ pressed }) => [...fondo, pressed && styles.pressed]}
    >
      {estadoCell}
      {celdas}
    </Pressable>
  );
}

/** Una celda que se escribe: se guarda al salir, solo si ha cambiado. */
function CeldaInput({
  valor,
  label,
  style,
  onCommit,
}: {
  valor: string;
  label: string;
  style: React.ComponentProps<typeof TextInput>['style'];
  onCommit: (v: string) => void;
}) {
  const t = useTheme();
  const [v, setV] = useState(valor);
  const [antes, setAntes] = useState(valor);
  // Si otro lo cambia mientras tanto, se ve lo nuevo.
  if (valor !== antes) {
    setAntes(valor);
    setV(valor);
  }
  const commit = () => {
    if (v.trim() !== valor.trim()) {
      h.tap();
      onCommit(v);
    }
  };
  // Al cerrar el lápiz (o «Añadir fila») la celda se desmonta sin perder el
  // foco y `onBlur` no llega: lo escrito se guarda igual.
  const last = useRef({ v, valor, onCommit });
  useEffect(() => {
    last.current = { v, valor, onCommit };
  });
  useEffect(
    () => () => {
      const l = last.current;
      if (l.v.trim() !== l.valor.trim()) l.onCommit(l.v);
    },
    [],
  );
  return (
    <TextInput
      value={v}
      onChangeText={setV}
      onBlur={commit}
      onSubmitEditing={commit}
      multiline={false}
      autoCorrect={false}
      placeholder="—"
      placeholderTextColor={t.textMuted}
      accessibilityLabel={label}
      style={style}
    />
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    wrap: { gap: spacing.lg },
    block: { gap: spacing.sm },
    pressed: { opacity: 0.7 },
    dim: { opacity: 0.5 },
    title: {
      ...typography.sectionLabel,
      color: t.textSecondary,
      marginTop: spacing.sm,
    },
    titleInput: {
      color: t.text,
      backgroundColor: t.backgroundSunken,
      borderRadius: radii.sm,
      paddingHorizontal: spacing.sm,
      minHeight: TouchTarget.min,
    },
    table: {
      backgroundColor: t.card,
      borderRadius: radii.lg,
      overflow: 'hidden',
    },
    row: {
      flexDirection: 'row',
      alignItems: 'stretch',
      minHeight: TouchTarget.min,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: t.separator,
    },
    rowSel: { backgroundColor: t.cardSelected },
    headRow: { backgroundColor: t.backgroundSunken, minHeight: 40 },
    sep: { height: spacing.sm, backgroundColor: t.background },
    cell: {
      ...typography.subhead,
      color: t.text,
      paddingHorizontal: spacing.sm,
      paddingVertical: spacing.sm,
      alignSelf: 'center',
    },
    head: {
      ...typography.caption,
      color: t.textSecondary,
      fontWeight: '700',
    },
    code: { fontFamily: mono },
    input: {
      alignSelf: 'stretch',
      borderLeftWidth: StyleSheet.hairlineWidth,
      borderLeftColor: t.separator,
    },
    estado: { alignItems: 'center', justifyContent: 'center' },
    quitar: { alignItems: 'center', justifyContent: 'center' },
    add: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      alignSelf: 'flex-start',
      minHeight: TouchTarget.min,
      paddingHorizontal: spacing.md,
      borderRadius: radii.md,
      backgroundColor: t.card,
    },
    addText: { ...typography.button, color: t.text },
  });
