/**
 * Material · la pantalla de coger (`10` §3, «la importante»): agrupado por
 * sitio, con su barra; fila grande con el check enorme a la derecha (un
 * toque = cogido); lo que falta arriba y lo cogido al final y en tenue; lo
 * que no aparece, siempre destacado; lo cogido a medias («3 de 4»), arriba y
 * en su propio bloque, sin atenuar: aún falta algo. A la vuelta, la misma lista con lo que
 * se llevó.
 *
 * - Tocar la fila: las otras opciones (`ItemSheet`).
 * - Mantenerla: elegir varias y marcarlas a la vez (la barra de abajo cambia).
 * - «＋ Añadir algo que también he cogido» al final de cada sitio.
 */
import React, { useMemo, useState } from 'react';
import { Pressable, SectionList, StyleSheet, Text, View } from 'react-native';
import SegmentedControl from '@/components/ui/SegmentedControl';
import FilterChip from '@/components/ui/FilterChip';
import EmptyState from '@/components/ui/EmptyState';
import { MaterialIcons } from '@/components/ui/icons';
import ContextMenuSheet, {
  type ContextMenuAction,
} from '@/components/ContextMenuSheet';
import {
  AddLine,
  ByBadge,
  CategoryIcon,
  CheckButton,
  MaterialCounts,
  ProgressBar,
} from '@/components/montaje/parts';
import { useTheme } from '@/hooks/useTheme';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import {
  categoryFromText,
  origenLabel,
  pctLabel,
  siteGroups,
  doneOf,
  statsOf,
  tripOf,
  unitsLabel,
  type MaterialRow,
  type Montaje,
  type SiteGroup,
  type WorkPhase,
} from '@/services/montaje';
import type { useMontaje } from '@/hooks/useMontajes';
import { h } from '@/utils/haptics';
import SheetScrollView from '@/components/sheet/sheetScroll';

type Actions = ReturnType<typeof useMontaje>['actions'];

