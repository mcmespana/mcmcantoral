/**
 * Editar una ficha (`13-inventario-tecnico.md` §5.4): qué es (categoría y
 * tipo con sus campos en chips), cómo se llama (con el nombre automático a
 * un toque), marca, modelo, imagen de referencia (un enlace), enlaces
 * (Thomann, manual…) y una nota. Vale para todas sus piezas.
 */
import React, { useState } from 'react';
import {
  Image,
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
import SpecsEditor from '@/components/inventario/SpecsEditor';
import { ChipStrip, Choice } from '@/components/inventario/parts';
import { useTheme } from '@/hooks/useTheme';
import {
  useInventarioActions,
  useInventarioIndex,
} from '@/hooks/useInventario';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import {
  CATEGORIES,
  autoName,
  categoryOf,
  newId,
  type CatId,
  type Ficha,
  type Link,
  type Specs,
} from '@/services/inventario';
import { confirmAsync } from '@/utils/confirmDialog';
import { h } from '@/utils/haptics';

type Glyph = keyof typeof MaterialIcons.glyphMap;

interface Draft {
  name: string;
  cat: CatId;
  tipo?: string;
  specs: Specs;
  marca: string;
  modelo: string;
  img: string;
  links: Link[];
  note: string;
}

const draftOf = (f?: Ficha): Draft => ({
  name: f?.name ?? '',
  cat: f?.cat ?? 'otros',
  ...(f?.tipo ? { tipo: f.tipo } : {}),
  specs: f?.specs ?? {},
  marca: f?.marca ?? '',
  modelo: f?.modelo ?? '',
  img: f?.img ?? '',
  links: f?.links ?? [],
  note: f?.note ?? '',
});

/** «thomann.de/…» → «https://thomann.de/…» */
export function withScheme(url: string): string {
  const u = url.trim();
  if (!u) return '';
  return /^[a-z][a-z0-9+.-]*:\/\//i.test(u) ? u : `https://${u}`;
}

export default function FichaSheet({
  visible,
  onClose,
  onCloseComplete,
  fichaId,
  onDeleted,
}: {
  visible: boolean;
  onClose: () => void;
  onCloseComplete?: () => void;
  fichaId?: string;
  /** Tras borrarla (la pantalla de la ficha vuelve atrás). */
  onDeleted?: () => void;
}) {
  const t = useTheme();
  const styles = createStyles(t);
  const { height } = useWindowDimensions();
  const ix = useInventarioIndex();
  const actions = useInventarioActions();
  const ficha = fichaId ? ix.ficha.get(fichaId) : undefined;

  const [draft, setDraft] = useState<Draft>(() => draftOf(ficha));
  const [linkTitle, setLinkTitle] = useState('');
  const [linkUrl, setLinkUrl] = useState('');

  const [opened, setOpened] = useState<{ v: boolean; id?: string }>({
    v: visible,
    id: fichaId,
  });
  if (visible !== opened.v || (visible && fichaId !== opened.id)) {
    setOpened({ v: visible, id: fichaId });
    if (visible) {
      setDraft(draftOf(ficha));
      setLinkTitle('');
      setLinkUrl('');
    }
  }

  const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));

  const auto = autoName({
    cat: draft.cat,
    tipo: draft.tipo,
    specs: draft.specs,
    marca: draft.marca,
    modelo: draft.modelo,
  });
  const cat = categoryOf(draft.cat);
  const imgUrl = withScheme(draft.img);

  const addLink = () => {
    const url = withScheme(linkUrl);
    if (!url) return;
    set({
      links: [
        ...draft.links,
        { id: newId(Date.now()), title: linkTitle.trim() || url, url },
      ],
    });
    setLinkTitle('');
    setLinkUrl('');
    h.add();
  };

  const save = () => {
    if (!ficha) return;
    const {
      tipo: _t,
      specs: _s,
      marca: _m,
      modelo: _o,
      img: _i,
      note: _n,
      ...rest
    } = ficha;
    const next: Ficha = {
      ...rest,
      name: draft.name.trim() || auto,
      cat: draft.cat,
      ...(draft.tipo ? { tipo: draft.tipo } : {}),
      ...(Object.keys(draft.specs).length ? { specs: draft.specs } : {}),
      ...(draft.marca.trim() ? { marca: draft.marca.trim() } : {}),
      ...(draft.modelo.trim() ? { modelo: draft.modelo.trim() } : {}),
      ...(imgUrl ? { img: imgUrl } : {}),
      links: draft.links,
      ...(draft.note.trim() ? { note: draft.note.trim() } : {}),
    };
    actions.editFicha(next);
    h.success();
    onClose();
  };

  const remove = async () => {
    if (!ficha) return;
    const n = ix.deFicha.get(ficha.id)?.length ?? 0;
    const ok = await confirmAsync({
      title: `¿Borrar «${ficha.name}»?`,
      message:
        n > 0
          ? `Se borra con sus ${n} pieza${n === 1 ? '' : 's'}. Lo que lleven dentro se queda donde está.`
          : 'Se borra la ficha.',
      confirmLabel: 'Borrar',
      destructive: true,
    });
    if (!ok) return;
    actions.borrarFicha(ficha.id);
    h.remove();
    onClose();
    onDeleted?.();
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      onCloseComplete={onCloseComplete}
      title="Editar la ficha"
    >
      <SheetScrollView
        style={{ maxHeight: height * 0.85 }}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.content}
      >
        {!ficha ? (
          <Text style={styles.meta}>
            Esta ficha ya no está en el inventario.
          </Text>
        ) : (
          <>
            <Text style={styles.label}>Nombre</Text>
            <TextInput
              value={draft.name}
              onChangeText={(name) => set({ name })}
              placeholder={auto}
              placeholderTextColor={t.textMuted}
              style={styles.input}
              maxLength={120}
              accessibilityLabel="Nombre"
            />
            {draft.name.trim() !== auto ? (
              <View style={styles.autoRow}>
                <Choice
                  label={`Usar el automático: ${auto}`}
                  icon="auto-fix-high"
                  onPress={() => set({ name: auto })}
                  onCard
                />
              </View>
            ) : null}

            <Text style={styles.label}>Categoría</Text>
            <ChipStrip>
              {CATEGORIES.map((c) => (
                <Choice
                  key={c.id}
                  label={c.label}
                  icon={c.icon as Glyph}
                  selected={draft.cat === c.id}
                  onPress={() =>
                    draft.cat !== c.id &&
                    set({ cat: c.id, tipo: undefined, specs: {} })
                  }
                  onCard
                />
              ))}
            </ChipStrip>

            <Text style={styles.label}>Tipo</Text>
            <ChipStrip>
              {cat.tipos.map((tp) => (
                <Choice
                  key={tp.id}
                  label={tp.label}
                  selected={draft.tipo === tp.id}
                  onPress={() =>
                    set(
                      draft.tipo === tp.id
                        ? { tipo: undefined }
                        : {
                            tipo: tp.id,
                            specs: { ...tp.defaults, ...draft.specs },
                          },
                    )
                  }
                  onCard
                />
              ))}
            </ChipStrip>

            <View style={styles.specs}>
              <SpecsEditor
                cat={draft.cat}
                tipo={draft.tipo}
                specs={draft.specs}
                onChange={(specs) => set({ specs })}
                onCard
              />
            </View>

            <Text style={styles.label}>Marca</Text>
            <TextInput
              value={draft.marca}
              onChangeText={(marca) => set({ marca })}
              placeholder="Shure, Yamaha, Behringer…"
              placeholderTextColor={t.textMuted}
              style={styles.input}
              maxLength={60}
              accessibilityLabel="Marca"
            />
            <Text style={styles.label}>Modelo</Text>
            <TextInput
              value={draft.modelo}
              onChangeText={(modelo) => set({ modelo })}
              placeholder="SM58, Stagepas 600BT…"
              placeholderTextColor={t.textMuted}
              style={styles.input}
              maxLength={80}
              accessibilityLabel="Modelo"
            />

            <Text style={styles.label}>Imagen (enlace)</Text>
            <TextInput
              value={draft.img}
              onChangeText={(img) => set({ img })}
              placeholder="https://…"
              placeholderTextColor={t.textMuted}
              style={styles.input}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              maxLength={2000}
              accessibilityLabel="Enlace de la imagen"
            />
            {imgUrl ? (
              <Image
                source={{ uri: imgUrl }}
                style={[
                  styles.preview,
                  { backgroundColor: t.backgroundSunken },
                ]}
                resizeMode="contain"
                accessibilityLabel="Vista previa de la imagen"
              />
            ) : null}

            <Text style={styles.label}>Enlaces</Text>
            {draft.links.map((l) => (
              <View key={l.id} style={styles.linkRow}>
                <MaterialIcons name="link" size={20} color={t.textSecondary} />
                <View style={styles.flex}>
                  <Text style={styles.linkTitle} numberOfLines={1}>
                    {l.title}
                  </Text>
                  <Text style={styles.meta} numberOfLines={1}>
                    {l.url}
                  </Text>
                </View>
                <Pressable
                  onPress={() =>
                    set({ links: draft.links.filter((x) => x.id !== l.id) })
                  }
                  accessibilityRole="button"
                  accessibilityLabel={`Quitar el enlace ${l.title}`}
                  style={styles.iconBtn}
                >
                  <MaterialIcons name="close" size={20} color={t.textMuted} />
                </Pressable>
              </View>
            ))}
            <TextInput
              value={linkTitle}
              onChangeText={setLinkTitle}
              placeholder="Título (Thomann, manual…)"
              placeholderTextColor={t.textMuted}
              style={styles.input}
              maxLength={120}
              accessibilityLabel="Título del enlace nuevo"
            />
            <View style={styles.addLink}>
              <TextInput
                value={linkUrl}
                onChangeText={setLinkUrl}
                placeholder="Enlace"
                placeholderTextColor={t.textMuted}
                style={[styles.input, styles.flex]}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
                returnKeyType="done"
                onSubmitEditing={addLink}
                maxLength={2000}
                accessibilityLabel="Enlace nuevo"
              />
              <Pressable
                onPress={addLink}
                disabled={!linkUrl.trim()}
                accessibilityRole="button"
                accessibilityLabel="Añadir el enlace"
                style={[
                  styles.addBtn,
                  { backgroundColor: t.cardRaised },
                  !linkUrl.trim() && styles.dim,
                ]}
              >
                <MaterialIcons name="add" size={24} color={t.text} />
              </Pressable>
            </View>

            <Text style={styles.label}>Nota</Text>
            <TextInput
              value={draft.note}
              onChangeText={(note) => set({ note })}
              placeholder="Cómo se monta, qué le falta…"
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
            <Pressable
              onPress={() => void remove()}
              accessibilityRole="button"
              style={({ pressed }) => [
                styles.delete,
                pressed && { backgroundColor: t.accentSoft },
              ]}
            >
              <MaterialIcons name="delete-outline" size={20} color={t.danger} />
              <Text style={[typography.button, { color: t.danger }]}>
                Borrar con todas sus piezas
              </Text>
            </Pressable>
          </>
        )}
      </SheetScrollView>
    </BottomSheet>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    content: { paddingBottom: spacing.lg },
    flex: { flex: 1 },
    dim: { opacity: 0.45 },
    meta: { ...typography.caption, color: t.textMuted },
    label: {
      ...typography.sectionLabel,
      color: t.textSecondary,
      marginTop: spacing.md,
      marginBottom: spacing.xs,
    },
    input: {
      ...typography.body,
      color: t.text,
      backgroundColor: t.cardRaised,
      borderRadius: radii.md,
      paddingHorizontal: spacing.md,
      minHeight: TouchTarget.min,
    },
    multi: {
      minHeight: TouchTarget.live * 1.5,
      paddingTop: spacing.sm,
      textAlignVertical: 'top',
    },
    autoRow: { flexDirection: 'row', marginTop: spacing.sm },
    specs: { marginTop: spacing.sm },
    preview: {
      height: 120,
      borderRadius: radii.md,
      marginTop: spacing.sm,
    },
    linkRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      minHeight: TouchTarget.min,
    },
    linkTitle: { ...typography.subhead, color: t.text, fontWeight: '600' },
    iconBtn: {
      width: TouchTarget.min,
      height: TouchTarget.min,
      alignItems: 'center',
      justifyContent: 'center',
    },
    addLink: {
      flexDirection: 'row',
      gap: spacing.sm,
      marginTop: spacing.sm,
    },
    addBtn: {
      width: TouchTarget.min,
      height: TouchTarget.min,
      borderRadius: radii.md,
      alignItems: 'center',
      justifyContent: 'center',
    },
    save: { marginTop: spacing.lg, minHeight: TouchTarget.live },
    delete: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.xs,
      minHeight: TouchTarget.min,
      marginTop: spacing.sm,
      borderRadius: radii.md,
    },
  });
