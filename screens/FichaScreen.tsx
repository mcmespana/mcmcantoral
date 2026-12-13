/**
 * Una ficha del inventario (`13-inventario-tecnico.md` §5.4): qué es (foto,
 * marca, modelo, campos, enlaces) y **dónde están sus piezas**, agrupadas
 * por sitio, cada una con su número o mote, su código, su estado y de quién
 * es. Tocar una pieza = su hoja. Si es una caja, lo que lleva dentro.
 *
 * Barra: «Añadir más» · «Mover» (todas) · «Estado» (todas) · «Editar».
 * De la hoja de una pieza a «¿Dónde va?» se encadena: se cierra una y se
 * abre la otra al terminar (`design.md` §5).
 */
import React, { useMemo, useRef, useState } from 'react';
import {
  Image,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import TechGate from '@/components/montaje/KeyPrompt';
import BottomBar, { BOTTOM_BAR_SPACE } from '@/components/ui/BottomBar';
import EmptyState from '@/components/ui/EmptyState';
import { MaterialIcons } from '@/components/ui/icons';
import {
  CatIcon,
  EstadoTag,
  SyncLine,
  ZoneDot,
} from '@/components/inventario/parts';
import PiezaSheet from '@/components/inventario/PiezaSheet';
import FichaSheet from '@/components/inventario/FichaSheet';
import EstadoSheet from '@/components/inventario/EstadoSheet';
import DestinoSheet from '@/components/inventario/DestinoSheet';
import { useTheme } from '@/hooks/useTheme';
import {
  useInventarioActions,
  useInventarioIndex,
  useInventarioState,
} from '@/hooks/useInventario';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import {
  colorDe,
  dondeLabel,
  lugarDe,
  piezaName,
  specsLine,
  totalFicha,
  type Index,
  type Pieza,
  type ZoneColor,
} from '@/services/inventario';
import { openCantoral } from '@/utils/cantoralNavigation';
import { logger } from '@/utils/logger';
import { h } from '@/utils/haptics';

export default function FichaScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return (
    <TechGate>
      {id ? (
        <FichaBody id={id} />
      ) : (
        <EmptyState icon="inventory-2" title="Falta el material" />
      )}
    </TechGate>
  );
}

interface Sitio {
  label: string;
  color?: ZoneColor;
  piezas: Pieza[];
}

function sitiosDe(ix: Index, piezas: Pieza[]): Sitio[] {
  const map = new Map<string, Sitio>();
  for (const p of piezas) {
    const label = dondeLabel(ix, p);
    const cur = map.get(label);
    if (cur) cur.piezas.push(p);
    else {
      const color = colorDe(ix, lugarDe(ix, p)?.id);
      map.set(label, { label, ...(color ? { color } : {}), piezas: [p] });
    }
  }
  return [...map.values()].sort((a, b) => a.label.localeCompare(b.label, 'es'));
}

/** Lo que lleva una caja, sumado por ficha: «XLR 10 m ×20». */
function contenidoResumen(ix: Index, cajaId: string) {
  const out = new Map<string, { fichaId: string; name: string; qty: number }>();
  for (const p of ix.dentroDe.get(cajaId) ?? []) {
    const f = ix.ficha.get(p.f);
    if (!f) continue;
    const cur = out.get(f.id);
    if (cur) cur.qty += p.qty;
    else out.set(f.id, { fichaId: f.id, name: f.name, qty: p.qty });
  }
  return [...out.values()].sort((a, b) => a.name.localeCompare(b.name, 'es'));
}