export default function MaterialView({
  montaje,
  actions,
  phase,
  onPhase,
  selected,
  onSelect,
  onOpenItem,
  onAddItem,
  onNewSite,
  onRenameSite,
  onImport,
  onAddFromInventario,
  fija,
  bottomSpace,
  header,
}: {
  montaje: Montaje;
  actions: Actions;
  phase: WorkPhase;
  onPhase: (p: WorkPhase) => void;
  selected: Set<string>;
  onSelect: (ids: string[], on: boolean) => void;
  onOpenItem: (row: MaterialRow) => void;
  onAddItem: (site?: string) => void;
  /** Crear un sitio nuevo (nace con su primera cosa). */
  onNewSite: () => void;
  onRenameSite: (site: string) => void;
  onImport: () => void;
  /** Pedir material del inventario técnico (F4). */
  onAddFromInventario?: () => void;
  /** Una instalación: «Montar» y «Recoger» en vez de ida y vuelta. */
  fija?: boolean;
  bottomSpace: number;
  header?: React.ReactNode;
}) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const trip = tripOf(phase);
  const [onlyMissing, setOnlyMissing] = useState(false);
  const [folded, setFolded] = useState<Set<string>>(new Set());
  const [groupMenu, setGroupMenu] = useState<SiteGroup | null>(null);
  const selecting = selected.size > 0;

  const groups = useMemo(
    () => siteGroups(montaje, trip, { onlyMissing }),
    [montaje, trip, onlyMissing],
  );
  const stats = useMemo(() => statsOf(montaje, trip), [montaje, trip]);
  const sections = groups.map((g) => ({
    key: g.site,
    group: g,
    data: folded.has(g.site) ? [] : g.rows,
  }));

  const w =
    trip === 'ida'
      ? {
          done: 'cogido',
          lost: 'no encontrado',
          lostMany: 'no encontrados',
          skip: 'no se lleva',
          skipMany: 'no se llevan',
        }
      : {
          done: 'recogido',
          lost: 'sin volver',
          lostMany: 'sin volver',
          skip: 'no se recoge',
          skipMany: 'no se recogen',
        };

  const groupActions: ContextMenuAction[] = groupMenu
    ? [
        {
          key: 'all',
          label: `Marcar todo «${groupMenu.site}» como ${w.done}`,
          icon: 'done-all',
          onPress: () =>
            actions.markMany(
              trip,
              groupMenu.rows
                .filter((r) => r.state === 'pending')
                .map((r) => r.item.id),
              'ok',
            ),
        },
        {
          key: 'select',
          label: 'Elegir varias de este sitio',
          icon: 'checklist',
          onPress: () =>
            onSelect(
              groupMenu.rows.map((r) => r.item.id),
              true,
            ),
        },
        {
          key: 'add',
          label: 'Añadir a la lista en este sitio',
          icon: 'playlist-add',
          onPress: () => onAddItem(groupMenu.site),
        },
        {
          key: 'rename',
          label: 'Cambiar el nombre del sitio',
          icon: 'edit',
          onPress: () => onRenameSite(groupMenu.site),
        },
        {
          key: 'reset',
          label: 'Dejar todo el sitio pendiente',
          icon: 'remove-done',
          destructive: true,
          onPress: () =>
            actions.markMany(
              trip,
              groupMenu.rows
                .filter((r) => r.state !== 'pending')
                .map((r) => r.item.id),
              null,
            ),
        },
      ]
    : [];

  const summary = (
    <View style={styles.summary}>
      <SegmentedControl<WorkPhase>
        options={
          fija
            ? [
                { value: 'montaje', label: 'Montar' },
                { value: 'desmontaje', label: 'Recoger' },
              ]
            : [
                { value: 'montaje', label: 'Ida · coger' },
                { value: 'desmontaje', label: 'Vuelta · recoger' },
              ]
        }
        value={phase}
        onChange={onPhase}
        accessibilityLabel={
          fija
            ? 'Fase de la instalación (para todo el equipo)'
            : 'Fase del montaje (para todo el equipo)'
        }
      />
      {stats.total ? (
        <>
          <View style={styles.bigRow}>
            <Text style={styles.big}>{pctLabel(stats.pct)}</Text>
            <Text style={styles.bigLabel}>
              {trip === 'ida' ? 'cogido' : 'recogido'}
            </Text>
          </View>
          <ProgressBar
            pct={stats.pct}
            tone={stats.pct >= 1 ? 'success' : 'accent'}
            tall
          />
          <MaterialCounts stats={stats} trip={trip} />
          <View style={styles.filters}>
            <FilterChip
              label="Todo"
              selected={!onlyMissing}
              onPress={() => setOnlyMissing(false)}
              accessibilityRole="tab"
            />
            <FilterChip
              label="Solo lo que falta"
              selected={onlyMissing}
              onPress={() => setOnlyMissing(true)}
              accessibilityRole="tab"
            />
          </View>
        </>
      ) : null}
    </View>
  );

  const renderRow = ({
    item: r,
    index,
    section,
  }: {
    item: MaterialRow;
    index: number;
    section: { data: readonly MaterialRow[] };
  }) => {
    const done = (r.state === 'ok' && !r.partial) || r.state === 'skip';
    const isSel = selected.has(r.item.id);
    const prev = section.data[index - 1];
    const next = section.data[index + 1];
    // Lo cogido a medias va en su propio bloque, separado del resto.
    const first = !prev || prev.partial !== r.partial;
    const last = !next || next.partial !== r.partial;
    const gapAfter = last && !!next;
    const missing = r.partial ? r.expected - (r.mark?.n ?? 0) : 0;
    const sub = [
      r.partial
        ? `Falta${missing === 1 ? '' : 'n'} ${missing}`
        : r.state === 'lost'
          ? trip === 'ida'
            ? 'No lo encuentro'
            : 'No ha vuelto'
          : r.state === 'skip'
            ? trip === 'ida'
              ? 'No se lleva'
              : 'No se recoge'
            : '',
      r.mark?.note ?? '',
      r.item.note ?? '',
      r.item.origen ? origenLabel(r.item.origen) : '',
      r.item.extra ? 'añadido' : '',
    ].filter(Boolean);
    return (
      <Pressable
        onPress={() => {
          if (selecting) {
            h.select();
            onSelect([r.item.id], !isSel);
          } else onOpenItem(r);
        }}
        onLongPress={() => {
          h.menuOpen();
          onSelect([r.item.id], !isSel);
        }}
        delayLongPress={350}
        style={({ pressed }) => [
          styles.row,
          first && styles.rowFirst,
          last && styles.rowLast,
          !last && styles.rowSep,
          gapAfter && styles.rowGap,
          isSel && styles.rowSelected,
          pressed && styles.rowPressed,
        ]}
        accessibilityRole="button"
        accessibilityLabel={`${r.item.name}, ${unitsLabel(r).replace('×', '')} ${r.expected === 1 ? 'unidad' : 'unidades'}${sub.length ? `, ${sub.join(', ')}` : ''}`}
        accessibilityHint={
          selecting
            ? 'Toca para elegirla o quitarla de la selección'
            : 'Toca para más opciones; mantén para elegir varias'
        }
        accessibilityState={selecting ? { selected: isSel } : undefined}
      >
        <CategoryIcon cat={r.item.cat} dim={done} />
        <View style={styles.rowBody}>
          <Text
            style={[styles.name, done && styles.nameDone]}
            numberOfLines={2}
          >
            {r.item.name}
          </Text>
          {sub.length || r.mark?.by || r.item.ref ? (
            <View style={styles.subRow}>
              {r.item.ref ? (
                <MaterialIcons
                  name="inventory"
                  size={15}
                  color={t.textMuted}
                  accessibilityLabel="Del inventario"
                />
              ) : null}
              {r.state === 'lost' ? (
                <MaterialIcons name="search-off" size={15} color={t.danger} />
              ) : null}
              {sub.length ? (
                <Text
                  style={[
                    styles.sub,
                    r.state === 'lost' && styles.subLost,
                    r.partial && styles.subPartial,
                  ]}
                  numberOfLines={2}
                >
                  {sub.join(' · ')}
                </Text>
              ) : null}
              <ByBadge by={r.mark?.by} />
            </View>
          ) : null}
        </View>
        <Text
          style={[
            styles.units,
            done && styles.unitsDone,
            r.mark?.n !== undefined && styles.unitsPartial,
          ]}
        >
          {unitsLabel(r)}
        </Text>
        {selecting ? (
          <View style={styles.selHit}>
            <MaterialIcons
              name={isSel ? 'check-circle' : 'radio-button-unchecked'}
              size={30}
              color={isSel ? t.accentText : t.textMuted}
            />
          </View>
        ) : (
          <CheckButton
            state={r.state}
            label={r.item.name}
            onPress={() =>
              actions.mark(trip, r.item.id, r.state === 'pending' ? 'ok' : null)
            }
            onLongPress={() => onOpenItem(r)}
          />
        )}
      </Pressable>
    );
  };

  if (!montaje.items.length) {
    // En un `ScrollView` con `contentInsetAdjustmentBehavior`, como la lista:
    // en iOS la cabecera es transparente y un `View` suelto se pintaba POR
    // DEBAJO de ella (el título pisaba el icono y la fecha quedaba bajo la
    // isla), y sin margen a los lados.
    return (
      <SheetScrollView
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.list, { paddingBottom: bottomSpace }]}
      >
        {header}
        <EmptyState
          icon="inventory-2"
          title="Aún no hay material"
          subtitle="Impórtalo de un CSV (sitio, categoría, nombre, unidades, nota) o añádelo a mano."
          actionLabel="Importar CSV"
          onAction={onImport}
        />
        <AddLine
          label="Añadir a mano"
          placeholder="Qué es («Micro inalámbrico»)"
          onSubmit={(name) =>
            actions.addItem({
              name,
              units: 1,
              site: 'Sin sitio',
              cat: categoryFromText(name),
            })
          }
        />
        <FooterTiles
          styles={styles}
          buttons={[
            onAddFromInventario && {
              key: 'inv',
              icon: 'inventory',
              label: 'Del inventario',
              onPress: onAddFromInventario,
            },
            {
              key: 'site',
              icon: 'create-new-folder',
              label: 'Nuevo sitio',
              onPress: onNewSite,
            },
          ]}
        />
      </SheetScrollView>
    );
  }

  return (
    <>
      <SectionList
        sections={sections}
        keyExtractor={(r) => r.item.id}
        contentInsetAdjustmentBehavior="automatic"
        automaticallyAdjustKeyboardInsets
        keyboardShouldPersistTaps="handled"
        stickySectionHeadersEnabled={false}
        contentContainerStyle={[styles.list, { paddingBottom: bottomSpace }]}
        ListHeaderComponent={
          <>
            {header}
            {summary}
          </>
        }
        renderSectionHeader={({ section }) => {
          const g = section.group;
          const isFolded = folded.has(g.site);
          const todo = g.stats.total - g.stats.skip;
          return (
            <View style={styles.groupHead}>
              <Pressable
                onPress={() => {
                  h.select();
                  setFolded((f) => {
                    const next = new Set(f);
                    if (next.has(g.site)) next.delete(g.site);
                    else next.add(g.site);
                    return next;
                  });
                }}
                style={styles.groupTitle}
                accessibilityRole="button"
                accessibilityState={{ expanded: !isFolded }}
                accessibilityLabel={`${g.site}: ${doneOf(g.stats)} de ${todo}${g.stats.lost ? `, ${g.stats.lost} ${w.lostMany}` : ''}`}
              >
                <MaterialIcons
                  name={isFolded ? 'chevron-right' : 'expand-more'}
                  size={24}
                  color={t.textSecondary}
                />
                <Text style={styles.site} numberOfLines={1}>
                  {g.site}
                </Text>
                {g.stats.lost ? (
                  <MaterialIcons name="search-off" size={18} color={t.danger} />
                ) : null}
                <Text style={styles.siteCount}>
                  {doneOf(g.stats)}/{todo}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  h.menuOpen();
                  setGroupMenu(g);
                }}
                style={styles.groupMore}
                accessibilityRole="button"
                accessibilityLabel={`Más opciones de ${g.site}`}
              >
                <MaterialIcons
                  name="more-horiz"
                  size={24}
                  color={t.textSecondary}
                />
              </Pressable>
              <ProgressBar
                pct={g.stats.pct}
                tone={g.stats.pct >= 1 ? 'success' : 'accent'}
                style={styles.groupBar}
              />
            </View>
          );
        }}
        renderItem={renderRow}
        renderSectionFooter={({ section }) =>
          folded.has(section.group.site) ||
          trip !== 'ida' ||
          selecting ? null : (
            <View style={styles.footer}>
              <AddLine
                label="Añadir algo que también he cogido"
                placeholder={`Qué has cogido en ${section.group.site}`}
                onSubmit={(name) =>
                  actions.addItem(
                    {
                      name,
                      units: 1,
                      site: section.group.site,
                      cat: categoryFromText(name),
                      extra: true,
                    },
                    'ida',
                  )
                }
              />
            </View>
          )
        }
        ListEmptyComponent={
          onlyMissing ? (
            <EmptyState
              icon="done-all"
              title={trip === 'ida' ? 'No falta nada' : 'Ha vuelto todo'}
              subtitle="Toca «Todo» para ver la lista entera."
            />
          ) : undefined
        }
        ListFooterComponent={
          <FooterTiles
            styles={styles}
            buttons={[
              {
                key: 'add',
                icon: 'playlist-add',
                label: 'Añadir a la lista',
                onPress: () => onAddItem(),
                main: true,
              },
              onAddFromInventario && {
                key: 'inv',
                icon: 'inventory',
                label: 'Del inventario',
                onPress: onAddFromInventario,
              },
              {
                key: 'site',
                icon: 'create-new-folder',
                label: 'Nuevo sitio',
                onPress: onNewSite,
              },
              {
                key: 'csv',
                icon: 'upload-file',
                label: 'Importar CSV',
                onPress: onImport,
              },
            ]}
          />
        }
      />
      <ContextMenuSheet
        visible={!!groupMenu}
        onClose={() => setGroupMenu(null)}
        title={groupMenu?.site}
        actions={groupActions}
      />
    </>
  );
}

