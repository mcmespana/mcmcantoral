/**
 * El detalle de un canal (`14-mapeo-de-direcciones.md` §6): todo lo que hace
 * falta saber de él, de pie junto al escenario o sentado en la mesa.
 *
 * - **El recorrido**, de arriba abajo: qué es (micro) → en qué canal de la
 *   caja se enchufa → por qué entrada llega a la mesa → en qué fader está →
 *   a qué DCA va.
 * - **El estado** con cuatro botones grandes, y quién lo marcó y cuándo.
 * - **Falla**: por qué, con un toque («Cable», «Pila»…) o escrito. Queda en
 *   las incidencias.
 * - Lo que **no cuadra** de este canal, con su arreglo.
 * - Las **notas** y los cambios («Medio: Beta → SM58 · DP»).
 * - **Cambiar** sus datos (queda apuntado qué se cambió).
 *
 * Va dentro de una hoja (móvil) o en el panel de la derecha (iPad).
 */
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { MaterialIcons } from '@/components/ui/icons';
import { useTheme } from '@/hooks/useTheme';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import {
  CAMPOS,
  ESTADOS,
  TIPO_LABEL,
  dcaMaster,
  dcasDe,
  enDuda,
  esVirtual,
  estadoDe,
  faderLabel,
  inalambrico,
  medioDe,
  partes,
  puntoDe,
  sinDuda,
  tipoDe,
  type Canal,
  type CampoCanal,
  type Estado,
  type Hallazgo,
  type HzEstado,
  type Mapeo,
  type Nota,
} from '@/services/mapeo';
import type { DcaInfo } from '@/services/mapeo/vistas';
import { ESTADO_ICON, estadoTono, mono, type Glyph } from './parts';
import { nombresCanal } from '@/services/mapeo/vistas';
import { HallazgoCard } from './RevisionView';
import { h } from '@/utils/haptics';
import { confirmAsync } from '@/utils/confirmDialog';

export const MOTIVOS_FALLA = [
  'Cable',
  'Micro',
  'Pila / petaca',
  'Canal de la caja',
  'No llega señal',
  'Ruido o zumbido',
  'Acople',
];

export function cuando(at: number): string {
  const d = new Date(at);
  const hoy = new Date();
  const hora = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  return d.toDateString() === hoy.toDateString()
    ? hora
    : `${d.getDate()}/${d.getMonth() + 1} ${hora}`;
}

export interface CanalActions {
  marcar: (cid: string, s: Estado) => void;
  falla: (cid: string, porque?: string) => void;
  editarCanal: (c: Canal) => void;
  nota: (txt: string, k: Nota['k'], c?: string) => void;
  quitarNota: (nid: string) => void;
  arreglar: (x: Hallazgo) => void;
  hallazgo: (h: Hallazgo, s: HzEstado | null) => void;
}

