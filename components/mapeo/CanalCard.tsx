/**
 * Un canal del mapeo, en tres formas (`14-mapeo-de-direcciones.md` §6):
 *
 * - `mesa`: lo grande es el **fader** (F2). Debajo, la entrada de mesa, de
 *   dónde viene y los DCA. Quien hace la escena va del 1 al 24.
 * - `escenario`: lo grande es el **canal de la caja** (D2). Debajo, qué se
 *   enchufa (Shure Beta de la chica 2) y a dónde llega (IP22 · F2).
 * - `todo`: el recorrido entero en una línea: micro → caja → mesa → fader.
 *
 * En fila (móvil) o en **tira** (`strip`, iPad: como los faders de la mesa,
 * de cuatro en cuatro). A la derecha (o abajo), el botón de estado de 56 pt.
 */
import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialIcons } from '@/components/ui/icons';
import { useTheme } from '@/hooks/useTheme';
import { h } from '@/utils/haptics';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import {
  dcaMaster,
  dcasDe,
  enDuda,
  esVirtual,
  faderLabel,
  inalambrico,
  partes,
  puntoDe,
  sinDuda,
  tipoDe,
  type Canal,
  type Estado,
  type Hallazgo,
  type Marca,
  type Seccion,
} from '@/services/mapeo';
import {
  DcaChips,
  EstadoBoton,
  NIVEL_ICON,
  Placa,
  SignalIcon,
  nivelTono,
} from './parts';

export type Vista = 'mesa' | 'escenario' | 'todo';

export interface CanalCardProps {
  c: Canal;
  sec: Seccion;
  vista: Vista;
  estado: Estado;
  marca?: Marca;
  /** El medio, también si lo comparte con la fila de arriba. */
  medio?: string;
  hallazgos: Hallazgo[];
  /** Para un DCA: cuántos canales lleva. */
  dcaCount?: number;
  strip?: boolean;
  selected?: boolean;
  /** Seleccionando varios: si está elegido (sin él, no se selecciona). */
  checked?: boolean;
  onPress: () => void;
  onEstado: () => void;
  onOpciones: () => void;
}

