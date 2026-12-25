/**
 * Revisar y ordenar (F5, `13-inventario-tecnico.md` §5.7, I-14).
 *
 * - Sin sitio: elegir qué se revisa (un lugar con sus estancias, o una caja)
 *   y seguir las revisiones a medias.
 * - Con sitio: lo que se espera encontrar, de una mano: ✓ está · ✗ no
 *   aparece · ↪ está en otro sitio. Escanear marca ✓; lo escaneado que no es
 *   de aquí se apunta como «está aquí». «Hay algo más» busca sin código.
 * - «Lo demás está» marca ✓ de golpe lo que queda (se mira la estantería y
 *   se apunta lo que falla), con «Deshacer».
 * - Nada cambia en el inventario hasta **cerrar**: entonces se apunta lo
 *   visto, se mueve lo de otro sitio y lo encontrado, y lo que quede sin
 *   marcar puede pasar a «no aparece» (o quedarse como estaba).
 * - La revisión se crea con la primera marca: mirar no deja rastro. Varias
 *   personas pueden revisar el mismo sitio a la vez (cada marca va aparte).
 */
import React, { useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import BottomSheet from '@/components/BottomSheet';
import BuscarSheet from '@/components/inventario/BuscarSheet';
import TechGate from '@/components/montaje/KeyPrompt';
import CodeScanner, {
  type ScanFeedback,
} from '@/components/inventario/CodeScanner';
import DestinoSheet from '@/components/inventario/DestinoSheet';
import {
  BlockTitle,
  CatIcon,
  EstadoTag,
  SyncLine,
  ZoneDot,
} from '@/components/inventario/parts';
import BottomBar, { BOTTOM_BAR_SPACE } from '@/components/ui/BottomBar';
import { MaterialIcons } from '@/components/ui/icons';
import { useTheme } from '@/hooks/useTheme';
import {
  useInventarioActions,
  useInventarioIndex,
  useInventarioState,
} from '@/hooks/useInventario';
import {
  abiertaDe,
  abiertas,
  cleanScan,
  colorDe,
  dondeAhora,
  esperado,
  lugarLabel,
  piezaName,
  porCodigo,
  recuento,
  sitioDeRevision,
  sitioRevisionLabel,
  ultimaRevision,
  type Index,
  type Lugar,
  type Marca,
  type Pieza,
  type SitioRevision,
} from '@/services/inventario';
import { openCantoral } from '@/utils/cantoralNavigation';
import { confirmAsync } from '@/utils/confirmDialog';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { useToast } from '@/contexts/AppToastContext';
import { formatRelativeDate } from '@/utils/playlistSync';
import { h } from '@/utils/haptics';

type Glyph = keyof typeof MaterialIcons.glyphMap;
type Styles = ReturnType<typeof createStyles>;
type Extra = Pick<Marca, 'limpio' | 'cintas' | 'probado'>;

export default function RevisarScreen() {
  return (
    <TechGate>
      <RevisarBody />
    </TechGate>
  );
}

function RevisarBody() {
  const { lugar, dentro } = useLocalSearchParams<{
    lugar?: string;
    dentro?: string;
  }>();
  if (dentro) return <Revision sitio={{ dentro }} />;
  if (lugar) return <Revision sitio={{ lugar }} />;
  return <ElegirSitio />;
}

// ─── Elegir qué se revisa ────────────────────────────────────────────────────

function arbol(ix: Index): { lugar: Lugar; depth: number }[] {
  const out: { lugar: Lugar; depth: number }[] = [];
  const seen = new Set<string>();
  const walk = (parent: string, depth: number) => {
    for (const l of ix.hijos.get(parent) ?? []) {
      if (seen.has(l.id)) continue;
      seen.add(l.id);
      out.push({ lugar: l, depth });
      walk(l.id, depth + 1);
    }
  };
  walk('', 0);
  return out;
}

const irA = (s: SitioRevision) => openCantoral('Revisar', s);

/** «24 cosas · revisado hace 3 d», «vacío», «sin revisar nunca». */
function resumenSitio(ix: Index, s: SitioRevision, donde?: string): string {
  const n = esperado(ix, s).length;
  const last = ultimaRevision(ix, s);
  return [
    donde ?? '',
    n ? `${n} ${n === 1 ? 'cosa' : 'cosas'}` : 'vacío',
    last ? `revisado ${formatRelativeDate(last)}` : n ? 'sin revisar' : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

function ElegirSitio() {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const insets = useSafeAreaInsets();
  const ix = useInventarioIndex();
  const state = useInventarioState();
  const lugares = useMemo(() => arbol(ix), [ix]);
  const cajas = useMemo(
    () => ix.inv.piezas.filter((p) => p.caja && p.st !== 'baja'),
    [ix],
  );
  const aMedias = useMemo(() => abiertas(ix), [ix]);

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: 'Revisar' }} />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + spacing.xl },
        ]}
      >
        <SyncLine online={state.online} pending={state.pending} />
        <Text style={styles.lead}>
          Eliges un sitio o una caja y vas marcando lo que hay. El inventario no
          cambia hasta que cierras la revisión.
        </Text>

        {aMedias.length ? (
          <>
            <BlockTitle title="A medias" />
            {aMedias.map((r) => {
              const sitio = sitioDeRevision(r);
              const label = sitio && sitioRevisionLabel(ix, sitio);
              if (!sitio || !label) return null;
              const c = recuento(ix, r);
              return (
                <SitioRow
                  key={r.id}
                  icon="fact-check"
                  title={label}
                  sub={`${c.total - c.sinMarcar} de ${c.total} marcadas${r.by ? ` · empezó ${r.by}` : ''}`}
                  onPress={() => irA(sitio)}
                  styles={styles}
                />
              );
            })}
          </>
        ) : null}

        <BlockTitle title="Lugares" />
        {lugares.length ? (
          lugares.map(({ lugar: l, depth }) => (
            <SitioRow
              key={l.id}
              dot={colorDe(ix, l.id)}
              title={l.name}
              sub={resumenSitio(ix, { lugar: l.id })}
              depth={depth}
              onPress={() => irA({ lugar: l.id })}
              styles={styles}
            />
          ))
        ) : (
          <Text style={styles.meta}>Aún no hay lugares.</Text>
        )}

        {cajas.length ? (
          <>
            <BlockTitle title="Cajas" />
            {cajas.map((p) => (
              <SitioRow
                key={p.id}
                icon="work-outline"
                title={piezaName(ix, p)}
                sub={resumenSitio(ix, { dentro: p.id }, dondeAhora(ix, p))}
                onPress={() => irA({ dentro: p.id })}
                styles={styles}
              />
            ))}
          </>
        ) : null}
      </ScrollView>
    </View>
  );
}

