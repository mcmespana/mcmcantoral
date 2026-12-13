/**
 * Inventario del equipo técnico (`13-inventario-tecnico.md` §5.2): todo el
 * material, para encontrar algo al momento.
 *
 * - Buscador fijo arriba (sin tildes, por palabras: «xlr ricky», «averiado»,
 *   un código…) y una tira de filtros con recuentos: Sitio, Tipo, Estado,
 *   Dueño y Más (sin código, fuera, no aparece…). Se combinan.
 * - Agrupado por sitio (cada caja, su grupo), por tipo o por estado.
 * - Tocar = la ficha. Mantener = elegir varias: la barra pasa a Mover ·
 *   Estado · Dueño · Borrar.
 *
 * Abre con filtros desde fuera: `openCantoral('Inventario', { f: JSON })`
 * (la entrada, los lugares) y con `focus=1` va directo al buscador.
 */
import React, { useMemo, useState } from 'react';
import {
  Pressable,
  SectionList,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import TechGate from '@/components/montaje/KeyPrompt';
import BottomBar, {
  BOTTOM_BAR_SPACE,
  type BottomBarItem,
} from '@/components/ui/BottomBar';
import EmptyState from '@/components/ui/EmptyState';
import ContextMenuSheet from '@/components/ContextMenuSheet';
import { MaterialIcons } from '@/components/ui/icons';
import InvRow from '@/components/inventario/InvRow';
import FacetSheet, {
  type FacetOption,
} from '@/components/inventario/FacetSheet';
import DestinoSheet from '@/components/inventario/DestinoSheet';
import EstadoSheet from '@/components/inventario/EstadoSheet';
import DuenoSheet from '@/components/inventario/DuenoSheet';
import {
  ChipStrip,
  Choice,
  SyncLine,
  ZoneDot,
} from '@/components/inventario/parts';
import { useTheme } from '@/hooks/useTheme';
import {
  useInventarioActions,
  useInventarioIndex,
  useInventarioState,
} from '@/hooks/useInventario';
import {
  AGRUPAR_LABEL,
  NO_FILTER,
  agrupar,
  facetas,
  filtrar,
  isEmptyFilter,
  rutaLugar,
  type Agrupar,
  type Destino,
  type Fila,
  type Filtro,
  type Grupo,
  type Index,
} from '@/services/inventario';
import { confirmAsync } from '@/utils/confirmDialog';
import { openCantoral } from '@/utils/cantoralNavigation';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { h } from '@/utils/haptics';

type FacetKey = 'lugares' | 'cats' | 'estados' | 'duenos' | 'flags';

const FACET_TITLE: Record<FacetKey, string> = {
  lugares: 'Sitio',
  cats: 'Tipo',
  estados: 'Estado',
  duenos: 'Dueño',
  flags: 'Más',
};

const strings = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];

/** Los filtros que llegan por la ruta (sin fiarse). */
export function filtroFromParam(raw?: string): Filtro {
  if (!raw) return NO_FILTER;
  try {
    const v = JSON.parse(raw) as Record<string, unknown>;
    return {
      q: typeof v.q === 'string' ? v.q : '',
      cats: strings(v.cats),
      lugares: strings(v.lugares),
      cajas: strings(v.cajas),
      estados: strings(v.estados) as Filtro['estados'],
      duenos: strings(v.duenos),
      flags: strings(v.flags) as Filtro['flags'],
    };
  } catch {
    return NO_FILTER;
  }
}

export default function InventarioScreen() {
  return (
    <TechGate>
      <InventarioBody />
    </TechGate>
  );
}

/** Dónde añadir «aquí»: el sitio o la caja del grupo. */
function destinoDeGrupo(g: Grupo): Destino | undefined {
  const p = g.filas[0]?.piezas[0];
  if (!p) return undefined;
  if (p.dentro) return { dentro: p.dentro };
  if (p.lugar) return { lugar: p.lugar };
  return undefined;
}

function lugarOptions(ix: Index, counts: Map<string, number>): FacetOption[] {
  const out: FacetOption[] = [];
  const walk = (parent: string, depth: number) => {
    for (const l of ix.hijos.get(parent) ?? []) {
      const ruta = rutaLugar(ix, l.id);
      const color = ruta
        .map((r) => r.color)
        .filter(Boolean)
        .pop();
      out.push({
        id: l.id,
        label: l.name,
        n: counts.get(l.id) ?? 0,
        depth,
        ...(color ? { color } : {}),
      });
      walk(l.id, depth + 1);
    }
  };
  walk('', 0);
  return out;
}