export default function CanalCard(p: CanalCardProps) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const { c, sec, vista, estado } = p;
  const k = sec.k === 'salidas' ? 'salidas' : 'entradas';
  const virtual = esVirtual(c, k);
  const tipo = tipoDe(c, k);
  const { nombre, quien } = partes(c.origen);
  const fader = faderLabel(c, sec);
  const punto = puntoDe(c, k);
  const mesa = c.mesa ?? '';
  // Las ideas de mejora no marcan el canal: no hay nada mal.
  const malos = p.hallazgos.filter((x) => x.nivel !== 'mejora');
  const peor = malos.find((x) => x.nivel === 'error') ?? malos[0];
  const libre = tipo === 'libre';
  const master = dcaMaster(c);

  // Lo grande de la izquierda, según quién mira.
  const hero =
    vista === 'escenario'
      ? (punto?.directo
          ? punto.canal
            ? `#${punto.canal}`
            : 'Mesa'
          : sinDuda(punto?.canal)) || '—'
      : k === 'salidas'
        ? mesa || '—'
        : fader || c.n || '—';
  const heroDuda =
    vista === 'escenario'
      ? enDuda(c.manguera)
      : vista !== 'todo' && enDuda(mesa);

  const titulo = libre ? 'Libre' : nombre || c.origen || 'Sin nombre';
  const linea =
    k === 'salidas'
      ? [
          c.destino,
          punto?.directo ? c.manguera : `${punto?.caja} ${punto?.canal}`,
          p.medio,
        ]
          .filter(Boolean)
          .join(' · ')
      : vista === 'escenario'
        ? [p.medio, mesa && `llega a ${mesa}`, fader && `fader ${fader}`]
            .filter(Boolean)
            .join(' · ')
        : virtual
          ? master !== undefined
            ? `DCA ${master}${p.dcaCount ? ` · ${p.dcaCount} canales` : ''}`
            : c.medio || 'Sin cable'
          : [
              mesa,
              punto &&
                (punto.directo
                  ? 'directo a la mesa'
                  : `${punto.caja} ${punto.canal ?? ''}`.trim()),
              p.medio,
            ]
              .filter(Boolean)
              .join(' · ');

  const a11y = [
    hero !== '—' ? hero : '',
    titulo,
    quien,
    linea,
    malos.length ? `${malos.length} cosas por revisar` : '',
  ]
    .filter(Boolean)
    .join(', ');

  const boton =
    p.checked !== undefined ? (
      <Pressable
        onPress={() => {
          h.select();
          p.onPress();
        }}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: p.checked }}
        accessibilityLabel={`Elegir ${hero} ${titulo}`}
        style={styles.check}
      >
        <MaterialIcons
          name={p.checked ? 'check-box' : 'check-box-outline-blank'}
          size={30}
          color={p.checked ? t.text : t.textSecondary}
        />
      </Pressable>
    ) : virtual || libre ? null : (
      <EstadoBoton
        estado={estado}
        label={`${hero} ${titulo}`}
        onPress={p.onEstado}
        onLongPress={p.onOpciones}
      />
    );

  const marcaHallazgo = peor ? (
    <MaterialIcons
      name={NIVEL_ICON[peor.nivel]}
      size={18}
      color={nivelTono(t, peor.nivel)}
      accessibilityElementsHidden
    />
  ) : null;

  const done = estado === 'ok';

  if (p.strip) {
    return (
      // El botón de estado va al lado de la zona que abre el detalle, no
      // dentro (un botón no puede llevar otro dentro).
      <View
        style={[
          styles.strip,
          (p.selected || p.checked) && styles.selected,
          libre && styles.libre,
        ]}
      >
        <Pressable
          onPress={p.onPress}
          onLongPress={virtual || libre ? undefined : p.onOpciones}
          accessibilityRole="button"
          accessibilityLabel={a11y}
          style={({ pressed }) => [styles.stripMain, pressed && styles.pressed]}
        >
          <View style={styles.stripHead}>
            <Text
              style={[styles.stripHero, (libre || virtual) && styles.muted]}
            >
              {hero}
            </Text>
            {marcaHallazgo}
          </View>
          {!libre ? (
            <SignalIcon
              tipo={tipo}
              size={36}
              wireless={inalambrico(c)}
              dim={done}
            />
          ) : null}
          <Text style={styles.stripTitle} numberOfLines={2}>
            {titulo}
          </Text>
          {quien ? (
            <Text style={styles.quien} numberOfLines={1}>
              {quien}
            </Text>
          ) : null}
          {!libre ? (
            <Text style={styles.stripLine} numberOfLines={2}>
              {linea}
            </Text>
          ) : null}
          <DcaChips dcas={dcasDe(c)} />
        </Pressable>
        {boton}
      </View>
    );
  }

  return (
    <View style={[styles.row, (p.selected || p.checked) && styles.selected]}>
      <Pressable
        onPress={p.onPress}
        onLongPress={virtual || libre ? undefined : p.onOpciones}
        accessibilityRole="button"
        accessibilityLabel={a11y}
        style={({ pressed }) => [styles.rowMain, pressed && styles.pressed]}
      >
        <Placa value={hero} hero duda={!!heroDuda} muted={libre || virtual} />
        <View style={styles.flex}>
          <View style={styles.titleLine}>
            {!libre ? (
              <SignalIcon
                tipo={tipo}
                size={28}
                wireless={inalambrico(c)}
                dim={done}
              />
            ) : null}
            <Text
              style={[styles.title, (libre || done) && styles.muted]}
              numberOfLines={1}
            >
              {titulo}
            </Text>
            {marcaHallazgo}
          </View>
          {quien || p.marca?.by ? (
            <Text style={styles.quien} numberOfLines={1}>
              {[quien, p.marca?.by && !virtual ? `marcó ${p.marca.by}` : '']
                .filter(Boolean)
                .join(' · ')}
            </Text>
          ) : null}
          {vista === 'todo' && !libre && !virtual ? (
            <Recorrido c={c} k={k} styles={styles} />
          ) : !libre ? (
            <Text style={styles.line} numberOfLines={2}>
              {linea}
            </Text>
          ) : null}
          {vista !== 'escenario' && !libre && !virtual ? (
            <DcaChips dcas={dcasDe(c)} />
          ) : null}
        </View>
      </Pressable>
      {boton}
    </View>
  );
}

