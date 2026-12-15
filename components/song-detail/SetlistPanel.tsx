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
 *
 * Debajo del título, una línea: quién empieza (🎺) al principio, el tono
 * como lo ve este aparato («SOL · C/3 · +5») y los solos al final
 * (`components/song-detail/VoicingLine.tsx`).
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, StyleSheet, Text, View, type TextStyle } from 'react-native';
import { PressableFeedback } from 'heroui-native';
import { MaterialIcons } from '@/components/ui/icons';
import { useTheme } from '@/hooks/useTheme';
import { TouchTarget } from '@/constants/theme';
import { radii, shadows } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { h } from '@/utils/haptics';
import VoicingLine from '@/components/song-detail/VoicingLine';
import { countdownLabel } from '@/components/live/LiveLayer';
import { useNow } from '@/hooks/useNow';
import type { Countdown } from '@/services/live/protocol';
import type { VoicingToken } from '@/utils/songVoicing';

export interface SetlistRow {
  key: string;
  title: string;
  /** «Re · cejilla 3», «+2»… (sin `tokens`). */
  sub?: string;
  /** «SOL · C/3 · +5» (`utils/songVoicing.ts`). */
  tokens?: VoicingToken[];
  tokensLabel?: string;
  /** Quien empieza: al principio de la segunda línea («🎺»). */
  intro?: string;
  /** Los solos y quien cierra: al final. */
  solo?: string;
  leadsLabel?: string;
}

/** Alto fijo de una fila (para saltar a la de ahora sin medir). */
const ROW_H = TouchTarget.live;
/** Ancho mínimo mientras se ordena (↑ ↓ ✕ al lado de cada título). */
const EDIT_WIDTH = 340;

export default function SetlistPanel({
  title,
  caption,
  kickerExtra,
  countdown,
  rows,
  currentIndex,
  anchorIndex = -1,
  looseTitle,
  onSelect,
  onMove,
  onRemove,
  onAdd,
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
  /** Tras «3 de 24» en la cabecera: la hora del bloque («10:00–11:00»). */
  kickerExtra?: string;
  /** La cuenta atrás del directo, al principio de la línea de debajo
   *  («Cambio de bloque en 12:40 · 59 de 60 min»). */
  countdown?: Countdown | null;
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
  /** Guardar la lista como está en un repertorio nuevo (ordenando). */
  onSaveCopy?: () => void;
  /** «Guardar como repertorio nuevo» / «… nueva playlist». */
  saveCopyText?: string;
  /** Sin ella no hay ✕ (dentro del modo mando, que se cierra entero). */
  onClose?: () => void;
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
                : rows.length === 1
                  ? '1 canción'
                  : `${rows.length} canciones`}
            {kickerExtra ? ` · ${kickerExtra}` : ''}
          </Text>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          <CaptionLine
            caption={caption}
            countdown={countdown ?? null}
            style={styles.caption}
          />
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
        {onClose ? (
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
        ) : null}
      </View>
      {looseTitle ? (
        <View
          style={[styles.row, styles.rowNow, styles.loose]}
          accessibilityLabel={`Ahora, fuera de la lista: ${looseTitle}`}
        >
          <MaterialIcons
            name="music-note"
            size={18}
            color={t.onAccent}
            style={styles.lead}
          />
          <View style={styles.flex}>
            <Text
              style={[styles.rowTitle, styles.rowTitleStrong, styles.onAccent]}
              numberOfLines={1}
            >
              {looseTitle}
            </Text>
            <Text style={[styles.rowSub, styles.onAccentSoft]}>ahora</Text>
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
                item.tokensLabel ? `, ${item.tokensLabel}` : ''
              }${item.leadsLabel ? `, ${item.leadsLabel}` : ''}${
                now ? ', ahora' : next ? ', la siguiente' : ''
              }`}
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
                {/* Como en la hoja de papel: quien empieza, al principio;
                    los solos, al final. */}
                <VoicingLine
                  intro={item.intro}
                  tokens={item.tokens}
                  sub={item.sub}
                  status={now ? 'ahora' : next ? 'siguiente' : null}
                  solo={item.solo}
                  onAccent={now}
                />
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

/** La línea de debajo del título. Con cuenta atrás late cada segundo, y
 *  solo ella: el panel (y la hoja) no se repintan. */
function CaptionLine({
  caption,
  countdown,
  style,
}: {
  caption?: string;
  countdown: Countdown | null;
  style: TextStyle;
}) {
  const now = useNow(!!countdown);
  const left = countdown ? countdown.endsAt - now : 0;
  const clock =
    countdown && left > 0
      ? `${countdown.label} en ${countdownLabel(left)}`
      : null;
  if (!clock && !caption) return null;
  return (
    <Text style={style} numberOfLines={1}>
      {clock ? <Text style={TABULAR}>{clock}</Text> : null}
      {clock && caption ? ' · ' : ''}
      {caption}
    </Text>
  );
}

const TABULAR: TextStyle = { fontVariant: ['tabular-nums'] };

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
    // «3 de 24»: cambia en cada canción, con cifras del mismo ancho.
    kicker: {
      ...typography.sectionLabel,
      color: t.accentText,
      fontVariant: ['tabular-nums'],
    },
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
    // Sin `gap`: en web el resaltado de la pulsación cuenta como un hijo más
    // y la fila de ahora (que no lo lleva) salía 8 pt más a la izquierda que
    // las demás. El hueco lo pone el número (`lead`).
    row: {
      flexDirection: 'row',
      alignItems: 'center',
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
      marginRight: spacing.sm,
      fontVariant: ['tabular-nums'],
    },
    lead: { marginRight: spacing.sm },
    numNext: { color: t.accentText },
    rowTitle: { ...typography.body, color: t.text },
    rowTitleStrong: { fontWeight: '700' },
    rowSub: { ...typography.footnote, color: t.textSecondary },
    muted: { color: t.textMuted },
    onAccent: { color: t.onAccent },
    loose: { marginBottom: spacing.sm },
    rowEdit: { gap: spacing.xs, paddingRight: 0, paddingLeft: spacing.xs },
    editOn: { backgroundColor: t.accent },
    editButton: {
      width: TouchTarget.min,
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
