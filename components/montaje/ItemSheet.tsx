/**
 * Las opciones de una cosa del material (`10` §3): cogido, «cogí 3 de 4»,
 * no se lleva, no lo encuentro, una nota rápida y, más abajo, cambiarla
 * (nombre, unidades, sitio, categoría) o quitarla. Nada de formularios para
 * marcar: cada opción es un botón de 56 pt que marca y cierra.
 *
 * Sin `item`, es la hoja de «Añadir a la lista».
 */
import React, { useRef, useState } from 'react';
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
import FilterChip from '@/components/ui/FilterChip';
import { MaterialIcons } from '@/components/ui/icons';
import { useTheme } from '@/hooks/useTheme';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import {
  CATEGORIES,
  ORIGENES,
  categoryLabel,
  origenLabel,
  parseLineasMaterial,
  type CategoryId,
  type ItemMark,
  type ItemState,
  type MaterialItem,
  type Origen,
  type Trip,
} from '@/services/montaje';
import { SIN_SITIO, sitioDeRef } from '@/services/montaje/inventario';
import { useInventarioIndex } from '@/hooks/useInventario';
import { openCantoral } from '@/utils/cantoralNavigation';
import { h } from '@/utils/haptics';
import SheetScrollView from '@/components/sheet/sheetScroll';

type Glyph = keyof typeof MaterialIcons.glyphMap;

export interface ItemDraft {
  name: string;
  units: number;
  site: string;
  cat: CategoryId;
  note?: string;
  /** De fuera del inventario (alquilado, prestado, de casa). */
  origen?: Origen;
}

const DE_QUIEN: Record<Origen['k'], string> = {
  alquilado: '¿A quién? (Sonido Levante…)',
  prestado: '¿Quién lo presta?',
  casa: '¿De casa de quién?',
};

