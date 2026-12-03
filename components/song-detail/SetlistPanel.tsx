/**
 * Panel «Lista» del Atril (`utils/songWorkspace.ts`): la playlist, el
 * repertorio o el bloque, con la canción de ahora resaltada en ámbar y la
 * siguiente marcada. Tocar una = ir a ella (y, si diriges, mandarla a todos).
 * Quien sigue un directo la ve, pero la lleva quien dirige.
 *
 * Acoplado (iPad en horizontal) es una columna al lado de la letra; flotando
 * (iPad en vertical, móvil) es un cajón encima que se cierra al elegir.
 */
import React, { useEffect, useMemo, useRef } from 'react';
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
}

/** Alto fijo de una fila (para saltar a la de ahora sin medir). */
const ROW_H = TouchTarget.live;

export default function SetlistPanel({
  title,
  caption,
  rows,
  currentIndex,
  onSelect,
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
  /** Sin él, la lista es solo para mirar. */
  onSelect?: (index: number) => void;
  onClose: () => void;
  width: number;
  topInset?: number;
  bottomInset?: number;
  floating?: boolean;
}) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const listRef = useRef<FlatList<SetlistRow>>(null);

  // La de ahora, siempre a la vista (con una por encima de contexto).
  useEffect(() => {
    if (currentIndex < 0 || currentIndex >= rows.length) return;
    listRef.current?.scrollToIndex({
      index: Math.max(0, currentIndex - 1),
      animated: true,
    });
  }, [currentIndex, rows.length]);

  return (
    <View
      style={[
        styles.panel,
        { width, paddingTop: topInset + spacing.sm },
        floating && styles.floating,
      ]}
      accessibilityLabel={title}
    >
      <View style={styles.header}>
        <View style={styles.flex}>
          <Text style={styles.kicker} numberOfLines={1}>
            {rows.length > 0 && currentIndex >= 0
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
          const next = index === currentIndex + 1;
          const done = currentIndex >= 0 && index < currentIndex;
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
                {item.sub || now || next ? (
                  <Text
                    style={[styles.rowSub, now && styles.onAccentSoft]}
                    numberOfLines={1}
                  >
                    {[item.sub, now ? 'ahora' : next ? 'siguiente' : null]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                ) : null}
              </View>
            </PressableFeedback>
          );
        }}
      />
    </View>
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
    onAccentSoft: { color: t.onAccent, opacity: 0.75 },
  });