export default function CanalDetalle({
  mapeo,
  cid,
  hallazgos,
  dca,
  actions,
  onCanal,
  editar,
}: {
  mapeo: Mapeo;
  cid: string;
  /** Con el lápiz encendido: se abre ya para cambiar, arriba del todo. */
  editar?: boolean;
  /** Todos los hallazgos (abiertos y cerrados) de este canal. */
  hallazgos: Hallazgo[];
  /** Si es la tira de un DCA: lo que lleva. */
  dca?: DcaInfo;
  actions: CanalActions;
  onCanal?: (cid: string) => void;
}) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const c = mapeo.canales.find((x) => x.id === cid);
  const [editando, setEditando] = useState(!!editar);
  const [motivo, setMotivo] = useState('');
  const [nota, setNota] = useState('');
  // Solo lo que se ha tocado: el resto se ve (y se guarda) como esté ahora.
  // Con una copia entera, «Guardar» deshacía lo cambiado mientras tanto (un
  // arreglo de un toque, una celda de la tabla, otra persona).
  const [draft, setDraft] = useState<Partial<Record<CampoCanal, string>>>({});
  const [draftExtra, setDraftExtra] = useState<Record<string, string>>({});
  const limpiar = () => {
    setDraft({});
    setDraftExtra({});
  };
  const canales = useMemo(
    () => new Map(mapeo.canales.map((x) => [x.id, x])),
    [mapeo.canales],
  );

  if (!c) {
    return <Text style={styles.muted}>Este canal ya no está en el mapeo.</Text>;
  }
  const sec = mapeo.secciones.find((s) => s.id === c.s);
  const k = sec?.k === 'salidas' ? 'salidas' : 'entradas';
  const tipo = tipoDe(c, k);
  const virtual = esVirtual(c, k);
  const estado = estadoDe(mapeo, c.id);
  const marca = mapeo.estado[c.id];
  const nombres = nombresCanal(c.origen);
  const md = medioDe(mapeo, c);
  const medio = md.medio;
  const punto = puntoDe(c, k);
  const fader = faderLabel(c, sec);
  const notas = mapeo.notas
    .filter((n) => n.c === c.id)
    .sort((a, b) => b.at - a.at);
  const master = dcaMaster(c);

  const pasos: {
    icon: Glyph;
    label: string;
    value: string;
    sub?: string;
    duda?: boolean;
  }[] =
    k === 'salidas'
      ? [
          { icon: 'tune', label: 'Sale de la mesa', value: c.mesa || '—' },
          punto && !punto.directo
            ? {
                icon: 'settings-input-component',
                label: `Por la ${punto.caja}`,
                value: punto.canal || '—',
              }
            : { icon: 'cable', label: 'Por', value: c.manguera || '—' },
          { icon: 'cable', label: 'Con', value: medio || '—' },
          { icon: 'speaker', label: 'Hasta', value: c.destino || '—' },
        ]
      : virtual
        ? [
            { icon: 'tune', label: 'Entrada de mesa', value: c.mesa || '—' },
            ...(fader
              ? [
                  {
                    icon: 'linear-scale' as Glyph,
                    label: 'Fader',
                    value: fader,
                  },
                ]
              : []),
          ]
        : [
            {
              icon: inalambrico(c) ? 'settings-input-antenna' : 'mic',
              label: 'Qué es',
              value: medio || 'Sin decir',
              sub:
                [
                  md.compartido && 'El mismo que el canal de arriba',
                  c.destino && `Para ${c.destino}`,
                ]
                  .filter(Boolean)
                  .join(' · ') || undefined,
              duda: !medio,
            },
            punto
              ? punto.directo
                ? {
                    icon: 'cable',
                    label: 'Va directo a la mesa',
                    value: punto.canal ? `#${punto.canal}` : 'Sin caja',
                    duda: enDuda(c.manguera),
                  }
                : {
                    icon: 'settings-input-component',
                    label: `Canal de la ${punto.caja}`,
                    value: sinDuda(punto.canal) || '—',
                    sub: enDuda(c.manguera)
                      ? `Pone «${c.manguera}»`
                      : undefined,
                    duda: enDuda(c.manguera),
                  }
              : {
                  icon: 'settings-input-component',
                  label: 'Caja',
                  value: '—',
                  duda: true,
                },
            {
              icon: 'login',
              label: 'Entra a la mesa por',
              value: c.mesa || '—',
              sub: enDuda(c.mesa) ? 'Por confirmar' : undefined,
              duda: enDuda(c.mesa) || !c.mesa,
            },
            ...(fader
              ? [
                  {
                    icon: 'linear-scale' as Glyph,
                    label: 'Fader',
                    value: fader,
                  },
                ]
              : []),
          ];

  const empezarEdicion = () => {
    h.tap();
    limpiar();
    setEditando(true);
  };
  const guardar = () => {
    const next: Canal = { ...c };
    for (const f of CAMPOS) {
      const v = draft[f.id]?.trim();
      if (v === undefined) continue;
      if (f.id === 'origen') next.origen = v;
      else next[f.id] = v || undefined;
    }
    const extra = Object.fromEntries(
      Object.entries({ ...c.extra, ...draftExtra })
        .map(([kk, v]) => [kk, v.trim()] as const)
        .filter(([, v]) => v),
    );
    if (Object.keys(extra).length) next.extra = extra;
    else delete next.extra;
    h.success();
    actions.editarCanal(next);
    limpiar();
    if (!editar) setEditando(false);
  };

  const marcarFalla = (porque?: string) => {
    h.error();
    actions.falla(c.id, porque);
    setMotivo('');
  };

  const cambiar = (
    <View style={styles.block}>
      {editando ? (
        <>
          <Text style={styles.blockTitle}>Cambiar este canal</Text>
          {CAMPOS.map((f) => (
            <View key={f.id} style={styles.field}>
              <Text style={styles.fieldLabel}>{f.label}</Text>
              <TextInput
                value={draft[f.id] ?? c[f.id] ?? ''}
                onChangeText={(v) => setDraft((d) => ({ ...d, [f.id]: v }))}
                style={styles.input}
                autoCorrect={false}
                accessibilityLabel={f.label}
              />
            </View>
          ))}
          {Object.keys({ ...c.extra, ...draftExtra }).map((kk) => (
            <View key={kk} style={styles.field}>
              <Text style={styles.fieldLabel}>{kk}</Text>
              <TextInput
                value={draftExtra[kk] ?? c.extra?.[kk] ?? ''}
                onChangeText={(v) => setDraftExtra((d) => ({ ...d, [kk]: v }))}
                style={styles.input}
                autoCorrect={false}
                accessibilityLabel={kk}
              />
            </View>
          ))}
          <Text style={styles.muted}>
            Lo que cambies queda apuntado en las notas, con tus iniciales.
          </Text>
          <View style={styles.editActions}>
            <Pressable
              onPress={() => {
                limpiar();
                if (!editar) setEditando(false);
              }}
              style={({ pressed }) => [
                styles.secondary,
                pressed && styles.pressed,
              ]}
              accessibilityRole="button"
            >
              <Text style={styles.secondaryText}>
                {editar ? 'Deshacer' : 'Cancelar'}
              </Text>
            </Pressable>
            <Pressable
              onPress={guardar}
              style={({ pressed }) => [
                styles.primary,
                pressed && styles.pressed,
              ]}
              accessibilityRole="button"
            >
              <Text style={styles.primaryText}>Guardar</Text>
            </Pressable>
          </View>
        </>
      ) : (
        <Pressable
          onPress={empezarEdicion}
          style={({ pressed }) => [styles.secondary, pressed && styles.pressed]}
          accessibilityRole="button"
        >
          <MaterialIcons name="edit" size={18} color={t.text} />
          <Text style={styles.secondaryText}>
            Cambiar datos (micro, canal, DCA…)
          </Text>
        </Pressable>
      )}
    </View>
  );

  return (
    <View style={styles.wrap}>
      {/* Cabecera */}
      <View style={styles.head}>
        <Text style={styles.title} accessibilityRole="header">
          {nombres.titulo || 'Libre'}
        </Text>
        <Text style={styles.sub} numberOfLines={2}>
          {[
            nombres.sub,
            TIPO_LABEL[tipo],
            sec?.banco ? `banco ${sec.banco}` : sec?.t,
          ]
            .filter(Boolean)
            .join(' · ')}
        </Text>
      </View>

      {editar ? cambiar : null}

      {/* Estado */}
      {!virtual ? (
        <View style={styles.block}>
          <View style={styles.estados}>
            {ESTADOS.map((e) => {
              const on = estado === e.id;
              const tono = estadoTono(t, e.id);
              return (
                <Pressable
                  key={e.id}
                  onPress={() => {
                    if (e.id === 'falla') return marcarFalla();
                    if (e.id === 'ok' || e.id === 'con') h.success();
                    else h.tap();
                    actions.marcar(c.id, e.id);
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on }}
                  accessibilityLabel={e.label}
                  style={({ pressed }) => [
                    styles.estadoBtn,
                    on && {
                      backgroundColor:
                        e.id === 'falla'
                          ? t.danger
                          : e.id === 'ok'
                            ? t.success
                            : e.id === 'con'
                              ? t.accent
                              : t.text,
                    },
                    pressed && styles.pressed,
                  ]}
                >
                  <MaterialIcons
                    name={ESTADO_ICON[e.id]}
                    size={24}
                    color={
                      on
                        ? e.id === 'con'
                          ? t.onAccent
                          : t.background
                        : tono === t.textMuted
                          ? t.textSecondary
                          : tono
                    }
                  />
                  <Text
                    style={[
                      styles.estadoText,
                      on && {
                        color: e.id === 'con' ? t.onAccent : t.background,
                      },
                    ]}
                    numberOfLines={1}
                  >
                    {e.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          {marca ? (
            <Text style={styles.muted}>
              {ESTADOS.find((e) => e.id === marca.s)?.label}
              {marca.by ? ` por ${marca.by}` : ''} a las {cuando(marca.at)}
            </Text>
          ) : null}

          {/* Falla: por qué (solo si falla; se apunta en sus notas) */}
          {estado === 'falla' ? (
            <>
              <Text style={styles.blockTitle}>¿Qué falla?</Text>
              <View style={styles.motivos}>
                {MOTIVOS_FALLA.map((m) => (
                  <Pressable
                    key={m}
                    onPress={() => marcarFalla(`Falla: ${m.toLowerCase()}`)}
                    accessibilityRole="button"
                    accessibilityLabel={`Apuntar que falla: ${m}`}
                    style={({ pressed }) => [
                      styles.motivo,
                      pressed && styles.pressed,
                    ]}
                  >
                    <Text style={styles.motivoText}>{m}</Text>
                  </Pressable>
                ))}
              </View>
              <View style={styles.inputRow}>
                <TextInput
                  value={motivo}
                  onChangeText={setMotivo}
                  placeholder="O cuéntalo («cambiado a un SM58»…)"
                  placeholderTextColor={t.textMuted}
                  style={[styles.input, styles.flex]}
                  onSubmitEditing={() => motivo.trim() && marcarFalla(motivo)}
                  returnKeyType="send"
                  accessibilityLabel="Qué ha fallado"
                />
                <SendBtn
                  disabled={!motivo.trim()}
                  label="Apuntar lo que falla"
                  onPress={() => marcarFalla(motivo)}
                  danger
                />
              </View>
            </>
          ) : null}
        </View>
      ) : null}

      {/* Recorrido */}
      <View style={styles.chain} accessibilityRole="list">
        {pasos.map((p, i) => (
          <View key={i} style={styles.paso}>
            <View style={styles.pasoRail}>
              <View style={styles.pasoIcon}>
                <MaterialIcons
                  name={p.icon}
                  size={20}
                  color={t.textSecondary}
                />
              </View>
              {i < pasos.length - 1 ? <View style={styles.railLine} /> : null}
            </View>
            <View style={[styles.flex, styles.pasoBody]}>
              <Text style={styles.pasoLabel}>{p.label}</Text>
              <Text
                style={[styles.pasoValue, p.duda && { color: t.accentText }]}
              >
                {p.value}
              </Text>
              {p.sub ? <Text style={styles.pasoSub}>{p.sub}</Text> : null}
            </View>
          </View>
        ))}
        {dcasDe(c).length ? (
          <Text style={styles.dcaLine}>
            Va a{' '}
            {dcasDe(c)
              .map((d) => `DCA ${d}`)
              .join(' y ')}
          </Text>
        ) : null}
      </View>

      {/* Un DCA: lo que lleva */}
      {master !== undefined && dca ? (
        <View style={styles.block}>
          <Text style={styles.blockTitle}>
            DCA {master}
            {dca.nombre ? ` · ${dca.nombre}` : ''} lleva {dca.canales.length}{' '}
            canales
          </Text>
          <View style={styles.dcaList}>
            {dca.canales.map((x) => {
              const s = mapeo.secciones.find((y) => y.id === x.s);
              return (
                <Pressable
                  key={x.id}
                  onPress={() => {
                    h.navigate();
                    onCanal?.(x.id);
                  }}
                  style={({ pressed }) => [
                    styles.dcaItem,
                    pressed && styles.pressed,
                  ]}
                  accessibilityRole="button"
                >
                  <Text style={styles.mono}>{faderLabel(x, s) || x.mesa}</Text>
                  <Text style={styles.dcaName} numberOfLines={1}>
                    {partes(x.origen).nombre}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

      {/* Lo que no cuadra */}
      {hallazgos.length ? (
        <View style={styles.block}>
          <Text style={styles.blockTitle}>Lo que no cuadra</Text>
          {hallazgos.map((x) => (
            <HallazgoCard
              key={x.id}
              h={x}
              mapeo={mapeo}
              canales={canales}
              onCanal={onCanal}
              onArreglar={actions.arreglar}
              onMarcar={actions.hallazgo}
              sinCanales={x.canales.length < 2}
            />
          ))}
        </View>
      ) : null}

      {/* Notas */}
      <View style={styles.block}>
        <Text style={styles.blockTitle}>Notas e incidencias</Text>
        {notas.map((n) => (
          <Pressable
            key={n.id}
            onLongPress={() =>
              void confirmAsync({
                title: '¿Quitar esta nota?',
                message: 'Se quita para todo el equipo.',
                confirmLabel: 'Quitar',
                destructive: true,
              }).then((ok) => {
                if (ok) {
                  h.remove();
                  actions.quitarNota(n.id);
                }
              })
            }
            accessibilityHint="Mantén para quitarla"
            style={styles.nota}
          >
            <MaterialIcons
              name={
                n.k === 'falla'
                  ? 'report-problem'
                  : n.k === 'cambio'
                    ? 'edit'
                    : 'notes'
              }
              size={18}
              color={n.k === 'falla' ? t.danger : t.textSecondary}
            />
            <View style={styles.flex}>
              <Text style={styles.notaTxt}>{n.txt}</Text>
              <Text style={styles.notaMeta}>
                {[n.by, cuando(n.at)].filter(Boolean).join(' · ')}
              </Text>
            </View>
          </Pressable>
        ))}
        <View style={styles.inputRow}>
          <TextInput
            value={nota}
            onChangeText={setNota}
            placeholder="Apuntar algo de este canal"
            placeholderTextColor={t.textMuted}
            style={[styles.input, styles.flex]}
            onSubmitEditing={() => {
              actions.nota(nota, 'nota', c.id);
              setNota('');
            }}
            returnKeyType="send"
            accessibilityLabel="Nota del canal"
          />
          <SendBtn
            disabled={!nota.trim()}
            label="Guardar nota"
            onPress={() => {
              h.add();
              actions.nota(nota, 'nota', c.id);
              setNota('');
            }}
          />
        </View>
      </View>

      {/* Columnas que no se conocen */}
      {c.extra && Object.keys(c.extra).length ? (
        <View style={styles.block}>
          <Text style={styles.blockTitle}>Más datos del documento</Text>
          {Object.entries(c.extra).map(([kk, v]) => (
            <Text key={kk} style={styles.extra}>
              <Text style={styles.extraKey}>{kk}: </Text>
              {v}
            </Text>
          ))}
        </View>
      ) : null}

      {editar ? null : cambiar}
    </View>
  );
}

function SendBtn({
  disabled,
  label,
  onPress,
  danger,
}: {
  disabled: boolean;
  label: string;
  onPress: () => void;
  danger?: boolean;
}) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      style={({ pressed }) => [
        sendStyles.btn,
        {
          backgroundColor: danger ? t.danger : t.text,
          opacity: disabled ? 0.35 : pressed ? 0.7 : 1,
        },
      ]}
    >
      <MaterialIcons
        name={danger ? 'report-problem' : 'send'}
        size={20}
        color={t.background}
      />
    </Pressable>
  );
}

const sendStyles = StyleSheet.create({
  btn: {
    width: TouchTarget.min,
    height: TouchTarget.min,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    flex: { flex: 1 },
    pressed: { opacity: 0.7 },
    wrap: { gap: spacing.lg, paddingBottom: spacing.lg },
    muted: { ...typography.caption, color: t.textSecondary },
    mono: {
      ...typography.subhead,
      fontFamily: mono,
      fontWeight: '700',
      color: t.text,
    },
    head: { gap: 2 },
    title: { ...typography.h2, color: t.text },
    sub: { ...typography.subhead, color: t.textSecondary },
    chain: {
      backgroundColor: t.card,
      borderRadius: radii.lg,
      padding: spacing.md,
    },
    paso: { flexDirection: 'row', gap: spacing.md },
    pasoRail: { alignItems: 'center', width: 36 },
    pasoIcon: {
      width: 36,
      height: 36,
      borderRadius: radii.pillFull,
      backgroundColor: t.backgroundSunken,
      alignItems: 'center',
      justifyContent: 'center',
    },
    railLine: {
      flex: 1,
      width: 2,
      minHeight: spacing.sm,
      backgroundColor: t.separator,
    },
    pasoBody: { paddingBottom: spacing.md, paddingTop: 2 },
    pasoLabel: { ...typography.caption, color: t.textSecondary },
    pasoValue: {
      ...typography.title,
      color: t.text,
      fontFamily: mono,
      fontVariant: ['tabular-nums'],
    },
    pasoSub: { ...typography.caption, color: t.textMuted },
    dcaLine: {
      ...typography.subhead,
      color: t.textSecondary,
      fontWeight: '600',
      marginLeft: 36 + spacing.md,
    },
    block: { gap: spacing.sm },
    blockTitle: { ...typography.sectionLabel, color: t.textSecondary },
    estados: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
    estadoBtn: {
      flexGrow: 1,
      flexBasis: '22%',
      minWidth: 120,
      minHeight: TouchTarget.live,
      borderRadius: radii.md,
      backgroundColor: t.card,
      alignItems: 'center',
      justifyContent: 'center',
      flexDirection: 'row',
      gap: spacing.xs,
      paddingHorizontal: spacing.sm,
    },
    estadoText: { ...typography.button, color: t.text },
    motivos: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
    motivo: {
      minHeight: TouchTarget.min,
      paddingHorizontal: spacing.md,
      borderRadius: radii.pillFull,
      backgroundColor: t.card,
      borderWidth: 1,
      borderColor: t.separator,
      justifyContent: 'center',
    },
    motivoText: { ...typography.subhead, color: t.text },
    inputRow: { flexDirection: 'row', gap: spacing.xs, alignItems: 'center' },
    input: {
      ...typography.body,
      color: t.text,
      backgroundColor: t.card,
      borderRadius: radii.md,
      minHeight: TouchTarget.min,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
    },
    nota: {
      flexDirection: 'row',
      gap: spacing.sm,
      backgroundColor: t.card,
      borderRadius: radii.md,
      padding: spacing.sm,
    },
    notaTxt: { ...typography.body, color: t.text },
    notaMeta: { ...typography.caption, color: t.textMuted },
    dcaList: { gap: spacing.xs },
    dcaItem: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      backgroundColor: t.card,
      borderRadius: radii.md,
      paddingHorizontal: spacing.md,
      minHeight: TouchTarget.min,
    },
    dcaName: { ...typography.body, color: t.text, flex: 1 },
    extra: { ...typography.subhead, color: t.text },
    extraKey: { color: t.textSecondary, fontWeight: '600' },
    field: { gap: 4 },
    fieldLabel: { ...typography.caption, color: t.textSecondary },
    editActions: {
      flexDirection: 'row',
      gap: spacing.sm,
      justifyContent: 'flex-end',
    },
    secondary: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.xs,
      minHeight: TouchTarget.min,
      borderRadius: radii.md,
      paddingHorizontal: spacing.md,
      backgroundColor: t.card,
    },
    secondaryText: { ...typography.button, color: t.text },
    primary: {
      minHeight: TouchTarget.min,
      borderRadius: radii.md,
      paddingHorizontal: spacing.lg,
      backgroundColor: t.accent,
      justifyContent: 'center',
    },
    primaryText: { ...typography.button, color: t.onAccent },
  });