/** El recorrido en una línea: D2 → IP22 (el fader ya va en la placa). */
function Recorrido({
  c,
  k,
  styles,
}: {
  c: Canal;
  k: 'entradas' | 'salidas';
  styles: ReturnType<typeof createStyles>;
}) {
  const t = useTheme();
  const punto = puntoDe(c, k);
  const pasos: { label: string; value: string; duda?: boolean }[] =
    k === 'salidas'
      ? [
          { label: 'Mesa', value: c.mesa ?? '—' },
          punto && !punto.directo
            ? { label: punto.caja, value: punto.canal ?? '—' }
            : { label: 'Cable', value: c.manguera ?? c.medio ?? '—' },
          { label: 'A', value: c.destino ?? '—' },
        ]
      : [
          punto
            ? punto.directo
              ? {
                  label: 'Mesa',
                  value: punto.canal ? `#${punto.canal}` : 'directo',
                }
              : {
                  label: punto.caja,
                  value: sinDuda(punto.canal) || '—',
                  duda: enDuda(c.manguera),
                }
            : { label: 'Caja', value: '—' },
          { label: 'Entrada', value: c.mesa ?? '—', duda: enDuda(c.mesa) },
        ];
  return (
    <View style={styles.recorrido}>
      {pasos.map((s, i) => (
        <React.Fragment key={i}>
          {i > 0 ? (
            <MaterialIcons name="east" size={14} color={t.textMuted} />
          ) : null}
          <Placa label={s.label} value={s.value} duda={s.duda} />
        </React.Fragment>
      ))}
    </View>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    flex: { flex: 1 },
    pressed: { opacity: 0.75 },
    muted: { color: t.textMuted },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: t.card,
      borderRadius: radii.lg,
      paddingRight: spacing.xs,
      minHeight: TouchTarget.live + spacing.md,
    },
    rowMain: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingLeft: spacing.sm,
      paddingVertical: spacing.sm,
      alignSelf: 'stretch',
    },
    selected: { backgroundColor: t.cardSelected },
    check: {
      width: TouchTarget.live,
      height: TouchTarget.live,
      alignItems: 'center',
      justifyContent: 'center',
    },
    titleLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
    title: { ...typography.title, color: t.text, flexShrink: 1 },
    quien: {
      ...typography.caption,
      color: t.textSecondary,
      fontWeight: '600',
      flexShrink: 1,
    },
    line: { ...typography.subhead, color: t.textSecondary, marginTop: 2 },
    recorrido: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: 4,
      marginTop: spacing.xs,
    },
    strip: {
      flex: 1,
      backgroundColor: t.card,
      borderRadius: radii.lg,
      padding: spacing.sm,
      gap: spacing.xs,
      minHeight: 220,
    },
    stripMain: { flex: 1, gap: spacing.xs, alignItems: 'flex-start' },
    libre: { backgroundColor: t.backgroundSunken },
    stripHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      alignSelf: 'stretch',
    },
    stripHero: {
      ...typography.h2,
      color: t.text,
      fontVariant: ['tabular-nums'],
    },
    stripTitle: { ...typography.title, color: t.text },
    stripLine: { ...typography.caption, color: t.textSecondary },
  });
