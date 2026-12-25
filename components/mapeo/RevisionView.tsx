/**
 * Revisar (`14-mapeo-de-direcciones.md` §4): lo que no cuadra en el mapeo,
 * de la revisión de la app y de la IA, con su arreglo de un toque.
 *
 * Cada hallazgo dice **quién lo está mirando** («Lo estoy mirando · DP»), y
 * se cierra como **arreglado** o **da igual, es así**. Todo compartido y en
 * tiempo real: nadie mira lo mismo dos veces.
 */
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialIcons } from '@/components/ui/icons';
import { useTheme } from '@/hooks/useTheme';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import {
  HZ_LABEL,
  arreglosAplicables,
  campoLabel,
  faderLabel,
  marcaDe,
  partes,
  type Canal,
  type Hallazgo,
  type HzEstado,
  type Mapeo,
  type Nivel,
} from '@/services/mapeo';
import { NIVEL_ICON, NIVEL_LABEL, mono, nivelTono } from './parts';
import { h as haptics } from '@/utils/haptics';

const NIVELES: Nivel[] = ['error', 'aviso', 'duda', 'mejora'];
const TITULO: Record<Nivel, string> = {
  error: 'Errores: así no funciona',
  aviso: 'Revisar: puede que esté mal',
  duda: 'Por confirmar: el documento duda',
  mejora: 'Ideas para mejorar el mapeo',
};

export default function RevisionView({
  mapeo,
  pendientes,
  resueltos,
  ia,
  onCanal,
  onArreglar,
  onArreglarVarios,
  onMarcar,
}: {
  mapeo: Mapeo;
  pendientes: Hallazgo[];
  /** Los ya arreglados o que dan igual (para deshacer). */
  resueltos: Hallazgo[];
  /** La tarjeta de la IA (`IaBanner`). */
  ia: React.ReactNode;
  onCanal: (cid: string) => void;
  onArreglar: (h: Hallazgo) => void;
  /** Aplicar varios arreglos de golpe («acepto, acepto, acepto»). */
  onArreglarVarios: (hs: Hallazgo[]) => void;
  onMarcar: (h: Hallazgo, s: HzEstado | null) => void;
}) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const [verResueltos, setVerResueltos] = useState(false);
  const canales = useMemo(
    () => new Map(mapeo.canales.map((c) => [c.id, c])),
    [mapeo.canales],
  );
  const aplicables = arreglosAplicables(pendientes, canales);

  return (
    <View style={styles.wrap}>
      {ia}
      {aplicables.length > 1 ? (
        <ArreglosEnBloque
          key={aplicables.map((x) => x.id).join()}
          mapeo={mapeo}
          hs={aplicables}
          canales={canales}
          onAplicar={onArreglarVarios}
        />
      ) : null}
      {pendientes.length === 0 ? (
        <View style={styles.empty}>
          <MaterialIcons name="verified" size={40} color={t.success} />
          <Text style={styles.emptyTitle}>Todo cuadra</Text>
          <Text style={styles.emptySub}>
            No hay nada pendiente de revisar en este mapeo.
          </Text>
        </View>
      ) : null}
      {NIVELES.map((n) => {
        const list = pendientes.filter((x) => x.nivel === n);
        if (!list.length) return null;
        return (
          <View key={n} style={styles.group}>
            <Text style={styles.groupTitle} accessibilityRole="header">
              {TITULO[n]} · {list.length}
            </Text>
            {list.map((x) => (
              <HallazgoCard
                key={x.id}
                h={x}
                mapeo={mapeo}
                canales={canales}
                onCanal={onCanal}
                onArreglar={onArreglar}
                onMarcar={onMarcar}
              />
            ))}
          </View>
        );
      })}
      {resueltos.length ? (
        <View style={styles.group}>
          <Pressable
            onPress={() => {
              haptics.toggle();
              setVerResueltos((v) => !v);
            }}
            accessibilityRole="button"
            accessibilityState={{ expanded: verResueltos }}
            style={styles.toggle}
          >
            <Text style={styles.groupTitle}>
              Resueltos · {resueltos.length}
            </Text>
            <MaterialIcons
              name={verResueltos ? 'expand-less' : 'expand-more'}
              size={22}
              color={t.textSecondary}
            />
          </Pressable>
          {verResueltos
            ? resueltos.map((x) => (
                <HallazgoCard
                  key={x.id}
                  h={x}
                  mapeo={mapeo}
                  canales={canales}
                  onCanal={onCanal}
                  onArreglar={onArreglar}
                  onMarcar={onMarcar}
                />
              ))
            : null}
        </View>
      ) : null}
    </View>
  );
}

