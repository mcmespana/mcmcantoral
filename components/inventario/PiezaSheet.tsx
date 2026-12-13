/**
 * Una pieza (`13-inventario-tecnico.md` §5.4): su mote, su código, sus
 * unidades si es un lote, su estado, de quién es, el año de compra y una
 * nota; dónde está (con «Mover»), y acciones de un toque: duplicar,
 * separar el lote (para etiquetar una a una) y borrar. Abajo, su
 * historial.
 *
 * Se edita un borrador y se guarda de una vez. Un código que ya lleva otra
 * pieza no se guarda: se avisa y la hoja sigue abierta.
 *
 * Escanear el código (F3): esta hoja es un `Modal` y la cámara es otro, y
 * iOS no apila dos. Por eso el botón llama a `onScan`: el padre cierra la
 * hoja, abre el escáner al terminar de cerrarse, y la vuelve a abrir con
 * `scanned`, que se pone en el borrador sin perder lo demás que se había
 * cambiado.
 */
import React, { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import BottomSheet from '@/components/BottomSheet';
import SheetScrollView from '@/components/sheet/sheetScroll';
import AppPrimaryButton from '@/components/ui/AppPrimaryButton';
import { MaterialIcons } from '@/components/ui/icons';
import { Choice, Stepper } from '@/components/inventario/parts';
import { useTheme } from '@/hooks/useTheme';
import {
  useInventarioActions,
  useInventarioIndex,
  usePiezaLog,
} from '@/hooks/useInventario';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import {
  ESTADOS,
  dondeLabel,
  normCode,
  piezaName,
  type Estado,
  type LogEntry,
  type Pieza,
} from '@/services/inventario';
import { confirmAsync } from '@/utils/confirmDialog';
import { h } from '@/utils/haptics';

type Glyph = keyof typeof MaterialIcons.glyphMap;

interface Draft {
  alias: string;
  code: string;
  qty: number;
  st: Estado;
  dueno?: string;
  anio: string;
  note: string;
}

const draftOf = (p?: Pieza): Draft => ({
  alias: p?.alias ?? '',
  code: p?.code ?? '',
  qty: p?.qty ?? 1,
  st: p?.st ?? 'bien',
  ...(p?.dueno ? { dueno: p.dueno } : {}),
  anio: p?.anio ? String(p.anio) : '',
  note: p?.note ?? '',
});

const pad = (n: number) => String(n).padStart(2, '0');

/** «13/12/26 18:05» */
export function logDate(at: number): string {
  const d = new Date(at);
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${pad(
    d.getFullYear() % 100,
  )} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function PiezaSheet({
  visible,
  onClose,
  onCloseComplete,
  piezaId,
  onMove,
  onScan,
  scanned,
}: {
  visible: boolean;
  onClose: () => void;
  onCloseComplete?: () => void;
  piezaId?: string;
  /** Mover esta pieza: el padre cierra esta hoja y abre la de destino. */
  onMove?: (piezaId: string) => void;
  /** Escanear su código: el padre cierra esta hoja y abre la cámara. */
  onScan?: () => void;
  /** El código recién escaneado: se pone al abrir (con lo demás intacto). */
  scanned?: string;
}) {
  const t = useTheme();
  const styles = createStyles(t);
  const { height } = useWindowDimensions();
  const ix = useInventarioIndex();
  const actions = useInventarioActions();
  const pieza = piezaId ? ix.pieza.get(piezaId) : undefined;
  const log = usePiezaLog(visible ? piezaId : undefined);

  const [draft, setDraft] = useState<Draft>(() => draftOf(pieza));
  const [error, setError] = useState<string | null>(null);

  // Se rellena al ABRIR (o si cambia la pieza con la hoja abierta).
  const [opened, setOpened] = useState<{ v: boolean; id?: string }>({
    v: visible,
    id: piezaId,
  });
  if (visible !== opened.v || (visible && piezaId !== opened.id)) {
    setOpened({ v: visible, id: piezaId });
    if (visible) {
      const code = scanned?.trim();
      // Vuelta del escáner a la misma pieza: se conserva el borrador.
      const base = code && opened.id === piezaId ? draft : draftOf(pieza);
      setDraft(code ? { ...base, code } : base);
      const other = code ? ix.code.get(normCode(code)) : undefined;
      setError(
        other && other.id !== piezaId
          ? `Ya lo lleva ${piezaName(ix, other)}`
          : null,
      );
    }
  }

  const set = (patch: Partial<Draft>) => {
    setError(null);
    setDraft((d) => ({ ...d, ...patch }));
  };

  const name = pieza ? piezaName(ix, pieza) : 'Pieza';
  const lote = (pieza?.qty ?? 1) > 1;

  const save = () => {
    if (!pieza) return;
    const code = draft.code.trim();
    if (code && code !== pieza.code) {
      const other = ix.code.get(normCode(code));
      if (other && other.id !== pieza.id) {
        h.error();
        setError(`Ya lo lleva ${piezaName(ix, other)}`);
        return;
      }
    }
    const anio = Number(draft.anio.trim());
    const {
      alias: _a,
      code: _c,
      dueno: _d,
      anio: _y,
      note: _n,
      ...rest
    } = pieza;
    const next: Pieza = {
      ...rest,
      qty: lote ? Math.max(1, draft.qty) : pieza.qty,
      st: draft.st,
      ...(draft.alias.trim() ? { alias: draft.alias.trim() } : {}),
      // Un lote no lleva código propio.
      ...(code && !(lote && draft.qty > 1) ? { code } : {}),
      ...(draft.dueno ? { dueno: draft.dueno } : {}),
      ...(Number.isInteger(anio) && anio >= 1950 && anio <= 2200
        ? { anio }
        : {}),
      ...(draft.note.trim() ? { note: draft.note.trim() } : {}),
    };
    actions.editPieza(next);
    h.success();
    onClose();
  };

  const duplicate = () => {
    if (!pieza) return;
    actions.duplicar(pieza.id, 1);
    h.success();
    onClose();
  };

  const split = () => {
    if (!pieza) return;
    actions.separar(pieza.id, pieza.qty);
    h.success();
    onClose();
  };

  const remove = async () => {
    if (!pieza) return;
    const ok = await confirmAsync({
      title: `¿Borrar «${name}»?`,
      message: lote
        ? `Se borran las ${pieza.qty} unidades del lote. Lo que lleve dentro se queda donde está.`
        : 'Lo que lleve dentro se queda donde está.',
      confirmLabel: 'Borrar',
      destructive: true,
    });
    if (!ok) return;
    actions.borrarPiezas([pieza.id]);
    h.remove();
    onClose();
  };

  const action = (
    key: string,
    label: string,
    icon: Glyph,
    onPress: () => void,
    danger?: boolean,
  ) => (
    <Pressable
      key={key}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.action,
        pressed && { backgroundColor: t.accentSoft },
      ]}
    >
      <MaterialIcons
        name={icon}
        size={20}
        color={danger ? t.danger : t.textSecondary}
      />
      <Text style={[styles.actionText, danger && { color: t.danger }]}>
        {label}
      </Text>
    </Pressable>
  );

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      onCloseComplete={onCloseComplete}
      title={name}
    >
      <SheetScrollView
        style={{ maxHeight: height * 0.8 }}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
      >
        {!pieza ? (
          <Text style={styles.meta}>
            Esta pieza ya no está en el inventario.
          </Text>
        ) : (
          <>
            <View style={styles.where}>
              <MaterialIcons name="place" size={20} color={t.textSecondary} />
              <Text style={styles.whereText} numberOfLines={2}>
                {dondeLabel(ix, pieza)}
              </Text>
              {onMove ? (
                <Pressable
                  onPress={() => onMove(pieza.id)}
                  accessibilityRole="button"
                  accessibilityLabel="Mover a otro sitio"
                  style={styles.moveBtn}
                >
                  <Text style={styles.link}>Mover</Text>
                </Pressable>
              ) : null}
            </View>

            {lote ? (
              <>
                <Text style={styles.label}>Unidades</Text>
                <Stepper
                  value={draft.qty}
                  onChange={(qty) => set({ qty })}
                  label="Unidades del lote"
                />
              </>
            ) : null}

            <Text style={styles.label}>Mote</Text>
            <TextInput
              value={draft.alias}
              onChangeText={(alias) => set({ alias })}
              placeholder="Ricky, Chiquitini…"
              placeholderTextColor={t.textMuted}
              style={styles.input}
              maxLength={60}
              accessibilityLabel="Mote"
            />

            {!lote ? (
              <>
                <Text style={styles.label}>Código de la etiqueta</Text>
                <View style={styles.codeLine}>
                  <TextInput
                    value={draft.code}
                    onChangeText={(code) => set({ code })}
                    placeholder="El de la pegatina"
                    placeholderTextColor={t.textMuted}
                    style={[
                      styles.input,
                      styles.flex,
                      error ? { borderColor: t.danger } : null,
                    ]}
                    autoCapitalize="characters"
                    autoCorrect={false}
                    maxLength={120}
                    accessibilityLabel="Código de la etiqueta"
                  />
                  {onScan ? (
                    <Pressable
                      onPress={() => {
                        h.tap();
                        onScan();
                      }}
                      accessibilityRole="button"
                      accessibilityLabel="Escanear el código"
                      style={({ pressed }) => [
                        styles.scanBtn,
                        pressed && { backgroundColor: t.accentSoft },
                      ]}
                    >
                      <MaterialIcons
                        name="qr-code-scanner"
                        size={24}
                        color={t.accentText}
                      />
                    </Pressable>
                  ) : null}
                </View>
                {error ? (
                  <Text style={styles.error} accessibilityLiveRegion="polite">
                    {error}
                  </Text>
                ) : null}
              </>
            ) : null}

            <Text style={styles.label}>Estado</Text>
            <View style={styles.chips}>
              {ESTADOS.map((e) => (
                <Choice
                  key={e.id}
                  label={e.label}
                  selected={draft.st === e.id}
                  onPress={() => set({ st: e.id })}
                  onCard
                />
              ))}
            </View>

            <Text style={styles.label}>De quién es</Text>
            <View style={styles.chips}>
              <Choice
                label="Del colegio"
                icon="school"
                selected={!draft.dueno}
                onPress={() => set({ dueno: undefined })}
                onCard
              />
              {ix.inv.duenos.map((d) => (
                <Choice
                  key={d.id}
                  label={d.name}
                  icon={d.kind === 'empresa' ? 'business' : 'person'}
                  selected={draft.dueno === d.id}
                  onPress={() => set({ dueno: d.id })}
                  onCard
                />
              ))}
            </View>

            <Text style={styles.label}>Año de compra</Text>
            <TextInput
              value={draft.anio}
              onChangeText={(anio) => set({ anio: anio.replace(/\D/g, '') })}
              placeholder="2024"
              placeholderTextColor={t.textMuted}
              style={styles.input}
              keyboardType="number-pad"
              maxLength={4}
              accessibilityLabel="Año de compra"
            />

            <Text style={styles.label}>Nota</Text>
            <TextInput
              value={draft.note}
              onChangeText={(note) => set({ note })}
              placeholder="La cinta está floja, el canal 2 cruje…"
              placeholderTextColor={t.textMuted}
              style={[styles.input, styles.multi]}
              multiline
              maxLength={2000}
              accessibilityLabel="Nota"
            />

            <AppPrimaryButton
              label="Guardar"
              icon="check"
              color={t.accent}
              textColor={t.onAccent}
              style={styles.save}
              onPress={save}
            />

            <View style={styles.actions}>
              {action('dup', 'Duplicar', 'content-copy', duplicate)}
              {lote
                ? action('split', 'Separar el lote', 'call-split', split)
                : null}
              {action(
                'del',
                'Borrar',
                'delete-outline',
                () => void remove(),
                true,
              )}
            </View>

            <Text style={styles.label}>Historial</Text>
            {log.length ? (
              log.slice(0, 30).map((e: LogEntry) => (
                <View key={e.id} style={styles.logRow}>
                  <Text style={styles.logDate}>
                    {logDate(e.at)}
                    {e.by ? ` · ${e.by}` : ''}
                  </Text>
                  <Text style={styles.logText}>{e.txt}</Text>
                </View>
              ))
            ) : (
              <Text style={styles.meta}>Sin movimientos todavía</Text>
            )}
          </>
        )}
      </SheetScrollView>
    </BottomSheet>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    content: { paddingBottom: spacing.lg },
    meta: { ...typography.caption, color: t.textMuted },
    where: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      minHeight: TouchTarget.min,
    },
    whereText: { ...typography.subhead, color: t.textSecondary, flex: 1 },
    moveBtn: {
      minHeight: TouchTarget.min,
      justifyContent: 'center',
      paddingHorizontal: spacing.sm,
    },
    link: { ...typography.button, color: t.accentText },
    label: {
      ...typography.sectionLabel,
      color: t.textSecondary,
      marginTop: spacing.md,
      marginBottom: spacing.xs,
    },
    flex: { flex: 1 },
    codeLine: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    scanBtn: {
      width: TouchTarget.live,
      height: TouchTarget.live,
      borderRadius: radii.md,
      backgroundColor: t.backgroundSunken,
      alignItems: 'center',
      justifyContent: 'center',
    },
    input: {
      ...typography.body,
      color: t.text,
      backgroundColor: t.cardRaised,
      borderRadius: radii.md,
      paddingHorizontal: spacing.md,
      minHeight: TouchTarget.min,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: 'transparent',
    },
    multi: {
      minHeight: TouchTarget.live * 1.5,
      paddingTop: spacing.sm,
      textAlignVertical: 'top',
    },
    error: { ...typography.caption, color: t.danger, marginTop: spacing.xs },
    chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
    save: { marginTop: spacing.lg, minHeight: TouchTarget.live },
    actions: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
      marginTop: spacing.md,
    },
    action: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      minHeight: TouchTarget.min,
      paddingHorizontal: spacing.md,
      borderRadius: radii.pillFull,
      backgroundColor: t.cardRaised,
    },
    actionText: { ...typography.button, color: t.text },
    logRow: {
      paddingVertical: spacing.xs,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: t.separator,
    },
    logDate: {
      ...typography.footnote,
      color: t.textMuted,
      fontVariant: ['tabular-nums'],
    },
    logText: { ...typography.subhead, color: t.text },
  });