export default function ItemSheet({
  visible,
  onClose,
  trip,
  item,
  mark,
  expected,
  sites,
  defaultSite,
  onMark,
  onSave,
  onDelete,
}: {
  visible: boolean;
  onClose: () => void;
  trip: Trip;
  /** Sin cosa: añadir una nueva a la lista. */
  item: MaterialItem | null;
  mark?: ItemMark;
  /** Unidades que tocan en este viaje. */
  expected: number;
  sites: string[];
  defaultSite?: string;
  onMark: (s: ItemState | null, extra?: { n?: number; note?: string }) => void;
  onSave: (draft: ItemDraft) => void;
  onDelete: () => void;
}) {
  const t = useTheme();
  const styles = createStyles(t);
  const { height } = useWindowDimensions();
  const ix = useInventarioIndex();
  const creating = !item;
  // Ir a la ficha del inventario: al acabar de cerrarse la hoja.
  const fichaAfterClose = useRef<string | null>(null);
  const ref = item?.ref;
  const refFicha = ref ? ix.ficha.get(ref.f) : undefined;
  const refPieza = ref?.p ? ix.pieza.get(ref.p) : undefined;
  const refDonde = ref ? sitioDeRef(ix, ref) : undefined;
  const [note, setNote] = useState('');
  const [taken, setTaken] = useState(expected);
  const [editing, setEditing] = useState(false);
  // «Varias a la vez»: una cosa por línea, con el mismo sitio, categoría y
  // origen (material alquilado o prestado: llega todo del mismo sitio).
  const [many, setMany] = useState(false);
  const [manyText, setManyText] = useState('');
  const [draft, setDraft] = useState<ItemDraft>({
    name: '',
    units: 1,
    site: '',
    cat: 'otros',
  });

  // Se rellena al ABRIR, ajustando el estado durante el render (patrón
  // de React para «cambiar estado cuando cambia una prop»).
  const [lastVisible, setLastVisible] = useState(visible);
  if (visible !== lastVisible) {
    setLastVisible(visible);
    if (visible) {
      setNote(mark?.note ?? '');
      setTaken(
        mark?.s === 'ok' && mark.n !== undefined
          ? mark.n
          : Math.max(0, expected - 1),
      );
      setEditing(creating);
      setMany(false);
      setManyText('');
      setDraft(
        item
          ? {
              name: item.name,
              units: item.units,
              site: item.site,
              cat: item.cat,
              note: item.note,
              origen: item.origen,
            }
          : {
              name: '',
              units: 1,
              site: defaultSite ?? sites[0] ?? '',
              cat: 'otros',
            },
      );
    }
  }

  const words =
    trip === 'ida'
      ? {
          ok: 'Cogido',
          partial: 'Cogí',
          lost: 'No lo encuentro',
          skip: 'No se lleva',
        }
      : {
          ok: 'Recogido',
          partial: 'Recogí',
          lost: 'No ha vuelto',
          skip: 'No se recoge',
        };

  const markAndClose = (s: ItemState | null, extra: { n?: number } = {}) => {
    if (s === 'ok') h.success();
    else h.tap();
    // La nota va siempre (`''` la borra): si no, quitarla no se guardaba.
    onMark(s, { ...extra, note: note.trim() });
    onClose();
  };

  // Estado actual (`null`: pendiente), para guardar solo la nota sin tocarlo.
  const currentState: ItemState | null =
    mark && mark.s !== 'pending' ? mark.s : null;

  // Cerrar la hoja (fondo, arrastre, «Hecho») guarda la nota si ha cambiado.
  // Antes solo se guardaba al tocar un estado: escrita en una cosa pendiente
  // y cerrada, se perdía (usuario, 06/12/2026).
  const saveNoteAndClose = () => {
    if (item && note.trim() !== (mark?.note ?? '')) {
      h.tap();
      onMark(currentState, {
        ...(mark?.n !== undefined ? { n: mark.n } : {}),
        note: note.trim(),
      });
    }
    onClose();
  };

  const option = (
    key: string,
    icon: Glyph,
    label: string,
    onPress: () => void,
    o: { tone?: 'danger' | 'accent' | 'muted'; current?: boolean } = {},
  ) => (
    <Pressable
      key={key}
      onPress={onPress}
      style={({ pressed }) => [
        styles.option,
        o.current && styles.optionCurrent,
        pressed && styles.pressed,
      ]}
      accessibilityRole="button"
      accessibilityState={o.current ? { selected: true } : undefined}
      accessibilityLabel={label}
    >
      <MaterialIcons
        name={icon}
        size={24}
        color={
          o.tone === 'danger'
            ? t.danger
            : o.tone === 'accent'
              ? t.accentText
              : t.textSecondary
        }
      />
      <Text style={styles.optionText}>{label}</Text>
      {o.current ? (
        <MaterialIcons name="check" size={20} color={t.textMuted} />
      ) : null}
    </Pressable>
  );

  const lineas = many ? parseLineasMaterial(manyText) : [];
  const canSave = many
    ? lineas.length > 0 && !!draft.site.trim()
    : !!draft.name.trim() && !!draft.site.trim() && draft.units >= 1;

  return (
    <BottomSheet
      visible={visible}
      onClose={saveNoteAndClose}
      onCloseComplete={() => {
        const id = fichaAfterClose.current;
        fichaAfterClose.current = null;
        if (id) openCantoral('Ficha', { id });
      }}
      title={creating ? 'Añadir a la lista' : item.name}
    >
      <SheetScrollView
        style={{ maxHeight: height * 0.75 }}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
      >
        {item ? (
          <>
            <Text style={styles.meta}>
              {expected} {expected === 1 ? 'unidad' : 'unidades'} · {item.site}{' '}
              · {categoryLabel(item.cat)}
              {item.note ? ` · ${item.note}` : ''}
              {item.origen ? ` · ${origenLabel(item.origen)}` : ''}
            </Text>
            {ref ? (
              <Pressable
                onPress={() => {
                  if (!refFicha) return;
                  h.navigate();
                  fichaAfterClose.current = refFicha.id;
                  saveNoteAndClose();
                }}
                disabled={!refFicha}
                style={({ pressed }) => [
                  styles.refRow,
                  pressed && styles.pressed,
                ]}
                accessibilityRole="link"
                accessibilityLabel={
                  refFicha
                    ? `Del inventario: ${refFicha.name}${refDonde ? `, ${refDonde === SIN_SITIO ? 'sin sitio' : `ahora ${refDonde.startsWith('En ') ? refDonde.toLowerCase() : `en ${refDonde}`}`}` : ''}. Abrir su ficha`
                    : 'Ya no está en el inventario'
                }
              >
                <MaterialIcons
                  name="inventory"
                  size={22}
                  color={t.textSecondary}
                />
                <View style={styles.refBody}>
                  <Text style={styles.refTitle} numberOfLines={1}>
                    {refFicha
                      ? `Del inventario: ${refPieza?.alias ?? refFicha.name}`
                      : 'Ya no está en el inventario'}
                  </Text>
                  {refFicha && refDonde ? (
                    <Text style={styles.refSub} numberOfLines={2}>
                      {refDonde === SIN_SITIO
                        ? 'Aún sin sitio en el inventario'
                        : refDonde.startsWith('En ')
                          ? `Ahora ${refDonde.charAt(0).toLowerCase()}${refDonde.slice(1)}`
                          : `Ahora en ${refDonde}`}
                    </Text>
                  ) : null}
                </View>
                {refFicha ? (
                  <MaterialIcons
                    name="chevron-right"
                    size={22}
                    color={t.textMuted}
                  />
                ) : null}
              </Pressable>
            ) : null}
            <View style={styles.options}>
              {option(
                'ok',
                'check-circle',
                words.ok,
                () => markAndClose('ok'),
                {
                  tone: 'accent',
                  current: mark?.s === 'ok' && mark.n === undefined,
                },
              )}
              {expected > 1 ? (
                <View style={[styles.option, styles.partial]}>
                  <MaterialIcons
                    name="exposure"
                    size={24}
                    color={t.accentText}
                  />
                  <Text style={styles.optionText}>{words.partial}</Text>
                  <Stepper
                    value={taken}
                    min={0}
                    max={expected - 1}
                    onChange={setTaken}
                    label="Unidades"
                  />
                  <Text style={styles.of}>de {expected}</Text>
                  <Pressable
                    onPress={() => markAndClose('ok', { n: taken })}
                    style={({ pressed }) => [
                      styles.go,
                      pressed && styles.pressed,
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={`${words.partial} ${taken} de ${expected}`}
                  >
                    <MaterialIcons
                      name="check"
                      size={22}
                      color={t.accentText}
                    />
                  </Pressable>
                </View>
              ) : null}
              {option(
                'skip',
                'remove-circle-outline',
                words.skip,
                () => markAndClose('skip'),
                {
                  current: mark?.s === 'skip',
                },
              )}
              {option(
                'lost',
                'search-off',
                words.lost,
                () => markAndClose('lost'),
                {
                  tone: 'danger',
                  current: mark?.s === 'lost',
                },
              )}
              {currentState
                ? option('undo', 'undo', 'Dejarlo pendiente', () =>
                    markAndClose(null),
                  )
                : null}
            </View>

            <Text style={styles.label}>Nota rápida</Text>
            <TextInput
              value={note}
              onChangeText={setNote}
              placeholder="«Está en la furgo», «falta una pila»…"
              placeholderTextColor={t.textMuted}
              style={styles.input}
              maxLength={200}
              accessibilityLabel="Nota rápida"
              onSubmitEditing={saveNoteAndClose}
              returnKeyType="done"
            />
            <Text style={styles.help}>
              Se guarda al cerrar y sale debajo del nombre en la lista. Dicta
              con el micro del teclado.
            </Text>

            {!editing ? (
              <Pressable
                onPress={() => setEditing(true)}
                style={({ pressed }) => [
                  styles.editLink,
                  pressed && styles.pressed,
                ]}
                accessibilityRole="button"
              >
                <MaterialIcons name="edit" size={20} color={t.accentText} />
                <Text style={styles.editLinkText}>
                  Cambiar nombre, unidades, sitio o categoría
                </Text>
              </Pressable>
            ) : null}
          </>
        ) : null}

        {editing ? (
          <View style={item ? styles.editBox : undefined}>
            {creating ? (
              <View style={styles.cats}>
                <FilterChip
                  label="Una cosa"
                  selected={!many}
                  onPress={() => setMany(false)}
                  onCard
                />
                <FilterChip
                  label="Varias a la vez"
                  selected={many}
                  onPress={() => setMany(true)}
                  onCard
                />
              </View>
            ) : null}
            {many ? (
              <>
                <Text style={styles.label}>Qué son (una por línea)</Text>
                <TextInput
                  value={manyText}
                  onChangeText={setManyText}
                  placeholder={'Micro inalámbrico\n4 atriles\n3 × cables XLR'}
                  placeholderTextColor={t.textMuted}
                  style={[styles.input, styles.manyInput]}
                  multiline
                  autoFocus
                  autoCapitalize="sentences"
                  accessibilityLabel="Lista de cosas, una por línea"
                />
                <Text style={styles.help}>
                  {lineas.length
                    ? `${lineas.length} ${lineas.length === 1 ? 'cosa' : 'cosas'} · ${lineas.reduce((n, l) => n + l.units, 0)} unidades. Un número delante son las unidades («4 atriles»).`
                    : 'Un número delante son las unidades («4 atriles»). Todas llevarán el mismo sitio, categoría y origen.'}
                </Text>
              </>
            ) : (
              <>
                <Text style={styles.label}>Qué es</Text>
                <TextInput
                  value={draft.name}
                  onChangeText={(name) => setDraft((d) => ({ ...d, name }))}
                  placeholder="Micro inalámbrico"
                  placeholderTextColor={t.textMuted}
                  style={styles.input}
                  autoFocus={creating}
                  maxLength={120}
                  accessibilityLabel="Nombre"
                />
                <Text style={styles.label}>Unidades</Text>
                <Stepper
                  value={draft.units}
                  min={1}
                  max={999}
                  onChange={(units) => setDraft((d) => ({ ...d, units }))}
                  label="Unidades"
                  large
                />
              </>
            )}
            <Text style={styles.label}>Dónde está</Text>
            {sites.length ? (
              <SheetScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chips}
              >
                {sites.map((s) => (
                  <FilterChip
                    key={s}
                    label={s}
                    selected={draft.site === s}
                    onPress={() => setDraft((d) => ({ ...d, site: s }))}
                    onCard
                  />
                ))}
              </SheetScrollView>
            ) : null}
            <TextInput
              value={draft.site}
              onChangeText={(site) => setDraft((d) => ({ ...d, site }))}
              placeholder="Iglesia, almacén, furgo…"
              placeholderTextColor={t.textMuted}
              style={styles.input}
              maxLength={60}
              accessibilityLabel="Sitio"
            />
            <Text style={styles.label}>Categoría</Text>
            <View style={styles.cats}>
              {CATEGORIES.map((c) => (
                <FilterChip
                  key={c.id}
                  label={c.label}
                  selected={draft.cat === c.id}
                  onPress={() => setDraft((d) => ({ ...d, cat: c.id }))}
                  onCard
                  accessibilityLabel={`Categoría ${c.label}`}
                />
              ))}
            </View>
            {!item?.ref ? (
              <>
                <Text style={styles.label}>De dónde sale</Text>
                <View style={styles.cats}>
                  <FilterChip
                    label="Nuestro"
                    selected={!draft.origen}
                    onPress={() =>
                      setDraft((d) => ({ ...d, origen: undefined }))
                    }
                    onCard
                  />
                  {ORIGENES.map((o) => (
                    <FilterChip
                      key={o.id}
                      label={o.label}
                      selected={draft.origen?.k === o.id}
                      onPress={() =>
                        setDraft((d) => ({
                          ...d,
                          origen: { k: o.id, de: d.origen?.de },
                        }))
                      }
                      onCard
                    />
                  ))}
                </View>
                {draft.origen ? (
                  <TextInput
                    value={draft.origen.de ?? ''}
                    onChangeText={(de) =>
                      setDraft((d) =>
                        d.origen ? { ...d, origen: { ...d.origen, de } } : d,
                      )
                    }
                    placeholder={DE_QUIEN[draft.origen.k]}
                    placeholderTextColor={t.textMuted}
                    style={[styles.input, styles.gapTop]}
                    maxLength={80}
                    accessibilityLabel="De quién es"
                  />
                ) : null}
              </>
            ) : null}
            <Text style={styles.label}>Nota de la lista</Text>
            <TextInput
              value={draft.note ?? ''}
              onChangeText={(n) => setDraft((d) => ({ ...d, note: n }))}
              placeholder="Opcional: «con pinza», «el rojo»…"
              placeholderTextColor={t.textMuted}
              style={styles.input}
              maxLength={200}
              accessibilityLabel="Nota de la lista"
            />
            <AppPrimaryButton
              label={
                creating
                  ? many && lineas.length > 1
                    ? `Añadir ${lineas.length} cosas`
                    : 'Añadir'
                  : 'Guardar cambios'
              }
              icon={creating ? 'add' : 'check'}
              disabled={!canSave}
              color={t.accent}
              textColor={t.onAccent}
              style={styles.button}
              onPress={() => {
                if (!canSave) return;
                const common = {
                  site: draft.site.trim(),
                  cat: draft.cat,
                  note: draft.note?.trim() || undefined,
                  origen: draft.origen
                    ? {
                        k: draft.origen.k,
                        ...(draft.origen.de?.trim()
                          ? { de: draft.origen.de.trim() }
                          : {}),
                      }
                    : undefined,
                };
                if (many) {
                  for (const l of lineas) onSave({ ...common, ...l });
                } else {
                  onSave({
                    name: draft.name.trim(),
                    units: draft.units,
                    ...common,
                  });
                }
                onClose();
              }}
            />
            {item ? (
              <Pressable
                onPress={() => {
                  h.remove();
                  onDelete();
                  onClose();
                }}
                style={({ pressed }) => [
                  styles.delete,
                  pressed && styles.pressed,
                ]}
                accessibilityRole="button"
              >
                <MaterialIcons
                  name="delete-outline"
                  size={20}
                  color={t.danger}
                />
                <Text style={styles.deleteText}>Quitar de la lista</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </SheetScrollView>
    </BottomSheet>
  );
}

/** − n + con botones de 56 pt. */
export function Stepper({
  value,
  min,
  max,
  onChange,
  label,
  large,
}: {
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
  label: string;
  large?: boolean;
}) {
  const t = useTheme();
  const styles = createStyles(t);
  const btn = (delta: number, icon: Glyph, a11y: string) => {
    const disabled = delta < 0 ? value <= min : value >= max;
    return (
      <Pressable
        onPress={() => {
          if (disabled) {
            h.limit();
            return;
          }
          h.select();
          onChange(value + delta);
        }}
        style={({ pressed }) => [
          styles.stepBtn,
          disabled && styles.stepDisabled,
          pressed && styles.pressed,
        ]}
        accessibilityRole="button"
        accessibilityLabel={a11y}
        accessibilityState={{ disabled }}
      >
        <MaterialIcons name={icon} size={22} color={t.text} />
      </Pressable>
    );
  };
  return (
    <View
      style={[styles.stepper, large && styles.stepperLarge]}
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ now: value, min, max }}
    >
      {btn(-1, 'remove', `Una menos (${label})`)}
      <Text style={styles.stepValue}>{value}</Text>
      {btn(1, 'add', `Una más (${label})`)}
    </View>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    content: { paddingBottom: spacing.md },
    meta: {
      ...typography.subhead,
      color: t.textSecondary,
      marginBottom: spacing.sm,
    },
    options: {
      backgroundColor: t.cardRaised,
      borderRadius: radii.lg,
      overflow: 'hidden',
    },
    option: {
      minHeight: TouchTarget.live,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      paddingHorizontal: spacing.md,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: t.separator,
    },
    optionCurrent: { backgroundColor: t.accentSoft },
    optionText: { ...typography.title, color: t.text, flex: 1 },
    partial: { gap: spacing.sm },
    of: { ...typography.subhead, color: t.textSecondary },
    go: {
      width: TouchTarget.min,
      height: TouchTarget.min,
      borderRadius: radii.pillFull,
      backgroundColor: t.accentSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    pressed: { opacity: 0.6 },
    label: {
      ...typography.sectionLabel,
      color: t.textSecondary,
      marginTop: spacing.lg,
      marginBottom: spacing.xs,
    },
    help: { ...typography.caption, color: t.textMuted, marginTop: spacing.xs },
    input: {
      ...typography.body,
      color: t.text,
      backgroundColor: t.cardRaised,
      borderRadius: radii.md,
      paddingHorizontal: spacing.md,
      minHeight: TouchTarget.live,
    },
    refRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      minHeight: TouchTarget.live,
      paddingHorizontal: spacing.md,
      marginBottom: spacing.sm,
      borderRadius: radii.lg,
      backgroundColor: t.cardRaised,
    },
    refBody: { flex: 1, gap: 2, paddingVertical: spacing.xs },
    refTitle: { ...typography.subhead, color: t.text, fontWeight: '600' },
    refSub: { ...typography.caption, color: t.textSecondary },
    gapTop: { marginTop: spacing.sm },
    manyInput: {
      minHeight: 120,
      paddingTop: spacing.sm,
      textAlignVertical: 'top',
    },
    editLink: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      minHeight: TouchTarget.live,
      marginTop: spacing.md,
    },
    editLinkText: { ...typography.button, color: t.accentText, flex: 1 },
    editBox: {
      marginTop: spacing.md,
      paddingTop: spacing.xs,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: t.separator,
    },
    chips: { gap: spacing.sm, paddingBottom: spacing.sm },
    cats: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
    button: { marginTop: spacing.lg, minHeight: TouchTarget.live },
    delete: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.sm,
      minHeight: TouchTarget.live,
      marginTop: spacing.sm,
    },
    deleteText: { ...typography.button, color: t.danger },
    stepper: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
    },
    stepperLarge: { alignSelf: 'flex-start' },
    stepBtn: {
      width: TouchTarget.min,
      height: TouchTarget.min,
      borderRadius: radii.pillFull,
      backgroundColor: t.backgroundSunken,
      alignItems: 'center',
      justifyContent: 'center',
    },
    stepDisabled: { opacity: 0.35 },
    stepValue: {
      ...typography.h3,
      color: t.text,
      minWidth: 36,
      textAlign: 'center',
      fontVariant: ['tabular-nums'],
    },
  });