function SitioRow({
  title,
  sub,
  dot,
  icon,
  depth = 0,
  onPress,
  styles,
}: {
  title: string;
  sub?: string;
  dot?: ReturnType<typeof colorDe>;
  icon?: Glyph;
  depth?: number;
  onPress: () => void;
  styles: Styles;
}) {
  const t = useTheme();
  return (
    <Pressable
      onPress={() => {
        h.tap();
        onPress();
      }}
      style={({ pressed }) => [
        styles.sitio,
        depth ? { marginLeft: depth * spacing.lg } : null,
        pressed && styles.pressed,
      ]}
      accessibilityRole="button"
      accessibilityLabel={`Revisar ${title}${sub ? `, ${sub}` : ''}`}
    >
      {icon ? (
        <MaterialIcons name={icon} size={22} color={t.textSecondary} />
      ) : (
        <View style={styles.dotBox}>
          <ZoneDot color={dot} size={14} />
        </View>
      )}
      <View style={styles.flex}>
        <Text style={styles.sitioTitle} numberOfLines={1}>
          {title}
        </Text>
        {sub ? (
          <Text style={styles.meta} numberOfLines={2}>
            {sub}
          </Text>
        ) : null}
      </View>
      <MaterialIcons name="chevron-right" size={22} color={t.textMuted} />
    </Pressable>
  );
}

// ─── Revisar un sitio ────────────────────────────────────────────────────────