function InventarioBody() {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ f?: string; focus?: string }>();
  const state = useInventarioState();
  const ix = useInventarioIndex();
  const actions = useInventarioActions();

  const [filtro, setFiltro] = useState<Filtro>(() => filtroFromParam(params.f));
  const [by, setBy] = useState<Agrupar>('lugar');
  const [facet, setFacet] = useState<FacetKey | null>(null);
  const [groupMenu, setGroupMenu] = useState(false);
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [sheet, setSheet] = useState<'mover' | 'estado' | 'dueno' | null>(null);
  const [folded, setFolded] = useState<Set<string>>(new Set());

  const piezas = useMemo(() => filtrar(ix, filtro), [ix, filtro]);
  const grupos = useMemo(() => agrupar(ix, piezas, by), [ix, piezas, by]);
  const fc = useMemo(
    () => (facet ? facetas(ix, filtro) : null),
    [ix, filtro, facet],
  );
  const selecting = sel.size > 0;
  const unidades = piezas.reduce((s, p) => s + p.qty, 0);
  const empty = ix.inv.piezas.length === 0;

  const patch = (p: Partial<Filtro>) => setFiltro((f) => ({ ...f, ...p }));
  const toggleFila = (fila: Fila) => {
    const ids = fila.piezas.map((p) => p.id);
    const all = ids.every((id) => sel.has(id));
    const next = new Set(sel);
    for (const id of ids) {
      if (all) next.delete(id);
      else next.add(id);
    }
    h.select();
    setSel(next);
  };
  const isSel = (fila: Fila) => fila.piezas.every((p) => sel.has(p.id));

  const facetOptions = (k: FacetKey): FacetOption[] => {
    if (!fc) return [];
    if (k === 'lugares') {
      return lugarOptions(ix, new Map(fc.lugares.map((l) => [l.id, l.n])));
    }
    if (k === 'cats') return fc.cats.map((c) => ({ ...c, cat: c.id }));
    if (k === 'estados') return fc.estados;
    if (k === 'duenos') return fc.duenos;
    return fc.flags;
  };

  const chipLabel = (k: FacetKey): string => {
    const ids = filtro[k] as string[];
    if (!ids.length) return FACET_TITLE[k];
    if (ids.length > 1) return `${FACET_TITLE[k]} · ${ids.length}`;
    const id = ids[0];
    if (k === 'lugares') return ix.lugar.get(id)?.name ?? FACET_TITLE[k];
    if (k === 'duenos')
      return id === 'org' ? 'Del colegio' : (ix.dueno.get(id)?.name ?? '¿?');
    if (k === 'cats' || k === 'estados' || k === 'flags') {
      const all = facetas(ix, NO_FILTER)[k] as { id: string; label: string }[];
      return all.find((x) => x.id === id)?.label ?? FACET_TITLE[k];
    }
    return FACET_TITLE[k];
  };

  /** Al añadir desde aquí: el sitio o la caja si hay uno solo elegido. */
  const altaParams = (): Record<string, string> => {
    if (filtro.cajas.length === 1) return { dentro: filtro.cajas[0] };
    if (filtro.lugares.length === 1) return { lugar: filtro.lugares[0] };
    return {};
  };

  const selIds = [...sel];
  const bar: BottomBarItem[] = selecting
    ? [
        {
          key: 'mover',
          icon: 'drive-file-move',
          label: 'Mover',
          showLabel: true,
          live: true,
          onPress: () => setSheet('mover'),
        },
        {
          key: 'estado',
          icon: 'build',
          label: 'Estado',
          showLabel: true,
          live: true,
          onPress: () => setSheet('estado'),
        },
        {
          key: 'dueno',
          icon: 'account-circle',
          label: 'Dueño',
          live: true,
          onPress: () => setSheet('dueno'),
        },
        {
          key: 'borrar',
          icon: 'delete-outline',
          label: 'Borrar',
          live: true,
          onPress: () =>
            void confirmAsync({
              title: `¿Borrar ${selIds.length === 1 ? 'esta pieza' : `estas ${selIds.length} piezas`}?`,
              message:
                'Se quitan del inventario para todo el equipo. Lo que lleven dentro se queda donde estaban.',
              confirmLabel: 'Borrar',
              destructive: true,
            }).then((ok) => {
              if (!ok) return;
              actions.borrarPiezas(selIds);
              h.success();
              setSel(new Set());
            }),
        },
        {
          key: 'cancel',
          icon: 'close',
          label: 'Dejar de elegir',
          pin: true,
          live: true,
          onPress: () => setSel(new Set()),
        },
      ]
    : [
        {
          key: 'add',
          icon: 'add',
          label: 'Añadir',
          primary: true,
          showLabel: true,
          live: true,
          onPress: () => openCantoral('Alta', altaParams()),
        },
        {
          key: 'lugares',
          icon: 'place',
          label: 'Lugares y cajas',
          showLabel: true,
          live: true,
          onPress: () => openCantoral('Lugares'),
        },
      ];

  const header = (
    <View style={styles.header}>
      <SyncLine online={state.online} pending={state.pending} />
      <View style={styles.search}>
        <MaterialIcons name="search" size={22} color={t.textMuted} />
        <TextInput
          value={filtro.q}
          onChangeText={(q) => patch({ q })}
          placeholder="Buscar: xlr, ricky, averiado, un código…"
          placeholderTextColor={t.textMuted}
          style={styles.searchInput}
          autoFocus={params.focus === '1'}
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
          clearButtonMode="while-editing"
          accessibilityLabel="Buscar en el inventario"
        />
        {filtro.q ? (
          <Pressable
            onPress={() => patch({ q: '' })}
            hitSlop={spacing.sm}
            accessibilityRole="button"
            accessibilityLabel="Borrar la búsqueda"
          >
            <MaterialIcons name="cancel" size={20} color={t.textMuted} />
          </Pressable>
        ) : null}
      </View>
      <ChipStrip>
        {(['lugares', 'cats', 'estados', 'duenos', 'flags'] as FacetKey[]).map(
          (k) => (
            <Choice
              key={k}
              label={chipLabel(k)}
              selected={(filtro[k] as string[]).length > 0}
              icon="expand-more"
              onPress={() => setFacet(k)}
              accessibilityLabel={`Filtrar por ${FACET_TITLE[k].toLowerCase()}`}
            />
          ),
        )}
        <Choice
          label={AGRUPAR_LABEL[by]}
          icon="sort"
          onPress={() => setGroupMenu(true)}
          accessibilityLabel={`Agrupar: ${AGRUPAR_LABEL[by]}`}
        />
      </ChipStrip>
      {!empty ? (
        <View style={styles.summary}>
          <Text style={styles.summaryText}>
            {selecting
              ? `${sel.size} elegida${sel.size === 1 ? '' : 's'}`
              : `${unidades} unidad${unidades === 1 ? '' : 'es'}`}
          </Text>
          {selecting ? (
            <Pressable
              onPress={() => setSel(new Set(piezas.map((p) => p.id)))}
              hitSlop={spacing.sm}
              accessibilityRole="button"
            >
              <Text style={styles.link}>Elegir todo lo que se ve</Text>
            </Pressable>
          ) : !isEmptyFilter(filtro) ? (
            <Pressable
              onPress={() => setFiltro(NO_FILTER)}
              hitSlop={spacing.sm}
              accessibilityRole="button"
            >
              <Text style={styles.link}>Quitar filtros</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );

  const sections = grupos.map((g) => ({
    key: g.key,
    grupo: g,
    data: folded.has(g.key) ? [] : g.filas,
  }));

  return (
    <View style={styles.screen}>
      <SectionList
        sections={sections}
        keyExtractor={(f) => f.key}
        stickySectionHeadersEnabled={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[
          styles.content,
          { paddingBottom: BOTTOM_BAR_SPACE + insets.bottom + spacing.lg },
        ]}
        ListHeaderComponent={header}
        ListEmptyComponent={
          empty ? (
            <EmptyState
              icon="inventory"
              title="Aún no hay material"
              subtitle="Primero los lugares (Iglesia, Salón…) y sus cajas; luego se da de alta en ráfaga: tocando chips, sin escribir."
              actionLabel="Dar de alta"
              onAction={() => openCantoral('Alta')}
              accentColor={t.accentText}
            />
          ) : (
            <EmptyState
              icon="search-off"
              title="Nada con estos filtros"
              actionLabel="Quitar filtros"
              onAction={() => setFiltro(NO_FILTER)}
              accentColor={t.accentText}
            />
          )
        }
        renderSectionHeader={({ section }) => {
          const g = section.grupo;
          const isFolded = folded.has(g.key);
          const dest = by === 'lugar' ? destinoDeGrupo(g) : undefined;
          return (
            <View style={styles.groupHead}>
              <Pressable
                onPress={() => {
                  h.select();
                  const next = new Set(folded);
                  if (isFolded) next.delete(g.key);
                  else next.add(g.key);
                  setFolded(next);
                }}
                style={styles.groupTitleBtn}
                accessibilityRole="button"
                accessibilityState={{ expanded: !isFolded }}
                accessibilityLabel={`${g.title}, ${g.qty} unidades`}
              >
                <ZoneDot color={g.color} size={12} />
                <Text style={styles.groupTitle} numberOfLines={2}>
                  {g.title}
                </Text>
                <Text style={styles.groupQty}>{g.qty}</Text>
                <MaterialIcons
                  name={isFolded ? 'expand-more' : 'expand-less'}
                  size={22}
                  color={t.textSecondary}
                />
              </Pressable>
              {dest ? (
                <Pressable
                  onPress={() =>
                    openCantoral(
                      'Alta',
                      'dentro' in dest
                        ? { dentro: dest.dentro }
                        : { lugar: dest.lugar },
                    )
                  }
                  style={styles.groupAdd}
                  accessibilityRole="button"
                  accessibilityLabel={`Añadir en ${g.title}`}
                >
                  <MaterialIcons name="add" size={22} color={t.accentText} />
                </Pressable>
              ) : null}
            </View>
          );
        }}
        renderItem={({ item, index, section }) => (
          <View
            style={[
              styles.rowWrap,
              index === 0 && styles.first,
              index === section.data.length - 1 && styles.last,
              index > 0 && styles.sep,
            ]}
          >
            <InvRow
              fila={item}
              showWhere={by !== 'lugar'}
              selecting={selecting}
              selected={isSel(item)}
              onPress={() =>
                selecting
                  ? toggleFila(item)
                  : openCantoral('Ficha', { id: item.ficha.id })
              }
              onLongPress={() => toggleFila(item)}
            />
          </View>
        )}
      />

      <BottomBar items={bar} />

      <FacetSheet
        visible={!!facet}
        onClose={() => setFacet(null)}
        title={facet ? FACET_TITLE[facet] : ''}
        options={facet ? facetOptions(facet) : []}
        selected={facet ? (filtro[facet] as string[]) : []}
        onChange={(ids) => facet && patch({ [facet]: ids } as Partial<Filtro>)}
      />
      <ContextMenuSheet
        visible={groupMenu}
        onClose={() => setGroupMenu(false)}
        title="Agrupar"
        actions={(Object.keys(AGRUPAR_LABEL) as Agrupar[]).map((k) => ({
          key: k,
          label: AGRUPAR_LABEL[k],
          icon: k === by ? 'check' : 'sort',
          onPress: () => setBy(k),
        }))}
      />
      <DestinoSheet
        visible={sheet === 'mover'}
        onClose={() => setSheet(null)}
        title={`Mover ${selIds.length === 1 ? '1 pieza' : `${selIds.length} piezas`}`}
        excluding={selIds}
        allowNone
        onPick={(d) => {
          actions.mover(selIds, d);
          h.success();
          setSheet(null);
          setSel(new Set());
        }}
      />
      <EstadoSheet
        visible={sheet === 'estado'}
        onClose={() => setSheet(null)}
        count={selIds.length}
        onPick={(st, note) => {
          actions.setEstado(selIds, st, note);
          h.success();
          setSheet(null);
          setSel(new Set());
        }}
      />
      <DuenoSheet
        visible={sheet === 'dueno'}
        onClose={() => setSheet(null)}
        onPick={(d) => {
          actions.setDueno(selIds, d);
          h.success();
          setSheet(null);
          setSel(new Set());
        }}
      />
    </View>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.background },
    content: {
      paddingHorizontal: spacing.md,
      width: '100%',
      maxWidth: 720,
      alignSelf: 'center',
    },
    header: { gap: spacing.xs, paddingTop: spacing.sm },
    search: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      backgroundColor: t.card,
      borderRadius: radii.md,
      paddingHorizontal: spacing.md,
      minHeight: TouchTarget.live,
    },
    searchInput: {
      ...typography.body,
      color: t.text,
      flex: 1,
      minHeight: TouchTarget.live,
    },
    summary: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      minHeight: TouchTarget.min,
    },
    summaryText: {
      ...typography.caption,
      color: t.textSecondary,
      fontVariant: ['tabular-nums'],
    },
    link: { ...typography.button, color: t.accentText },
    groupHead: {
      flexDirection: 'row',
      alignItems: 'center',
      marginTop: spacing.md,
      marginBottom: spacing.xs,
    },
    groupTitleBtn: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      minHeight: TouchTarget.min,
    },
    groupTitle: { ...typography.button, color: t.text, flex: 1 },
    groupQty: {
      ...typography.caption,
      color: t.textSecondary,
      fontVariant: ['tabular-nums'],
    },
    groupAdd: {
      width: TouchTarget.min,
      height: TouchTarget.min,
      alignItems: 'center',
      justifyContent: 'center',
    },
    rowWrap: { overflow: 'hidden' },
    first: { borderTopLeftRadius: radii.lg, borderTopRightRadius: radii.lg },
    last: {
      borderBottomLeftRadius: radii.lg,
      borderBottomRightRadius: radii.lg,
    },
    sep: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: t.separator,
    },
  });
