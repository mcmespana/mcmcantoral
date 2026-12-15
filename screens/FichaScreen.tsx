/**
 * Una ficha del inventario (`13-inventario-tecnico.md` §5.4): qué es (foto,
 * marca, modelo, campos, enlaces) y **dónde están sus piezas**, agrupadas
 * por sitio, cada una con su número o mote, su código, su estado y de quién
 * es. Tocar una pieza = su hoja. Si es una caja, lo que lleva dentro.
 *
 * Barra: «Añadir más» · «Etiquetar» · «Editar» · «Más» (mover todo, estado
 * de todo, pegatinas QR). De la hoja de una pieza a «¿Dónde va?» o a la
 * cámara se encadena: se cierra una y se abre la otra al terminar
 * (`design.md` §5; iOS no apila dos `Modal`).
 *
 * Códigos (F3):
 * - `?pieza=` abre la hoja de esa pieza al llegar (desde el escáner).
 * - `?asignar=CÓDIGO`: un código desconocido que se quiere poner a una de
 *   estas piezas; tocar una se lo pone (de un lote se separa una unidad).
 * - «Etiquetar»: la cámara en ráfaga; cada etiqueta va a la siguiente
 *   unidad sin código.
 */
import React, { useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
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
import ContextMenuSheet from '@/components/ContextMenuSheet';
import CodeScanner, {
  type ScanFeedback,
} from '@/components/inventario/CodeScanner';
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
  estadoLabel,
  inventarioStore,
  lugarDe,
  piezaName,
  sinEtiqueta,
  specsLine,
  totalFicha,
  type Index,
  type Pieza,
  type ZoneColor,
} from '@/services/inventario';
import { FORMATOS, pegatinasHtml } from '@/services/inventario/pegatinas';
import {
  PopupBlockedError,
  imprimirPegatinas,
} from '@/services/inventario/imprimir';
import { confirmAsync } from '@/utils/confirmDialog';
import { openCantoral } from '@/utils/cantoralNavigation';
import { logger } from '@/utils/logger';
import { h } from '@/utils/haptics';