interface TileButton {
  key: string;
  icon: keyof typeof MaterialIcons.glyphMap;
  label: string;
  onPress: () => void;
  /** La acción principal: en ámbar. */
  main?: boolean;
}

/** Los botones del final de la lista, en baldosas de dos en dos. */
function FooterTiles({
  buttons,
  styles,
}: {
  buttons: (TileButton | false | undefined | null)[];
  styles: ReturnType<typeof createStyles>;
}) {
  const t = useTheme();
  return (
    <View style={styles.listFooter}>
      {buttons
        .filter((b): b is TileButton => !!b)
        .map((b) => (
          <Pressable
            key={b.key}
            onPress={b.onPress}
            style={({ pressed }) => [
              styles.tile,
              b.main && styles.tileMain,
              pressed && styles.rowPressed,
            ]}
            accessibilityRole="button"
          >
            <View style={[styles.tileIcon, b.main && styles.tileIconMain]}>
              <MaterialIcons
                name={b.icon}
                size={22}
                color={b.main ? t.onAccent : t.accentText}
              />
            </View>
            <Text
              style={[styles.tileText, b.main && styles.tileTextMain]}
              numberOfLines={2}
            >
              {b.label}
            </Text>
          </Pressable>
        ))}
    </View>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    list: {
      paddingHorizontal: spacing.md,
      width: '100%',
      maxWidth: 760,
      alignSelf: 'center',
    },
    summary: {
      backgroundColor: t.card,
      borderRadius: radii.lg,
      padding: spacing.md,
      gap: spacing.sm,
      marginTop: spacing.sm,
      marginBottom: spacing.sm,
    },
    bigRow: {
      flexDirection: 'row',
      alignItems: 'baseline',
      gap: spacing.sm,
      marginTop: spacing.sm,
    },
    big: {
      ...typography.h0,
      color: t.text,
      fontVariant: ['tabular-nums'],
    },
    bigLabel: { ...typography.title, color: t.textSecondary },
    filters: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs },
    groupHead: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      marginTop: spacing.md,
      marginBottom: spacing.xs,
    },
    groupTitle: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      minHeight: TouchTarget.min,
    },
    site: { ...typography.h3, color: t.text, flexShrink: 1 },
    siteCount: {
      ...typography.subhead,
      color: t.textSecondary,
      fontWeight: '600',
      marginLeft: 'auto',
      fontVariant: ['tabular-nums'],
    },
    groupMore: {
      width: TouchTarget.min,
      height: TouchTarget.min,
      alignItems: 'center',
      justifyContent: 'center',
    },
    groupBar: { width: '100%', marginTop: spacing.xs },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      minHeight: 68,
      paddingLeft: spacing.md,
      paddingRight: spacing.xs,
      paddingVertical: spacing.sm,
      backgroundColor: t.card,
    },
    rowFirst: { borderTopLeftRadius: radii.lg, borderTopRightRadius: radii.lg },
    rowLast: {
      borderBottomLeftRadius: radii.lg,
      borderBottomRightRadius: radii.lg,
    },
    rowSep: {
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: t.separator,
    },
    rowGap: { marginBottom: spacing.sm },
    rowSelected: { backgroundColor: t.accentSoft },
    rowPressed: { opacity: 0.7 },
    rowBody: { flex: 1, gap: 2 },
    name: { ...typography.title, color: t.text },
    nameDone: { color: t.textMuted, fontWeight: '500' },
    subRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 6,
    },
    sub: { ...typography.caption, color: t.textSecondary, flexShrink: 1 },
    subLost: { color: t.danger, fontWeight: '600' },
    subPartial: { color: t.accentText, fontWeight: '600' },
    units: {
      ...typography.h3,
      color: t.text,
      fontVariant: ['tabular-nums'],
      textAlign: 'right',
      minWidth: 40,
    },
    unitsDone: { color: t.textMuted, fontWeight: '600' },
    unitsPartial: {
      ...typography.subhead,
      fontWeight: '700',
      color: t.accentText,
    },
    selHit: {
      width: TouchTarget.live,
      height: TouchTarget.live,
      alignItems: 'center',
      justifyContent: 'center',
    },
    footer: { marginTop: spacing.xs },
    listFooter: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: spacing.sm,
      marginTop: spacing.lg,
    },
    tile: {
      flexBasis: '47%',
      flexGrow: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      minHeight: TouchTarget.live + spacing.sm,
      paddingHorizontal: spacing.sm,
      paddingVertical: spacing.sm,
      borderRadius: radii.lg,
      backgroundColor: t.card,
    },
    tileMain: { backgroundColor: t.accentSoft },
    tileIcon: {
      width: 40,
      height: 40,
      borderRadius: radii.pillFull,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: t.accentSoft,
    },
    tileIconMain: { backgroundColor: t.accent },
    tileText: {
      ...typography.subhead,
      fontWeight: '600',
      color: t.text,
      flex: 1,
    },
    tileTextMain: { color: t.accentText },
  });