const ordenRevision =
  (ix: Index) =>
  (a: Pieza, b: Pieza): number =>
    Number(!!b.caja) - Number(!!a.caja) ||
    (ix.ficha.get(a.f)?.name ?? '').localeCompare(
      ix.ficha.get(b.f)?.name ?? '',
      'es',
    ) ||
    (a.n ?? 0) - (b.n ?? 0);

function Revision({ sitio }: { sitio: SitioRevision }) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const insets = useSafeAreaInsets();
  const ix = useInventarioIndex();
  const state = useInventarioState();
  const actions = useInventarioActions();

  const label = sitioRevisionLabel(ix, sitio);
  const rev = abiertaDe(ix, sitio);
  const exp = useMemo(
    () => esperado(ix, sitio).sort(ordenRevision(ix)),
    // `sitio` llega nuevo en cada render: sus campos son la clave.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [ix, 'dentro' in sitio ? sitio.dentro : sitio.lugar],
  );
  const expIds = useMemo(() => new Set(exp.map((p) => p.id)), [exp]);
  const encontrados = useMemo(
    () =>
      Object.entries(rev?.m ?? {})
        .filter(([pid, m]) => m.s === 'aqui' && !expIds.has(pid))
        .map(([pid]) => ix.pieza.get(pid))
        .filter((p): p is Pieza => !!p),
    [rev, expIds, ix],
  );
  const c = rev
    ? recuento(ix, rev)
    : {
        total: exp.length,
        ok: 0,
        falta: 0,
        otro: 0,
        aqui: 0,
        sinMarcar: exp.length,
      };

  const [extra, setExtra] = useState<Extra>({});
  const { toast } = useToast();
  const [soloPendientes, setSoloPendientes] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [otroFor, setOtroFor] = useState<Pieza | null>(null);
  const [buscar, setBuscar] = useState(false);
  const [cierre, setCierre] = useState(false);
  // Lo que toca cuando la hoja de cierre acaba de irse (iOS: un Modal tras
  // otro).
  const [trasCierre, setTrasCierre] = useState<null | boolean>(null);

  const poner = (p: Pieza, m: Omit<Marca, 'at' | 'by'> | null) => {
    const id = actions.revisar(sitio);
    actions.marcar(id, p.id, m);
  };

  const tocar = (p: Pieza, s: 'ok' | 'falta') => {
    const now = rev?.m[p.id]?.s;
    if (now === s) {
      h.tap();
      poner(p, null);
      return;
    }
    if (s === 'ok') h.success();
    else h.toggle();
    poner(p, s === 'ok' ? { s, ...extra } : { s });
  };

  const onCode = (raw: string): ScanFeedback => {
    const p = porCodigo(ix, cleanScan(raw));
    if (!p) return { tone: 'error', text: 'No está en el inventario' };
    if (expIds.has(p.id)) {
      poner(p, { s: 'ok', ...extra });
      return { tone: 'ok', text: `✓ ${piezaName(ix, p)}` };
    }
    poner(p, { s: 'aqui', ...extra });
    return {
      tone: 'warn',
      text: `${piezaName(ix, p)}: ${estabaEn(ix, p).toLowerCase()}. Se trae aquí al cerrar`,
    };
  };

  /** Todo lo que queda, ✓: se mira la estantería y se apunta lo que falla. */
  const lodemasEsta = () => {
    const quedan = exp.filter((p) => !rev?.m[p.id]);
    if (!quedan.length) return;
    const id = actions.revisar(sitio);
    for (const p of quedan) actions.marcar(id, p.id, { s: 'ok', ...extra });
    setSoloPendientes(false);
    h.success();
    toast.show({
      label:
        quedan.length === 1
          ? '1 marcada como que está'
          : `${quedan.length} marcadas como que están`,
      variant: 'success',
      actionLabel: 'Deshacer',
      onActionPress: ({ hide }) => {
        hide();
        for (const p of quedan) actions.marcar(id, p.id, null);
      },
    });
  };

  const cerrarYa = (sinMarcarFalta: boolean) => {
    if (!rev) return;
    actions.cerrarRevision(rev.id, sinMarcarFalta);
    h.success();
    router.back();
  };

  const pedirCierre = () => {
    if (!rev) {
      router.back();
      return;
    }
    if (c.sinMarcar > 0) {
      h.select();
      setCierre(true);
      return;
    }
    void confirmAsync({
      title: '¿Cerrar la revisión?',
      message: resumen(c),
      confirmLabel: 'Cerrar',
    }).then((ok) => ok && cerrarYa(false));
  };

  if (!label) {
    return (
      <View style={[styles.screen, styles.center]}>
        <Stack.Screen options={{ title: 'Revisar' }} />
        <Text style={styles.meta}>Este sitio ya no existe.</Text>
      </View>
    );
  }

  const dot = 'lugar' in sitio ? colorDe(ix, sitio.lugar) : undefined;
  const hechas = c.total - c.sinMarcar;
  const todo = !!rev && c.total > 0 && c.sinMarcar === 0;
  // Al marcar la última, el filtro ya no tiene qué enseñar.
  const filtrando = soloPendientes && c.sinMarcar > 0;
  const lista = filtrando ? exp.filter((p) => !rev?.m[p.id]) : exp;

  return (
    <View style={styles.screen}>
      <Stack.Screen options={{ title: `Revisar ${label}` }} />
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[
          styles.content,
          { paddingBottom: BOTTOM_BAR_SPACE + insets.bottom + spacing.lg },
        ]}
      >
        <SyncLine online={state.online} pending={state.pending} />
        <View style={styles.head}>
          {dot ? <ZoneDot color={dot} size={14} /> : null}
          <Text style={styles.headTitle} numberOfLines={2}>
            {label}
          </Text>
          <Text style={styles.headN}>
            {hechas}/{c.total}
          </Text>
        </View>
        <Text style={styles.meta}>{resumen(c)}</Text>

        <View style={styles.extras}>
          <Text style={[styles.meta, styles.full]}>
            Al marcar ✓, apuntar también:
          </Text>
          {(
            [
              ['limpio', 'Limpio'],
              ['cintas', 'Cintas bien'],
              ['probado', 'Probado'],
            ] as const
          ).map(([k, txt]) => {
            const on = !!extra[k];
            return (
              <Pressable
                key={k}
                onPress={() => {
                  h.select();
                  setExtra((e) => {
                    const { [k]: _, ...rest } = e;
                    return on ? rest : { ...rest, [k]: true };
                  });
                }}
                style={[styles.chip, on && styles.chipOn]}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
              >
                {on ? (
                  <MaterialIcons name="check" size={16} color={t.accentText} />
                ) : null}
                <Text style={[styles.chipText, on && styles.chipTextOn]}>
                  {txt}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {hechas > 0 && c.sinMarcar > 0 ? (
          <Pressable
            onPress={() => {
              h.select();
              setSoloPendientes((v) => !v);
            }}
            style={[styles.chip, styles.filtro, filtrando && styles.chipOn]}
            accessibilityRole="switch"
            accessibilityState={{ checked: filtrando }}
          >
            <MaterialIcons
              name="filter-list"
              size={18}
              color={filtrando ? t.accentText : t.textSecondary}
            />
            <Text style={[styles.chipText, filtrando && styles.chipTextOn]}>
              Solo lo que queda por marcar
            </Text>
          </Pressable>
        ) : null}

        {exp.length ? (
          <View style={styles.list}>
            {lista.map((p) => (
              <PiezaRevision
                key={p.id}
                ix={ix}
                p={p}
                m={rev?.m[p.id]}
                onOk={() => tocar(p, 'ok')}
                onFalta={() => tocar(p, 'falta')}
                onOtro={() => {
                  h.select();
                  if (rev?.m[p.id]?.s === 'otro') poner(p, null);
                  else setOtroFor(p);
                }}
                styles={styles}
              />
            ))}
          </View>
        ) : (
          <Text style={styles.lead}>
            Aquí no se espera nada. Escanea o busca lo que encuentres.
          </Text>
        )}

        {c.sinMarcar > 1 ? (
          <Pressable
            onPress={lodemasEsta}
            style={({ pressed }) => [styles.demas, pressed && styles.pressed]}
            accessibilityRole="button"
          >
            <MaterialIcons name="done-all" size={22} color={t.success} />
            <Text style={[styles.rowTitle, styles.flex]}>
              {hechas
                ? `Lo demás está (${c.sinMarcar})`
                : `Está todo (${c.sinMarcar})`}
            </Text>
          </Pressable>
        ) : null}

        {encontrados.length ? (
          <>
            <BlockTitle title="No era de aquí: se trae al cerrar" />
            <View style={styles.list}>
              {encontrados.map((p) => (
                <View key={p.id} style={styles.found}>
                  <CatIcon cat={ix.ficha.get(p.f)?.cat ?? 'otros'} />
                  <View style={styles.flex}>
                    <Text style={styles.rowTitle} numberOfLines={1}>
                      {piezaName(ix, p)}
                    </Text>
                    <Text style={styles.meta} numberOfLines={1}>
                      {estabaEn(ix, p)}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => {
                      h.tap();
                      poner(p, null);
                    }}
                    style={styles.markBtn}
                    accessibilityRole="button"
                    accessibilityLabel={`Quitar ${piezaName(ix, p)}`}
                  >
                    <MaterialIcons name="close" size={22} color={t.textMuted} />
                  </Pressable>
                </View>
              ))}
            </View>
          </>
        ) : null}
      </ScrollView>

      <CodeScanner
        visible={scanning}
        continuous
        title={`Revisar ${label}`}
        subtitle="Cada código que pasa queda marcado"
        onCode={onCode}
        onClose={() => setScanning(false)}
      />

      <DestinoSheet
        visible={otroFor !== null}
        title="¿Dónde está?"
        excluding={otroFor ? [otroFor.id] : []}
        onClose={() => setOtroFor(null)}
        onPick={(d) => {
          const p = otroFor;
          setOtroFor(null);
          if (!p || !d) return;
          h.success();
          poner(p, { s: 'otro', ...d });
        }}
      />

      <BuscarSheet
        visible={buscar}
        ix={ix}
        excluir={expIds}
        onClose={() => setBuscar(false)}
        onPick={(p) => {
          h.success();
          poner(p, { s: 'aqui', ...extra });
          setBuscar(false);
        }}
      />

      <BottomSheet
        visible={cierre}
        onClose={() => setCierre(false)}
        onCloseComplete={() => {
          const v = trasCierre;
          setTrasCierre(null);
          if (v !== null) cerrarYa(v);
        }}
        title={`${c.sinMarcar === 1 ? 'Queda' : 'Quedan'} ${c.sinMarcar} sin marcar`}
      >
        <View style={styles.sheet}>
          <Text style={styles.meta}>{resumen(c)}</Text>
          <Pressable
            onPress={() => {
              setTrasCierre(true);
              setCierre(false);
            }}
            style={({ pressed }) => [styles.option, pressed && styles.pressed]}
            accessibilityRole="button"
          >
            <MaterialIcons name="search-off" size={22} color={t.danger} />
            <View style={styles.flex}>
              <Text style={styles.rowTitle}>Cerrar: no aparecen</Text>
              <Text style={styles.meta}>
                Lo no marcado se apunta como «no aparece».
              </Text>
            </View>
          </Pressable>
          <Pressable
            onPress={() => {
              setTrasCierre(false);
              setCierre(false);
            }}
            style={({ pressed }) => [styles.option, pressed && styles.pressed]}
            accessibilityRole="button"
          >
            <MaterialIcons name="done-all" size={22} color={t.textSecondary} />
            <View style={styles.flex}>
              <Text style={styles.rowTitle}>Cerrar y dejarlo como estaba</Text>
              <Text style={styles.meta}>
                Solo cuenta lo marcado; lo demás no se toca.
              </Text>
            </View>
          </Pressable>
          <Pressable
            onPress={() => setCierre(false)}
            style={({ pressed }) => [styles.option, pressed && styles.pressed]}
            accessibilityRole="button"
          >
            <MaterialIcons name="undo" size={22} color={t.textSecondary} />
            <Text style={[styles.rowTitle, styles.flex]}>Seguir revisando</Text>
          </Pressable>
        </View>
      </BottomSheet>

      <BottomBar
        items={[
          {
            key: 'scan',
            icon: 'qr-code-scanner',
            label: 'Escanear',
            // Todo marcado: lo que toca es cerrar.
            primary: !todo,
            showLabel: true,
            live: true,
            onPress: () => {
              h.select();
              setScanning(true);
            },
          },
          {
            key: 'mas',
            icon: 'playlist-add',
            label: 'Hay algo más (buscar)',
            live: true,
            onPress: () => {
              h.select();
              setBuscar(true);
            },
          },
          {
            key: 'cerrar',
            icon: 'done-all',
            label: rev ? 'Cerrar' : 'Salir',
            primary: todo,
            showLabel: true,
            live: true,
            onPress: pedirCierre,
          },
        ]}
      />
    </View>
  );
}

/** «Estaba en Salón › Cabina», «Estaba sin sitio». */
function estabaEn(ix: Index, p: Pieza): string {
  const d = dondeAhora(ix, p);
  if (d === 'Sin sitio') return 'Estaba sin sitio';
  return d.startsWith('En ')
    ? `Estaba ${d.charAt(0).toLowerCase()}${d.slice(1)}`
    : `Estaba en ${d}`;
}

function resumen(c: ReturnType<typeof recuento>): string {
  const parts = [
    c.total ? `${c.ok} ${c.ok === 1 ? 'está' : 'están'}` : '',
    c.falta ? `${c.falta} no ${c.falta === 1 ? 'aparece' : 'aparecen'}` : '',
    c.otro ? `${c.otro} en otro sitio` : '',
    c.aqui ? `${c.aqui} no ${c.aqui === 1 ? 'era' : 'eran'} de aquí` : '',
    c.sinMarcar ? `${c.sinMarcar} sin marcar` : '',
  ];
  return parts.filter(Boolean).join(' · ');
}

function PiezaRevision({
  ix,
  p,
  m,
  onOk,
  onFalta,
  onOtro,
  styles,
}: {
  ix: Index;
  p: Pieza;
  m?: Marca;
  onOk: () => void;
  onFalta: () => void;
  onOtro: () => void;
  styles: Styles;
}) {
  const t = useTheme();
  const { width } = useWindowDimensions();
  const f = ix.ficha.get(p.f);
  const name = piezaName(ix, p);
  const contenido = p.caja ? (ix.dentroDe.get(p.id)?.length ?? 0) : 0;
  const destino =
    m?.s === 'otro'
      ? m.dentro
        ? piezaName(ix, ix.pieza.get(m.dentro) ?? p)
        : lugarLabel(ix, m.lugar)
      : undefined;
  const sub = [
    p.qty > 1 ? `×${p.qty}` : '',
    p.alias && f ? f.name : '',
    p.code ?? '',
    contenido ? `${contenido} dentro` : '',
  ]
    .filter(Boolean)
    .join(' · ');
  const s = m?.s;
  return (
    <View style={[styles.row, s === 'falta' && styles.rowFalta]}>
      <Pressable
        onPress={() => {
          h.tap();
          if (p.caja) openCantoral('Revisar', { dentro: p.id });
          else openCantoral('Ficha', { id: p.f, pieza: p.id });
        }}
        style={({ pressed }) => [styles.rowMain, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel={`${name}${sub ? `, ${sub}` : ''}. ${p.caja ? 'Revisar lo de dentro' : 'Abrir su ficha'}`}
      >
        {/* En el móvil, ese ancho es para el nombre. */}
        {width >= 600 ? (
          <CatIcon cat={f?.cat ?? 'otros'} dim={s === 'falta'} />
        ) : null}
        <View style={styles.flex}>
          <Text style={styles.rowTitle} numberOfLines={3}>
            {name}
          </Text>
          {destino ? (
            <Text style={styles.otro} numberOfLines={1}>
              ↪ {destino}
            </Text>
          ) : sub ? (
            <Text style={styles.meta} numberOfLines={1}>
              {sub}
            </Text>
          ) : null}
          {p.st !== 'bien' && p.st !== 'nuevo' ? (
            <EstadoTag st={p.st} small />
          ) : null}
        </View>
      </Pressable>
      <MarkBtn
        icon="check"
        on={s === 'ok' || s === 'aqui'}
        color={t.success}
        label={`${name}: está`}
        onPress={onOk}
        styles={styles}
      />
      <MarkBtn
        icon="close"
        on={s === 'falta'}
        color={t.danger}
        label={`${name}: no aparece`}
        onPress={onFalta}
        styles={styles}
      />
      <MarkBtn
        icon="subdirectory-arrow-right"
        on={s === 'otro'}
        color={t.accentText}
        label={`${name}: está en otro sitio`}
        onPress={onOtro}
        styles={styles}
      />
    </View>
  );
}

function MarkBtn({
  icon,
  on,
  color,
  label,
  onPress,
  styles,
}: {
  icon: Glyph;
  on: boolean;
  color: string;
  label: string;
  onPress: () => void;
  styles: Styles;
}) {
  const t = useTheme();
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.markBtn,
        on && [styles.markOn, { borderColor: color }],
        pressed && styles.pressed,
      ]}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      accessibilityLabel={label}
    >
      <MaterialIcons name={icon} size={24} color={on ? color : t.textMuted} />
    </Pressable>
  );
}