/**
 * Todos los arreglos de un toque juntos: se repasan (todos marcados de
 * entrada), se quita el que no convenza y se aplican de una vez.
 */
function ArreglosEnBloque({
  mapeo,
  hs,
  canales,
  onAplicar,
}: {
  mapeo: Mapeo;
  hs: Hallazgo[];
  canales: Map<string, Canal>;
  onAplicar: (hs: Hallazgo[]) => void;
}) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const [abierto, setAbierto] = useState(false);
  const [fuera, setFuera] = useState<Set<string>>(() => new Set());
  const elegidos = hs.filter((x) => !fuera.has(x.id));
  return (
    <View style={styles.lote}>
      <Pressable
        onPress={() => {
          haptics.toggle();
          setAbierto((v) => !v);
        }}
        accessibilityRole="button"
        accessibilityState={{ expanded: abierto }}
        style={styles.loteHead}
      >
        <MaterialIcons name="auto-fix-high" size={22} color={t.accentText} />
        <View style={styles.flex}>
          <Text style={styles.loteTitle}>
            {hs.length} arreglos listos para aplicar
          </Text>
          <Text style={styles.loteSub}>
            {abierto
              ? 'Quita los que no te convenzan y aplica el resto.'
              : 'Repásalos y acéptalos de una vez.'}
          </Text>
        </View>
        <MaterialIcons
          name={abierto ? 'expand-less' : 'expand-more'}
          size={24}
          color={t.textSecondary}
        />
      </Pressable>
      {abierto ? (
        <>
          {hs.map((x) => {
            if (!x.fix) return null;
            const c = canales.get(x.fix.c);
            if (!c) return null;
            const s = mapeo.secciones.find((y) => y.id === c.s);
            const code = faderLabel(c, s) || c.mesa || c.manguera || '';
            const si = !fuera.has(x.id);
            return (
              <Pressable
                key={x.id}
                onPress={() => {
                  haptics.select();
                  setFuera((prev) => {
                    const next = new Set(prev);
                    if (next.has(x.id)) next.delete(x.id);
                    else next.add(x.id);
                    return next;
                  });
                }}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: si }}
                accessibilityLabel={`${partes(c.origen).nombre || code}: ${campoLabel(x.fix.campo)} ${c[x.fix.campo] || 'vacío'} a ${x.fix.valor || 'vacío'}`}
                style={({ pressed }) => [
                  styles.loteRow,
                  pressed && styles.pressed,
                ]}
              >
                <MaterialIcons
                  name={si ? 'check-box' : 'check-box-outline-blank'}
                  size={24}
                  color={si ? t.text : t.textSecondary}
                />
                <View style={styles.flex}>
                  <Text style={styles.loteRowTitle} numberOfLines={1}>
                    {code ? `${code} · ` : ''}
                    {partes(c.origen).nombre || 'Libre'}
                  </Text>
                  <Text style={styles.loteRowFix} numberOfLines={2}>
                    {campoLabel(x.fix.campo)}: {c[x.fix.campo] || '—'} →{' '}
                    <Text style={styles.loteRowNew}>
                      {x.fix.valor || '(vacío)'}
                    </Text>
                  </Text>
                </View>
                {x.src === 'ia' ? (
                  <MaterialIcons
                    name="auto-awesome"
                    size={14}
                    color={t.accentText}
                    accessibilityLabel="De la IA"
                  />
                ) : null}
              </Pressable>
            );
          })}
          <Pressable
            disabled={!elegidos.length}
            onPress={() => {
              haptics.success();
              onAplicar(elegidos);
            }}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.loteBtn,
              !elegidos.length && styles.disabled,
              pressed && styles.pressed,
            ]}
          >
            <MaterialIcons name="done-all" size={20} color={t.background} />
            <Text style={styles.loteBtnText}>
              Aplicar {elegidos.length} arreglo
              {elegidos.length === 1 ? '' : 's'}
            </Text>
          </Pressable>
        </>
      ) : null}
    </View>
  );
}