function FichaBody({ id }: { id: string }) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const insets = useSafeAreaInsets();
  const state = useInventarioState();
  const ix = useInventarioIndex();
  const actions = useInventarioActions();
  const ficha = ix.ficha.get(id);
  const piezas = useMemo(() => ix.deFicha.get(id) ?? [], [ix, id]);

  const [piezaSheet, setPiezaSheet] = useState<string | null>(null);
  const [moving, setMoving] = useState<string[] | null>(null);
  const [fichaSheet, setFichaSheet] = useState(false);
  const [estadoSheet, setEstadoSheet] = useState(false);
  // De la hoja de una pieza a «¿Dónde va?»: se abre al cerrarse la primera.
  const pendingMove = useRef<string[] | null>(null);

  const title = ficha?.name ?? 'Material';
  const screenOptions = <Stack.Screen options={{ title }} />;

  if (!ficha) {
    return (
      <View style={styles.screen}>
        {screenOptions}
        <EmptyState
          icon="inventory-2"
          title={state.loaded ? 'Este material ya no está' : 'Cargando…'}
          subtitle={
            state.loaded
              ? 'Lo han borrado del inventario (quizá desde otro móvil).'
              : undefined
          }
        />
      </View>
    );
  }

  const total = totalFicha(ix, id);
  const sitios = sitiosDe(ix, piezas);
  const marcaModelo = [ficha.marca, ficha.modelo].filter(Boolean).join(' ');
  const specs = specsLine(ficha.cat, ficha.tipo, ficha.specs);
  const allIds = piezas.map((p) => p.id);
  const sameEstado =
    piezas.length && piezas.every((p) => p.st === piezas[0].st)
      ? piezas[0].st
      : undefined;
  const sameDestino = (() => {
    const first = piezas[0];
    if (!first) return undefined;
    if (
      !piezas.every((p) => p.lugar === first.lugar && p.dentro === first.dentro)
    )
      return undefined;
    return first.dentro
      ? { dentro: first.dentro }
      : first.lugar
        ? { lugar: first.lugar }
        : null;
  })();

  const openLink = (url: string) =>
    void Linking.openURL(url).catch((e) =>
      logger.warn('[inventario] no se pudo abrir el enlace', e),
    );

  const piezaRow = (p: Pieza) => {
    const fuera = Math.min(p.qty, ix.fuera.get(p.id) ?? 0);
    const dueno = p.dueno ? ix.dueno.get(p.dueno)?.name : undefined;
    const lote = p.qty > 1;
    const label = lote ? `×${p.qty}` : piezaName(ix, p);
    const contents = p.caja ? contenidoResumen(ix, p.id) : [];
    return (
      <View key={p.id} style={styles.piezaWrap}>
        <Pressable
          onPress={() => {
            h.tap();
            setPiezaSheet(p.id);
          }}
          accessibilityRole="button"
          accessibilityLabel={[
            lote ? `Lote de ${p.qty}` : label,
            p.code ? `código ${p.code}` : '',
            p.st !== 'bien' ? p.st : '',
            dueno ? `de ${dueno}` : '',
            fuera ? `${fuera} fuera` : '',
          ]
            .filter(Boolean)
            .join(', ')}
          accessibilityHint="Abre la pieza para cambiarla"
          style={({ pressed }) => [
            styles.pieza,
            pressed && { backgroundColor: t.accentSoft },
          ]}
        >
          <View style={styles.flex}>
            <Text style={styles.piezaName} numberOfLines={1}>
              {label}
              {lote ? <Text style={styles.piezaLote}> en lote</Text> : null}
            </Text>
            <View style={styles.piezaMeta}>
              {p.code ? (
                <View style={styles.code}>
                  <MaterialIcons
                    name="qr-code"
                    size={14}
                    color={t.textSecondary}
                  />
                  <Text style={styles.codeText} numberOfLines={1}>
                    {p.code}
                  </Text>
                </View>
              ) : null}
              {p.st !== 'bien' && p.st !== 'nuevo' ? (
                <EstadoTag st={p.st} small />
              ) : null}
              {dueno ? (
                <Text style={styles.metaText} numberOfLines={1}>
                  De {dueno}
                </Text>
              ) : null}
              {fuera ? <Text style={styles.fuera}>{fuera} fuera</Text> : null}
              {p.note ? (
                <Text style={styles.metaText} numberOfLines={1}>
                  {p.note}
                </Text>
              ) : null}
            </View>
          </View>
          <MaterialIcons name="chevron-right" size={22} color={t.textMuted} />
        </Pressable>
        {p.caja ? (
          <View style={styles.contents}>
            <Text style={styles.contentsTitle}>Lleva dentro</Text>
            {contents.length ? (
              contents.map((c) => (
                <Pressable
                  key={c.fichaId}
                  onPress={() => openCantoral('Ficha', { id: c.fichaId })}
                  accessibilityRole="link"
                  style={({ pressed }) => [
                    styles.contentRow,
                    pressed && { backgroundColor: t.accentSoft },
                  ]}
                >
                  <Text style={styles.contentText} numberOfLines={1}>
                    {c.name}
                    {c.qty > 1 ? ` ×${c.qty}` : ''}
                  </Text>
                  <MaterialIcons
                    name="chevron-right"
                    size={20}
                    color={t.textMuted}
                  />
                </Pressable>
              ))
            ) : (
              <Text style={styles.metaText}>Vacía</Text>
            )}
            <Pressable
              onPress={() => openCantoral('Alta', { dentro: p.id })}
              accessibilityRole="button"
              style={styles.contentRow}
            >
              <Text style={styles.link}>＋ Meter algo aquí</Text>
            </Pressable>
          </View>
        ) : null}
      </View>
    );
  };

  return (
    <View style={styles.screen}>
      {screenOptions}
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[
          styles.content,
          { paddingBottom: BOTTOM_BAR_SPACE + insets.bottom + spacing.lg },
        ]}
      >
        <SyncLine online={state.online} pending={state.pending} />

        <View style={styles.head}>
          <CatIcon cat={ficha.cat} big />
          <View style={styles.flex}>
            <Text style={styles.title} accessibilityRole="header">
              {ficha.name}
            </Text>
            {marcaModelo && marcaModelo !== ficha.name ? (
              <Text style={styles.sub}>{marcaModelo}</Text>
            ) : null}
            {specs ? <Text style={styles.sub}>{specs}</Text> : null}
            <Text style={styles.total}>
              {total} {total === 1 ? 'unidad' : 'unidades'}
            </Text>
          </View>
        </View>

        {ficha.img ? (
          <Image
            source={{ uri: ficha.img }}
            style={[styles.img, { backgroundColor: t.backgroundSunken }]}
            resizeMode="contain"
            accessibilityLabel={`Imagen de ${ficha.name}`}
          />
        ) : null}

        {ficha.links.length ? (
          <View style={styles.card}>
            {ficha.links.map((l) => (
              <Pressable
                key={l.id}
                onPress={() => openLink(l.url)}
                accessibilityRole="link"
                accessibilityLabel={l.title}
                style={({ pressed }) => [
                  styles.linkRow,
                  pressed && { backgroundColor: t.accentSoft },
                ]}
              >
                <MaterialIcons name="link" size={20} color={t.textSecondary} />
                <Text style={[styles.flex, styles.linkTitle]} numberOfLines={1}>
                  {l.title}
                </Text>
                <MaterialIcons
                  name="open-in-new"
                  size={18}
                  color={t.textMuted}
                />
              </Pressable>
            ))}
          </View>
        ) : null}

        {ficha.note ? <Text style={styles.note}>{ficha.note}</Text> : null}

        <Text style={styles.section} accessibilityRole="header">
          Dónde están
        </Text>
        {sitios.length ? (
          sitios.map((s) => (
            <View key={s.label} style={styles.card}>
              <View style={styles.sitioHead}>
                <ZoneDot color={s.color} />
                <Text style={styles.sitioTitle} numberOfLines={2}>
                  {s.label}
                </Text>
                <Text style={styles.sitioQty}>
                  {s.piezas.reduce((n, p) => n + p.qty, 0)}
                </Text>
              </View>
              {s.piezas.map(piezaRow)}
            </View>
          ))
        ) : (
          <Text style={styles.metaText}>
            No queda ninguna pieza. «Añadir más» para darlas de alta.
          </Text>
        )}
      </ScrollView>

      <BottomBar
        items={[
          {
            key: 'add',
            icon: 'add',
            label: 'Añadir más',
            primary: true,
            showLabel: true,
            live: true,
            onPress: () => openCantoral('Alta', { ficha: id }),
          },
          {
            key: 'move',
            icon: 'drive-file-move',
            label: 'Mover todo',
            live: true,
            disabled: !piezas.length,
            onPress: () => setMoving(allIds),
          },
          {
            key: 'state',
            icon: 'build',
            label: 'Estado de todo',
            live: true,
            disabled: !piezas.length,
            onPress: () => setEstadoSheet(true),
          },
          {
            key: 'edit',
            icon: 'edit',
            label: 'Editar la ficha',
            live: true,
            onPress: () => setFichaSheet(true),
          },
        ]}
      />

      <PiezaSheet
        visible={!!piezaSheet}
        piezaId={piezaSheet ?? undefined}
        onClose={() => setPiezaSheet(null)}
        onCloseComplete={() => {
          const next = pendingMove.current;
          pendingMove.current = null;
          if (next) setMoving(next);
        }}
        onMove={(pid) => {
          pendingMove.current = [pid];
          setPiezaSheet(null);
        }}
      />
      <DestinoSheet
        visible={!!moving}
        onClose={() => setMoving(null)}
        title={
          moving && moving.length > 1
            ? `¿Dónde van las ${moving.length} piezas?`
            : '¿Dónde va?'
        }
        value={
          moving?.length === 1
            ? (() => {
                const p = ix.pieza.get(moving[0]);
                if (!p) return undefined;
                return p.dentro
                  ? { dentro: p.dentro }
                  : p.lugar
                    ? { lugar: p.lugar }
                    : null;
              })()
            : sameDestino
        }
        excluding={moving ?? []}
        allowNone
        onPick={(d) => {
          if (moving) actions.mover(moving, d);
          h.success();
          setMoving(null);
        }}
      />
      <FichaSheet
        visible={fichaSheet}
        fichaId={id}
        onClose={() => setFichaSheet(false)}
        onDeleted={() => {
          if (router.canGoBack()) router.back();
        }}
      />
      <EstadoSheet
        visible={estadoSheet}
        value={sameEstado}
        count={piezas.length}
        onClose={() => setEstadoSheet(false)}
        onPick={(st, note) => {
          actions.setEstado(allIds, st, note);
          h.success();
          setEstadoSheet(false);
        }}
      />
    </View>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.background },
    content: {
      padding: spacing.md,
      gap: spacing.sm,
      width: '100%',
      maxWidth: 720,
      alignSelf: 'center',
    },
    flex: { flex: 1 },
    head: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: spacing.md,
      marginTop: spacing.sm,
    },
    title: { ...typography.h2, color: t.text },
    sub: { ...typography.subhead, color: t.textSecondary, marginTop: 2 },
    total: {
      ...typography.caption,
      color: t.textMuted,
      marginTop: spacing.xs,
      fontVariant: ['tabular-nums'],
    },
    img: {
      width: '100%',
      height: 200,
      borderRadius: radii.lg,
    },
    card: {
      backgroundColor: t.card,
      borderRadius: radii.lg,
      padding: spacing.sm,
      overflow: 'hidden',
    },
    linkRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      minHeight: TouchTarget.min,
      paddingHorizontal: spacing.sm,
      borderRadius: radii.md,
    },
    linkTitle: { ...typography.body, color: t.text },
    note: { ...typography.body, color: t.textSecondary },
    section: {
      ...typography.sectionLabel,
      color: t.textSecondary,
      marginTop: spacing.md,
    },
    sitioHead: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingHorizontal: spacing.sm,
      paddingVertical: spacing.xs,
    },
    sitioTitle: { ...typography.subhead, color: t.textSecondary, flex: 1 },
    sitioQty: {
      ...typography.subhead,
      color: t.textSecondary,
      fontWeight: '600',
      fontVariant: ['tabular-nums'],
    },
    piezaWrap: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: t.separator,
    },
    pieza: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      minHeight: TouchTarget.live,
      paddingHorizontal: spacing.sm,
      paddingVertical: spacing.xs,
      borderRadius: radii.md,
    },
    piezaName: { ...typography.body, color: t.text, fontWeight: '600' },
    piezaLote: { ...typography.caption, color: t.textMuted, fontWeight: '400' },
    piezaMeta: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: spacing.sm,
      marginTop: 2,
    },
    code: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 3,
      backgroundColor: t.backgroundSunken,
      borderRadius: radii.xs,
      paddingHorizontal: spacing.xs,
    },
    codeText: {
      ...typography.footnote,
      color: t.textSecondary,
      fontVariant: ['tabular-nums'],
      letterSpacing: 0.5,
    },
    metaText: { ...typography.caption, color: t.textMuted },
    fuera: { ...typography.caption, color: t.accentText, fontWeight: '600' },
    contents: {
      marginLeft: spacing.md,
      paddingLeft: spacing.sm,
      borderLeftWidth: 2,
      borderLeftColor: t.separator,
      marginBottom: spacing.sm,
    },
    contentsTitle: {
      ...typography.footnote,
      color: t.textMuted,
      marginTop: spacing.xs,
    },
    contentRow: {
      flexDirection: 'row',
      alignItems: 'center',
      minHeight: TouchTarget.min,
      paddingHorizontal: spacing.xs,
      borderRadius: radii.sm,
    },
    contentText: { ...typography.subhead, color: t.text, flex: 1 },
    link: { ...typography.button, color: t.accentText },
  });