export default function FichaScreen() {
  const { id, pieza, asignar } = useLocalSearchParams<{
    id?: string;
    pieza?: string;
    asignar?: string;
  }>();
  return (
    <TechGate>
      {id ? (
        <FichaBody id={id} piezaParam={pieza} asignar={asignar?.trim()} />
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

type Aviso = { tone: 'ok' | 'warn' | 'error'; text: string };

function FichaBody({
  id,
  piezaParam,
  asignar,
}: {
  id: string;
  /** Abrir la hoja de esta pieza al llegar. */
  piezaParam?: string;
  /** Un código para ponérselo a la pieza que se toque. */
  asignar?: string;
}) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const insets = useSafeAreaInsets();
  const state = useInventarioState();
  const ix = useInventarioIndex();
  const actions = useInventarioActions();
  const ficha = ix.ficha.get(id);
  const piezas = useMemo(() => ix.deFicha.get(id) ?? [], [ix, id]);

  const [piezaSheet, setPiezaSheet] = useState<string | null>(
    piezaParam ?? null,
  );
  // Si cambia `?pieza=` con la pantalla ya abierta, se abre esa.
  const [lastPiezaParam, setLastPiezaParam] = useState(piezaParam);
  if (piezaParam !== lastPiezaParam) {
    setLastPiezaParam(piezaParam);
    if (piezaParam) setPiezaSheet(piezaParam);
  }
  const [moving, setMoving] = useState<string[] | null>(null);
  const [fichaSheet, setFichaSheet] = useState(false);
  const [estadoSheet, setEstadoSheet] = useState(false);
  const [menu, setMenu] = useState(false);
  const [formatos, setFormatos] = useState(false);
  const [aviso, setAviso] = useState<Aviso | null>(null);
  // La cámara: en ráfaga para etiquetar, o una vez para el código de una
  // pieza (con su hoja cerrada mientras tanto).
  const [scanOpen, setScanOpen] = useState(false);
  const [scanMode, setScanMode] = useState<'etiquetar' | 'pieza'>('etiquetar');
  const [scanned, setScanned] = useState<string | undefined>(undefined);
  // De la hoja de una pieza a «¿Dónde va?»: se abre al cerrarse la primera.
  const pendingMove = useRef<string[] | null>(null);
  // De la hoja de una pieza a la cámara, y vuelta a la hoja.
  const pendingScan = useRef<string | null>(null);
  const resumePieza = useRef<string | null>(null);

  const title = ficha?.name ?? 'Material';
  const screenOptions = <Stack.Screen options={{ title }} />;

  if (!ficha) {
    return (
      <View style={[styles.screen, styles.center]}>
        {screenOptions}
        {state.loaded ? (
          <EmptyState
            icon="inventory-2"
            title="Este material ya no está"
            subtitle="Lo han borrado del inventario (quizá desde otro móvil)."
          />
        ) : (
          <ActivityIndicator
            color={t.textSecondary}
            accessibilityLabel="Cargando"
          />
        )}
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

  const quedan = sinEtiqueta(ix, id);
  const sueltas = piezas.filter((p) => p.qty === 1 && p.st !== 'baja');
  const lotes = piezas.filter((p) => p.qty > 1 && p.st !== 'baja').length;

  const etiquetar = (code: string): ScanFeedback => {
    // Las hápticas las pone el escáner.
    const r = actions.etiquetarFicha(id, code);
    if (r.taken) {
      return { tone: 'warn', text: `Ya es de ${piezaName(ix, r.taken)}` };
    }
    if (r.done)
      return { tone: 'ok', text: 'Ya está todo etiquetado', close: true };
    // El índice de después (el de este render es el de antes).
    const now = inventarioStore.index();
    const p = r.piezaId ? now.pieza.get(r.piezaId) : undefined;
    const text = `${code} → ${p ? piezaName(now, p) : ficha.name}`;
    return sinEtiqueta(now, id) === 0
      ? { tone: 'ok', text: `${text}. Ya está todo etiquetado`, close: true }
      : { tone: 'ok', text };
  };

  const asignarA = (p: Pieza) => {
    if (!asignar) return;
    const r = actions.etiquetarPieza(p.id, asignar);
    if (r.taken) {
      h.error();
      setAviso({
        tone: 'warn',
        text: `Ese código ya es de ${piezaName(ix, r.taken)}`,
      });
      return;
    }
    const now = inventarioStore.index();
    const done = r.piezaId ? now.pieza.get(r.piezaId) : undefined;
    h.success();
    setAviso({
      tone: 'ok',
      text: `${asignar} → ${done ? piezaName(now, done) : ficha.name}`,
    });
    router.setParams({ asignar: undefined });
  };

  const imprimir = async (formato: (typeof FORMATOS)[number]['id']) => {
    if (!sueltas.length) return;
    const nuevos = sueltas.filter((p) => !p.code).length;
    const ok = await confirmAsync({
      title: `¿Imprimir ${sueltas.length} ${
        sueltas.length === 1 ? 'pegatina' : 'pegatinas'
      }?`,
      message: [
        nuevos
          ? `${nuevos} ${nuevos === 1 ? 'recibe' : 'reciben'} un código MCM nuevo; las que ya tienen código salen con el suyo.`
          : 'Salen con el código que ya llevan.',
        lotes
          ? `Los lotes (${lotes}) no llevan pegatina: etiquétalos antes para separarlos.`
          : '',
      ]
        .filter(Boolean)
        .join(' '),
      confirmLabel: 'Imprimir',
    });
    if (!ok) return;
    try {
      const { pegatinas } = actions.ponerQR(sueltas.map((p) => p.id));
      const html = await pegatinasHtml(pegatinas, formato);
      await imprimirPegatinas(html, `Pegatinas ${ficha.name}`);
      h.success();
    } catch (e) {
      logger.warn('[inventario] no se pudieron imprimir las pegatinas', e);
      h.error();
      setAviso({
        tone: 'error',
        text:
          e instanceof PopupBlockedError
            ? 'El navegador ha bloqueado la ventana de imprimir: permite las ventanas emergentes de esta página y vuelve a probar'
            : 'No se pudieron preparar las pegatinas',
      });
    }
  };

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
            if (asignar) asignarA(p);
            else setPiezaSheet(p.id);
          }}
          accessibilityRole="button"
          accessibilityLabel={[
            lote ? `Lote de ${p.qty}` : label,
            p.code ? `código ${p.code}` : '',
            p.st !== 'bien' ? estadoLabel(p.st) : '',
            dueno ? `de ${dueno}` : '',
            fuera ? `${fuera} fuera` : '',
          ]
            .filter(Boolean)
            .join(', ')}
          accessibilityHint={
            asignar
              ? `Le pone el código ${asignar}`
              : 'Abre la pieza para cambiarla'
          }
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
              style={({ pressed }) => [
                styles.contentRow,
                styles.addRow,
                pressed && { backgroundColor: t.accentSoft },
              ]}
            >
              <MaterialIcons name="add" size={20} color={t.accentText} />
              <Text style={styles.link}>Meter algo aquí</Text>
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

        {asignar ? (
          <View style={styles.banner} accessibilityLiveRegion="polite">
            <MaterialIcons name="qr-code" size={22} color={t.accentText} />
            <Text style={[styles.flex, styles.bannerText]}>
              Toca la pieza que lleva «{asignar}»
            </Text>
            <Pressable
              onPress={() => router.setParams({ asignar: undefined })}
              accessibilityRole="button"
              hitSlop={spacing.xs}
              style={styles.bannerBtn}
            >
              <Text style={styles.link}>Cancelar</Text>
            </Pressable>
          </View>
        ) : null}
        {aviso ? (
          <Text
            style={[
              styles.aviso,
              {
                color:
                  aviso.tone === 'ok'
                    ? t.success
                    : aviso.tone === 'warn'
                      ? t.accentText
                      : t.danger,
              },
            ]}
            accessibilityLiveRegion="polite"
          >
            {aviso.text}
          </Text>
        ) : null}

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
                <ZoneDot color={s.color} reserve />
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
          ...(quedan
            ? [
                {
                  key: 'label',
                  icon: 'qr-code-scanner' as const,
                  label: `Etiquetar (quedan ${quedan})`,
                  live: true,
                  onPress: () => {
                    setAviso(null);
                    setScanMode('etiquetar');
                    setScanOpen(true);
                  },
                },
              ]
            : []),
          {
            key: 'edit',
            icon: 'edit',
            label: 'Editar la ficha',
            live: true,
            onPress: () => setFichaSheet(true),
          },
          {
            key: 'more',
            icon: 'more-horiz',
            label: 'Más',
            live: true,
            onPress: () => setMenu(true),
          },
        ]}
      />

      <ContextMenuSheet
        visible={menu}
        onClose={() => setMenu(false)}
        title={ficha.name}
        actions={[
          // Una caja se revisa por dentro (F5).
          ...piezas
            .filter((p) => p.caja && p.st !== 'baja')
            .slice(0, 3)
            .map((p) => ({
              key: `rev-${p.id}`,
              label: `Revisar lo de dentro de ${piezaName(ix, p)}`,
              icon: 'fact-check' as const,
              onPress: () => openCantoral('Revisar', { dentro: p.id }),
            })),
          {
            key: 'move',
            label: 'Mover todo',
            icon: 'drive-file-move',
            disabled: !piezas.length,
            onPress: () => setMoving(allIds),
          },
          {
            key: 'state',
            label: 'Estado de todo',
            icon: 'build',
            disabled: !piezas.length,
            onPress: () => setEstadoSheet(true),
          },
          {
            key: 'qr',
            label: sueltas.length
              ? `Pegatinas QR (${sueltas.length})`
              : 'Pegatinas QR (separa antes el lote)',
            icon: 'qr-code-2',
            disabled: !sueltas.length,
            onPress: () => setFormatos(true),
          },
        ]}
      />
      <ContextMenuSheet
        visible={formatos}
        onClose={() => setFormatos(false)}
        title="¿Qué hoja de pegatinas?"
        actions={FORMATOS.map((f) => ({
          key: f.id,
          label: `${f.label} · ${f.detalle}`,
          icon: 'print' as const,
          onPress: () => void imprimir(f.id),
        }))}
      />
      <CodeScanner
        visible={scanOpen}
        title={
          scanMode === 'etiquetar'
            ? `Etiquetar ${ficha.name}`
            : 'Escanea su etiqueta'
        }
        subtitle={
          scanMode === 'etiquetar'
            ? quedan
              ? `Quedan ${quedan} sin etiqueta`
              : 'Ya está todo etiquetado'
            : undefined
        }
        continuous={scanMode === 'etiquetar'}
        onCode={(code) => {
          if (scanMode === 'etiquetar') return etiquetar(code);
          // El escáner enseña el «ok» y se cierra solo (`onClose`).
          setScanned(code);
          return { tone: 'ok', text: code, close: true };
        }}
        onClose={() => setScanOpen(false)}
        onDismissed={() => {
          const back = resumePieza.current;
          resumePieza.current = null;
          if (back) setPiezaSheet(back);
        }}
      />

      <PiezaSheet
        visible={!!piezaSheet}
        piezaId={piezaSheet ?? undefined}
        scanned={scanned}
        onClose={() => {
          setScanned(undefined);
          setPiezaSheet(null);
        }}
        onCloseComplete={() => {
          const next = pendingMove.current;
          pendingMove.current = null;
          if (next) setMoving(next);
          const scan = pendingScan.current;
          pendingScan.current = null;
          if (scan) {
            resumePieza.current = scan;
            setScanMode('pieza');
            setScanOpen(true);
          }
        }}
        onMove={(pid) => {
          pendingMove.current = [pid];
          setPiezaSheet(null);
        }}
        onScan={() => {
          pendingScan.current = piezaSheet;
          setScanned(undefined);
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
    center: { alignItems: 'center', justifyContent: 'center' },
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
    addRow: { gap: spacing.xs },
    link: { ...typography.button, color: t.accentText },
    banner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      backgroundColor: t.accentSoft,
      borderRadius: radii.lg,
      paddingHorizontal: spacing.md,
      minHeight: TouchTarget.live,
    },
    bannerText: { ...typography.body, color: t.text, fontWeight: '600' },
    bannerBtn: {
      minHeight: TouchTarget.min,
      justifyContent: 'center',
    },
    aviso: { ...typography.subhead, fontWeight: '600' },
  });