/** Una tarjeta de hallazgo; también la usa el detalle de canal. */
export function HallazgoCard({
  h,
  mapeo,
  canales,
  onCanal,
  onArreglar,
  onMarcar,
  sinCanales,
}: {
  h: Hallazgo;
  mapeo: Mapeo;
  canales: Map<string, Canal>;
  onCanal?: (cid: string) => void;
  onArreglar: (h: Hallazgo) => void;
  onMarcar: (h: Hallazgo, s: HzEstado | null) => void;
  /** Dentro del detalle de un canal, sin los chips de canal. */
  sinCanales?: boolean;
}) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const marca = marcaDe(mapeo, h);
  const cerrado = marca?.s === 'arreglado' || marca?.s === 'ignorado';
  const fixCanal = h.fix ? canales.get(h.fix.c) : undefined;
  const actual = fixCanal && h.fix ? (fixCanal[h.fix.campo] ?? '') : '';
  const yaPuesto = !!h.fix && actual === h.fix.valor;
  const tono = nivelTono(t, h.nivel);

  return (
    <View style={[styles.card, cerrado && styles.cardClosed]}>
      <View style={styles.cardHead}>
        <MaterialIcons name={NIVEL_ICON[h.nivel]} size={20} color={tono} />
        <Text style={[styles.nivel, { color: tono }]}>
          {NIVEL_LABEL[h.nivel]}
        </Text>
        {h.src === 'ia' ? (
          <View style={styles.iaTag} accessibilityLabel="Lo ha visto la IA">
            <MaterialIcons name="auto-awesome" size={12} color={t.accentText} />
            <Text style={styles.iaTagText}>IA</Text>
          </View>
        ) : null}
        <View style={styles.flex} />
        {marca ? (
          <Text style={styles.marca} numberOfLines={1}>
            {HZ_LABEL[marca.s]}
            {marca.by ? ` · ${marca.by}` : ''}
          </Text>
        ) : null}
      </View>
      <Text style={styles.txt}>{h.txt}</Text>

      {!sinCanales && h.canales.length ? (
        <View style={styles.chips}>
          {h.canales.map((cid) => {
            const c = canales.get(cid);
            if (!c) return null;
            const s = mapeo.secciones.find((x) => x.id === c.s);
            const n = partes(c.origen).nombre || c.origen || 'Libre';
            const code = faderLabel(c, s) || c.mesa || c.manguera || '';
            return (
              <Pressable
                key={cid}
                onPress={() => {
                  haptics.navigate();
                  onCanal?.(cid);
                }}
                accessibilityRole="button"
                accessibilityLabel={`Ir al canal ${n}`}
                hitSlop={spacing.xs}
                style={({ pressed }) => [
                  styles.chip,
                  pressed && styles.pressed,
                ]}
              >
                {code ? <Text style={styles.chipCode}>{code}</Text> : null}
                <Text style={styles.chipText} numberOfLines={1}>
                  {n}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {cerrado ? (
        <View style={styles.actions}>
          <Accion
            icon="undo"
            label="Volver a abrir"
            onPress={() => onMarcar(h, null)}
          />
        </View>
      ) : (
        <View style={styles.actions}>
          {h.fix && fixCanal && !yaPuesto ? (
            <Accion
              icon="auto-fix-high"
              label={`${campoLabel(h.fix.campo)}: ${h.fix.valor || '(vacío)'}`}
              hint={actual ? `Ahora pone ${actual}` : undefined}
              strong
              onPress={() => {
                haptics.success();
                onArreglar(h);
              }}
            />
          ) : null}
          {marca?.s === 'mirando' ? (
            <Accion
              icon="check"
              label="Arreglado"
              onPress={() => onMarcar(h, 'arreglado')}
            />
          ) : (
            <Accion
              icon="visibility"
              label="Lo miro yo"
              onPress={() => onMarcar(h, 'mirando')}
            />
          )}
          {marca?.s !== 'mirando' && !h.fix ? (
            <Accion
              icon="check"
              label={h.nivel === 'mejora' ? 'Hecho' : 'Arreglado'}
              onPress={() => onMarcar(h, 'arreglado')}
            />
          ) : null}
          <Accion
            icon="do-not-disturb-on"
            label="Da igual"
            onPress={() => onMarcar(h, 'ignorado')}
          />
        </View>
      )}
    </View>
  );
}

function Accion({
  icon,
  label,
  hint,
  strong,
  onPress,
}: {
  icon: 'auto-fix-high' | 'check' | 'visibility' | 'do-not-disturb-on' | 'undo';
  label: string;
  hint?: string;
  strong?: boolean;
  onPress: () => void;
}) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  return (
    <Pressable
      onPress={() => {
        if (!strong) haptics.tap();
        onPress();
      }}
      accessibilityRole="button"
      accessibilityLabel={strong ? `Arreglar: ${label}` : label}
      accessibilityHint={hint}
      style={({ pressed }) => [
        styles.accion,
        strong && {
          backgroundColor: t.text,
          paddingHorizontal: spacing.md,
        },
        pressed && styles.pressed,
      ]}
    >
      <MaterialIcons
        name={icon}
        size={18}
        color={strong ? t.background : t.textSecondary}
      />
      <Text
        style={[
          styles.accionText,
          !strong && { color: t.textSecondary },
          strong && { color: t.background, fontFamily: mono },
        ]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    flex: { flex: 1 },
    pressed: { opacity: 0.7 },
    wrap: { gap: spacing.lg },
    disabled: { opacity: 0.4 },
    lote: {
      backgroundColor: t.card,
      borderRadius: radii.lg,
      padding: spacing.md,
      gap: spacing.xs,
    },
    loteHead: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      minHeight: TouchTarget.min,
    },
    loteTitle: { ...typography.title, color: t.text },
    loteSub: { ...typography.caption, color: t.textSecondary },
    loteRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      minHeight: TouchTarget.min,
      paddingVertical: spacing.xs,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: t.separator,
    },
    loteRowTitle: { ...typography.subhead, color: t.text, fontWeight: '600' },
    loteRowFix: {
      ...typography.caption,
      color: t.textSecondary,
      fontFamily: mono,
    },
    loteRowNew: { color: t.text, fontWeight: '700' },
    loteBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.sm,
      minHeight: TouchTarget.min,
      borderRadius: radii.md,
      backgroundColor: t.text,
      marginTop: spacing.xs,
    },
    loteBtnText: { ...typography.button, color: t.background },
    empty: {
      alignItems: 'center',
      gap: spacing.xs,
      paddingVertical: spacing.xl,
    },
    emptyTitle: { ...typography.h3, color: t.text },
    emptySub: {
      ...typography.subhead,
      color: t.textSecondary,
      textAlign: 'center',
    },
    group: { gap: spacing.sm },
    groupTitle: { ...typography.sectionLabel, color: t.textSecondary },
    toggle: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      minHeight: TouchTarget.min,
    },
    card: {
      backgroundColor: t.card,
      borderRadius: radii.lg,
      padding: spacing.md,
      gap: spacing.sm,
    },
    cardClosed: { opacity: 0.7 },
    cardHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
    nivel: { ...typography.caption, fontWeight: '700' },
    iaTag: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 2,
      backgroundColor: t.accentSoft,
      borderRadius: radii.xs,
      paddingHorizontal: 6,
      paddingVertical: 1,
    },
    iaTagText: { ...typography.micro, fontWeight: '800', color: t.accentText },
    marca: {
      ...typography.caption,
      color: t.textSecondary,
      fontWeight: '600',
      flexShrink: 1,
    },
    txt: { ...typography.body, color: t.text },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
    chip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: t.backgroundSunken,
      borderRadius: radii.sm,
      paddingHorizontal: spacing.sm,
      minHeight: 36,
      maxWidth: 260,
    },
    chipCode: {
      ...typography.caption,
      fontFamily: mono,
      fontWeight: '700',
      color: t.textSecondary,
    },
    chipText: { ...typography.subhead, color: t.text, flexShrink: 1 },
    actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
    // Lo de siempre («Lo miro yo», «Da igual»), en texto: el único botón
    // lleno es el arreglo.
    accion: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      minHeight: TouchTarget.min,
      paddingHorizontal: spacing.sm,
      borderRadius: radii.md,
      maxWidth: '100%',
    },
    accionText: { ...typography.button, color: t.text, flexShrink: 1 },
  });
