/**
 * Panel «Lista» del Atril (`utils/songWorkspace.ts`): la playlist, el
 * repertorio o el bloque, con la canción de ahora resaltada en ámbar y la
 * siguiente marcada. Tocar una = ir a ella (y, si diriges, mandarla a todos).
 * Quien sigue un directo la ve, pero la lleva quien dirige.
 *
 * Acoplado (iPad en horizontal) es una columna al lado de la letra; flotando
 * (iPad en vertical, móvil) es un cajón encima que se cierra al elegir.
 *
 * Lo que pasa en marcha (`utils/atrilList.ts`): **Ordenar** (↑ ↓ ✕, sin
 * arrastrar: se hace con un dedo y la guitarra colgada) y **Otra canción**
 * (tocarla suelta o meterla). Una **suelta** sale arriba, fuera de la lista,
 * y la siguiente de la lista sigue marcada.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { PressableFeedback } from 'heroui-native';
import { MaterialIcons } from '@/components/ui/icons';
import { useTheme } from '@/hooks/useTheme';
import { TouchTarget } from '@/constants/theme';
import { radii, shadows } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { h } from '@/utils/haptics';

export interface SetlistRow {
  key: string;
  title: string;
  /** «Re · cejilla 3», «+2»… */
  sub?: string;
  /** «empieza 🎺 · solo 🎸» (`utils/songLeads.ts`). */
  leads?: string;
  leadsLabel?: string;
}

/** Alto fijo de una fila (para saltar a la de ahora sin medir). */
const ROW_H = TouchTarget.live;
/** Ancho mínimo mientras se ordena (↑ ↓ ✕ al lado de cada título). */
const EDIT_WIDTH = 340;