const MARK = 52;

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.background },
    center: { alignItems: 'center', justifyContent: 'center' },
    content: {
      padding: spacing.md,
      gap: spacing.sm,
      width: '100%',
      maxWidth: 720,
      alignSelf: 'center',
    },
    flex: { flex: 1 },
    full: { width: '100%' },
    pressed: { opacity: 0.7 },
    lead: { ...typography.body, color: t.textSecondary },
    meta: { ...typography.caption, color: t.textSecondary },
    sitio: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      backgroundColor: t.card,
      borderRadius: radii.lg,
      paddingHorizontal: spacing.md,
      minHeight: TouchTarget.live,
    },
    dotBox: { width: 22, alignItems: 'center' },
    sitioTitle: { ...typography.title, color: t.text },
    head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    headTitle: { ...typography.h2, color: t.text, flex: 1 },
    headN: {
      ...typography.h3,
      color: t.textSecondary,
      fontVariant: ['tabular-nums'],
    },
    extras: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: spacing.xs,
    },
    chip: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      backgroundColor: t.cardRaised,
      borderRadius: radii.pillFull,
      paddingHorizontal: spacing.md,
      minHeight: TouchTarget.min,
    },
    filtro: { alignSelf: 'flex-start' },
    demas: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      backgroundColor: t.card,
      borderRadius: radii.lg,
      paddingHorizontal: spacing.md,
      minHeight: TouchTarget.live,
    },
    chipOn: { backgroundColor: t.accentSoft },
    chipText: { ...typography.subhead, color: t.textSecondary },
    chipTextOn: { color: t.accentText },
    list: {
      backgroundColor: t.card,
      borderRadius: radii.lg,
      overflow: 'hidden',
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.xs,
      paddingRight: spacing.xs,
      minHeight: TouchTarget.live + spacing.sm,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: t.separator,
    },
    rowFalta: { backgroundColor: t.backgroundSunken },
    rowMain: {
      flex: 1,
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingLeft: spacing.md,
      paddingVertical: spacing.xs,
      minHeight: TouchTarget.live,
    },
    rowTitle: { ...typography.title, color: t.text },
    otro: { ...typography.caption, color: t.accentText },
    markBtn: {
      width: MARK,
      height: TouchTarget.live,
      borderRadius: radii.md,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 2,
      borderColor: 'transparent',
    },
    markOn: { backgroundColor: t.cardRaised },
    found: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      paddingLeft: spacing.sm,
      paddingRight: spacing.xs,
      minHeight: TouchTarget.live + spacing.sm,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: t.separator,
    },
    sheet: { gap: spacing.sm, paddingBottom: spacing.md },
    option: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      minHeight: TouchTarget.live,
      paddingVertical: spacing.xs,
    },
  });