export default function SetlistPanel({
  title,
  caption,
  rows,
  currentIndex,
  anchorIndex = -1,
  looseTitle,
  onSelect,
  onMove,
  onRemove,
  onAdd,
  onLeads,
  onSaveCopy,
  saveCopyText = 'Guardar como repertorio nuevo',
  onClose,
  width,
  topInset = 0,
  bottomInset = 0,
  floating = false,
}: {
  title: string;
  /** Una línea debajo del título («Lo lleva quien dirige»). */
  caption?: string;
  rows: SetlistRow[];
  currentIndex: number;
  /** Suena una suelta: dónde se dejó la lista (−1 si no se sabe). */
  anchorIndex?: number;
  /** Título de la suelta que suena (fuera de la lista). */
  looseTitle?: string;
  /** Sin él, la lista es solo para mirar. */
  onSelect?: (index: number) => void;
  /** Ordenar en marcha (quien lleva la lista). */
  onMove?: (from: number, to: number) => void;
  onRemove?: (index: number) => void;
  /** «Otra canción» (buscar y tocar o añadir). */
  onAdd?: () => void;
  /** Marcar quién empieza / quién tiene solo (ordenando: tocar el título). */
  onLeads?: (index: number) => void;
  /** Guardar la lista como está en un repertorio nuevo (ordenando). */
  onSaveCopy?: () => void;
  /** «Guardar como repertorio nuevo» / «… nueva playlist». */
  saveCopyText?: string;
  onClose: () => void;
  width: number;
  topInset?: number;
  bottomInset?: number;
  floating?: boolean;
}) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const listRef = useRef<FlatList<SetlistRow>>(null);
  const [editing, setEditing] = useState(false);
  const canEdit = !!onMove && rows.length > 1;
  // Con una suelta, la referencia es donde se dejó la lista.
  const ref = currentIndex >= 0 ? currentIndex : anchorIndex;

  // La de ahora, siempre a la vista (con una por encima de contexto).
  useEffect(() => {
    if (ref < 0 || ref >= rows.length) return;
    listRef.current?.scrollToIndex({
      index: Math.max(0, ref - 1),
      animated: true,
    });
  }, [ref, rows.length]);

  return (
    <View
      style={[
        styles.panel,
        // Ordenando, un poco más ancho: que se lean los títulos.
        {
          width: editing ? Math.max(width, EDIT_WIDTH) : width,
          paddingTop: topInset + spacing.sm,
        },
        floating && styles.floating,
      ]}
      accessibilityLabel={title}
    >
      <View style={styles.header}>
        <View style={styles.flex}>
          <Text style={styles.kicker} numberOfLines={1}>
            {looseTitle
              ? 'Fuera de la lista'
              : rows.length > 0 && currentIndex >= 0
                ? `${currentIndex + 1} de ${rows.length}`
                : `${rows.length} canciones`}
          </Text>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          {caption ? (
            <Text style={styles.caption} numberOfLines={1}>
              {caption}
            </Text>
          ) : null}
        </View>
        {canEdit ? (
          <PressableFeedback
            onPress={() => {
              h.tap();
              setEditing((e) => !e);
            }}
            style={[styles.close, editing && styles.editOn]}
            accessibilityRole="button"
            accessibilityState={{ selected: editing }}
            accessibilityLabel={editing ? 'Listo' : 'Ordenar la lista'}
            hitSlop={8}
          >
            <PressableFeedback.Highlight />
            <MaterialIcons
              name={editing ? 'check' : 'swap-vert'}
              size={22}
              color={editing ? t.onAccent : t.textSecondary}
            />
          </PressableFeedback>
        ) : null}
        <PressableFeedback
          onPress={() => {
            h.tap();
            onClose();
          }}
          style={styles.close}
          accessibilityRole="button"
          accessibilityLabel="Cerrar la lista"
          hitSlop={8}
        >
          <PressableFeedback.Highlight />
          <MaterialIcons name="close" size={22} color={t.textSecondary} />
        </PressableFeedback>
      </View>
      {looseTitle ? (
        <View
          style={[styles.row, styles.rowNow, styles.loose]}
          accessibilityLabel={`Ahora, fuera de la lista: ${looseTitle}`}
        >
          <MaterialIcons name="music-note" size={18} color={t.onAccent} />
          <View style={styles.flex}>
            <Text
              style={[styles.rowTitle, styles.rowTitleStrong, styles.onAccent]}
              numberOfLines={1}
            >
              {looseTitle}
            </Text>
            <Text style={[styles.rowSub, styles.onAccentSoft]}>
              ahora · suelta
            </Text>
          </View>
        </View>
      ) : null}
      <FlatList
        ref={listRef}
        data={rows}
        keyExtractor={(r, i) => `${r.key}-${i}`}
        getItemLayout={(_, index) => ({
          length: ROW_H + 2,
          offset: (ROW_H + 2) * index,
          index,
        })}
        onScrollToIndexFailed={() => {}}
        contentContainerStyle={{ paddingBottom: bottomInset + spacing.md }}
        renderItem={({ item, index }) => {
          const now = index === currentIndex;
          const next = ref >= 0 && index === ref + 1;
          const done = ref >= 0 && (index < ref || (index === ref && !now));
          if (editing && onMove) {
            return (
              <View style={[styles.row, styles.rowEdit]}>
                <Text style={[styles.num, now && styles.numNext]}>
                  {index + 1}
                </Text>
                {onLeads ? (
                  <PressableFeedback
                    onPress={() => {
                      h.tap();
                      onLeads(index);
                    }}
                    style={[styles.flex, styles.editTitle]}
                    accessibilityRole="button"
                    accessibilityLabel={`Empieza y solos de ${item.title}${
                      item.leadsLabel ? `: ${item.leadsLabel}` : ''
                    }`}
                  >
                    <PressableFeedback.Highlight />
                    <Text
                      style={[styles.rowTitle, now && styles.rowTitleStrong]}
                      numberOfLines={1}
                    >
                      {item.title}
                    </Text>
                    <Text
                      style={[styles.rowSub, !item.leads && styles.leadsAdd]}
                      numberOfLines={1}
                    >
                      {item.leads || '+ empieza / solo'}
                    </Text>
                  </PressableFeedback>
                ) : (
                  <Text
                    style={[
                      styles.rowTitle,
                      styles.flex,
                      now && styles.rowTitleStrong,
                    ]}
                    numberOfLines={1}
                  >
                    {item.title}
                  </Text>
                )}
                <EditButton
                  icon="arrow-upward"
                  label={`Subir ${item.title}`}
                  disabled={index === 0}
                  onPress={() => onMove(index, index - 1)}
                  color={t.text}
                  styles={styles}
                />
                <EditButton
                  icon="arrow-downward"
                  label={`Bajar ${item.title}`}
                  disabled={index === rows.length - 1}
                  onPress={() => onMove(index, index + 1)}
                  color={t.text}
                  styles={styles}
                />
                {onRemove ? (
                  <EditButton
                    icon="close"
                    label={`Quitar ${item.title} de la lista`}
                    disabled={now}
                    onPress={() => onRemove(index)}
                    color={t.danger}
                    styles={styles}
                  />
                ) : null}
              </View>
            );
          }
          return (
            <PressableFeedback
              onPress={
                onSelect && !now
                  ? () => {
                      h.navigate();
                      onSelect(index);
                    }
                  : undefined
              }
              isDisabled={!onSelect || now}
              style={[styles.row, now && styles.rowNow]}
              accessibilityRole={onSelect ? 'button' : 'text'}
              accessibilityState={{ selected: now }}
              accessibilityLabel={`${index + 1}. ${item.title}${
                item.leadsLabel ? `, ${item.leadsLabel}` : ''
              }${now ? ', ahora' : next ? ', la siguiente' : ''}`}
            >
              {onSelect && !now ? <PressableFeedback.Highlight /> : null}
              <Text
                style={[
                  styles.num,
                  done && styles.muted,
                  next && styles.numNext,
                  now && styles.onAccent,
                ]}
              >
                {index + 1}
              </Text>
              <View style={styles.flex}>
                <Text
                  style={[
                    styles.rowTitle,
                    (now || next) && styles.rowTitleStrong,
                    done && styles.muted,
                    now && styles.onAccent,
                  ]}
                  numberOfLines={1}
                >
                  {item.title}
                </Text>
                {item.sub || item.leads || now || next ? (
                  <Text
                    style={[styles.rowSub, now && styles.onAccentSoft]}
                    numberOfLines={1}
                  >
                    {[
                      item.leads,
                      item.sub,
                      now ? 'ahora' : next ? 'siguiente' : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                ) : null}
              </View>
            </PressableFeedback>
          );
        }}
        ListFooterComponent={
          onAdd || (editing && onSaveCopy) ? (
            <View>
              {onAdd ? (
                <FooterButton
                  icon="add"
                  text="Otra canción"
                  label="Otra canción: tocarla ya o añadirla"
                  onPress={onAdd}
                  styles={styles}
                  color={t.accentText}
                />
              ) : null}
              {editing && onSaveCopy ? (
                <FooterButton
                  icon="library-add"
                  text={saveCopyText}
                  label={`${saveCopyText}: la lista como está (el original no cambia)`}
                  onPress={onSaveCopy}
                  styles={styles}
                  color={t.accentText}
                />
              ) : null}
            </View>
          ) : undefined
        }
      />
    </View>
  );
}

function FooterButton({
  icon,
  text,
  label,
  onPress,
  color,
  styles,
}: {
  icon: React.ComponentProps<typeof MaterialIcons>['name'];
  text: string;
  label: string;
  onPress: () => void;
  color: string;
  styles: ReturnType<typeof createStyles>;
}) {
  return (
    <PressableFeedback
      onPress={() => {
        h.tap();
        onPress();
      }}
      style={styles.add}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <PressableFeedback.Highlight />
      <MaterialIcons name={icon} size={22} color={color} />
      <Text style={[styles.addText, styles.flex]} numberOfLines={1}>
        {text}
      </Text>
    </PressableFeedback>
  );
}

function EditButton({
  icon,
  label,
  disabled,
  onPress,
  color,
  styles,
}: {
  icon: React.ComponentProps<typeof MaterialIcons>['name'];
  label: string;
  disabled?: boolean;
  onPress: () => void;
  color: string;
  styles: ReturnType<typeof createStyles>;
}) {
  return (
    <PressableFeedback
      onPress={() => {
        h.tap();
        onPress();
      }}
      isDisabled={disabled}
      style={[styles.editButton, disabled && styles.disabled]}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <PressableFeedback.Highlight />
      <MaterialIcons name={icon} size={20} color={color} />
    </PressableFeedback>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    panel: {
      height: '100%',
      backgroundColor: t.card,
      borderRightWidth: StyleSheet.hairlineWidth,
      borderRightColor: t.separator,
      paddingHorizontal: spacing.sm,
    },
    floating: {
      borderTopRightRadius: radii.xl,
      borderBottomRightRadius: radii.xl,
      borderRightWidth: 0,
      ...shadows.overlay,
    },
    flex: { flex: 1, minWidth: 0 },
    header: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: spacing.xs,
      paddingHorizontal: spacing.xs,
      paddingBottom: spacing.sm,
    },
    kicker: { ...typography.sectionLabel, color: t.accentText },
    title: { ...typography.h3, color: t.text },
    caption: { ...typography.caption, color: t.textSecondary },
    close: {
      width: TouchTarget.min,
      height: TouchTarget.min,
      borderRadius: radii.pillFull,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      height: ROW_H,
      marginBottom: 2,
      paddingHorizontal: spacing.sm,
      borderRadius: radii.md,
      overflow: 'hidden',
    },
    rowNow: { backgroundColor: t.accent },
    num: {
      ...typography.caption,
      fontWeight: '700',
      color: t.textMuted,
      minWidth: 22,
      fontVariant: ['tabular-nums'],
    },
    numNext: { color: t.accentText },
    rowTitle: { ...typography.body, color: t.text },
    rowTitleStrong: { fontWeight: '700' },
    rowSub: { ...typography.footnote, color: t.textSecondary },
    muted: { color: t.textMuted },
    onAccent: { color: t.onAccent },
    loose: { marginBottom: spacing.sm },
    rowEdit: { gap: spacing.xs, paddingRight: 0, paddingLeft: spacing.xs },
    editTitle: {
      alignSelf: 'stretch',
      justifyContent: 'center',
      paddingHorizontal: spacing.xs,
      borderRadius: radii.md,
      overflow: 'hidden',
    },
    leadsAdd: { color: t.textMuted },
    editOn: { backgroundColor: t.accent },
    editButton: {
      width: TouchTarget.min - spacing.xs,
      height: ROW_H,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: radii.md,
      overflow: 'hidden',
    },
    disabled: { opacity: 0.3 },
    add: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      height: ROW_H,
      marginTop: spacing.sm,
      paddingHorizontal: spacing.md,
      borderRadius: radii.pillFull,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: t.separator,
      overflow: 'hidden',
    },
    addText: { ...typography.button, color: t.text },
    onAccentSoft: { color: t.onAccent, opacity: 0.75 },
  });
