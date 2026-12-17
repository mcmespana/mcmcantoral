/**
 * Un mapeo de direcciones (`docs/planes/fork-cantoral/14-mapeo-de-direcciones.md`):
 * el contrato entre el escenario y la mesa, canal a canal, con su estado
 * (por conectar → conectado → probado, o falla) en tiempo real para todo el
 * equipo.
 *
 * Tres miradas sobre lo mismo (barra de abajo):
 * - **Todo**: el recorrido de cada canal, micro → caja → mesa → fader.
 * - **Mesa**: los bancos de faders de cuatro en cuatro (en iPad, como tiras
 *   de mesa), los DCA con lo que llevan y las tablas de la mesa.
 * - **Escenario**: por caja (QU-PAC, manguera…) y su canal; lo que va
 *   directo a la mesa y las salidas, aparte.
 * Y además: **Revisar** (lo que no cuadra, de la app y de la IA, con su
 * arreglo), la **prueba de línea**, el **material** y las **incidencias**.
 *
 * Buscar «2» encuentra el canal 2 de todo (D2, IP2, F2…): «¿dónde está el
 * cable 2?». En iPad horizontal y escritorio, el detalle va en un panel a la
 * derecha; en el móvil, en una hoja.
 */
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  Linking,
  useWindowDimensions,
} from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import TechGate from '@/components/montaje/KeyPrompt';
import BottomBar, {
  BOTTOM_BAR_SPACE,
  type BottomBarItem,
} from '@/components/ui/BottomBar';
import BottomSheet from '@/components/BottomSheet';
import SheetScrollView from '@/components/sheet/sheetScroll';
import ContextMenuSheet, {
  type ContextMenuAction,
} from '@/components/ContextMenuSheet';
import EmptyState from '@/components/ui/EmptyState';
import { MaterialIcons } from '@/components/ui/icons';
import CanalCard, { type Vista } from '@/components/mapeo/CanalCard';
import MapeoCabecera from '@/components/mapeo/MapeoCabecera';
import PonerCampoSheet from '@/components/mapeo/PonerCampoSheet';
import TablaView from '@/components/mapeo/TablaView';
import {
  barraPrueba,
  barraSeleccion,
  barraVistas,
  type VistaMapeo,
} from '@/components/mapeo/mapeoBarra';
import CanalDetalle, { MOTIVOS_FALLA } from '@/components/mapeo/CanalDetalle';
import IaBanner from '@/components/mapeo/IaBanner';
import RevisionView from '@/components/mapeo/RevisionView';
import MaterialMapeo from '@/components/mapeo/MaterialMapeo';
import NotasView from '@/components/mapeo/NotasView';
import PruebaLinea from '@/components/mapeo/PruebaLinea';
import ImportarMapeoSheet from '@/components/mapeo/ImportarMapeoSheet';
import MapeoFormSheet from '@/components/mapeo/MapeoFormSheet';
import { VistaEscenario, VistaMesa } from '@/components/mapeo/MapeoBloques';
import { useNow } from '@/hooks/useNow';
import { useTheme } from '@/hooks/useTheme';
import { useMapeo, useMapeos } from '@/hooks/useMapeos';
import { useMontajes } from '@/hooks/useMontajes';
import {
  deCanal,
  estadoDe,
  iaEstado,
  iaNuevos,
  marcaDe,
  medioDe,
  pendientes,
  progreso,
  revisar,
  seccionesPorId,
  seguibles,
  siguiente,
  type Canal,
  type Hallazgo,
  type Seccion,
} from '@/services/mapeo';
import {
  buscar,
  colaPrueba,
  dcas,
  pasaFiltro,
  type DcaInfo,
  type Filtro,
} from '@/services/mapeo/vistas';
import { TouchTarget } from '@/constants/theme';
import { radii } from '@/constants/uiStyles';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { confirmAsync } from '@/utils/confirmDialog';
import { openCantoral } from '@/utils/cantoralNavigation';
import { h } from '@/utils/haptics';

type Seccion_ = VistaMapeo;

const TITULOS: Partial<Record<Seccion_, string>> = {
  material: 'Material',
  notas: 'Incidencias y notas',
  prueba: 'Prueba de línea',
};

/** Ancho del panel de detalle en iPad horizontal y escritorio. */
const PANEL = 400;

export default function MapeoScreen() {
  const { id, vista } = useLocalSearchParams<{ id?: string; vista?: string }>();
  return (
    <TechGate>
      {id ? (
        <MapeoBody
          id={id}
          inicial={vista === 'revisar' ? 'revisar' : undefined}
        />
      ) : (
        <EmptyState icon="cable" title="Falta el mapeo" />
      )}
    </TechGate>
  );
}

function MapeoBody({ id, inicial }: { id: string; inicial?: Seccion_ }) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { mapeo, meta, actions, online, pending, ready } = useMapeo(id);
  const list = useMapeos();
  const montajes = useMontajes();
  const montajesEvento = montajes.active.filter((m) => m.kind !== 'fija');

  const [vista, setVista] = useState<Seccion_>(inicial ?? 'todo');
  const [filtro, setFiltro] = useState<Filtro>('todo');
  const [query, setQuery] = useState('');
  const [sel, setSel] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [form, setForm] = useState<'edit' | 'dup' | null>(null);
  const [saltados, setSaltados] = useState<Set<string>>(new Set());
  const [fallaOpen, setFallaOpen] = useState<string | null>(null);
  /** El lápiz: todo se ve igual, pero todo se puede cambiar. */
  const [editando, setEditando] = useState(false);
  /** Seleccionando varios canales (null: no). */
  const [selec, setSelec] = useState<Set<string> | null>(null);
  const [comoTabla, setComoTabla] = useState(false);
  const [campoOpen, setCampoOpen] = useState(false);

  const panel = width >= 1024;
  const contentW = Math.min(panel ? width - PANEL : width, 1400);
  const strips = contentW >= 640;
  const dosCol = contentW >= 900;
  const wide = width >= 420;

  // Lo que se calcula del mapeo (puro; se rehace al cambiar).
  const calc = useMemo(() => {
    if (!mapeo) return null;
    const app = revisar(mapeo);
    const todosHz: Hallazgo[] = [...app, ...(mapeo.ia?.items ?? [])];
    const pend = pendientes(mapeo, app);
    const resueltos = todosHz.filter((x) => {
      const s = marcaDe(mapeo, x)?.s;
      return s === 'arreglado' || s === 'ignorado';
    });
    const ideas = pend.filter((x) => x.nivel === 'mejora').length;
    const iaIds = new Set(iaNuevos(mapeo, app).map((x) => x.id));
    return {
      sec: seccionesPorId(mapeo),
      pend,
      ideas,
      malos: pend.length - ideas,
      resueltos,
      todosHz,
      prog: progreso(mapeo),
      dcas: dcas(mapeo),
      /** Lo de la IA que se enseña (lo que repite a la app, no). */
      iaVistos: iaIds.size,
    };
  }, [mapeo]);
  // Para ver si una petición a la IA se ha quedado colgada.
  const now = useNow(mapeo?.ia?.estado === 'pidiendo', 15_000);

  const bottomSpace =
    BOTTOM_BAR_SPACE +
    (TouchTarget.live - TouchTarget.min) +
    insets.bottom +
    spacing.lg;

  const title = meta?.title ?? 'Mapeo';
  const screenOptions = (
    <Stack.Screen
      options={{
        title: selec
          ? `${selec.size} elegido${selec.size === 1 ? '' : 's'}`
          : (TITULOS[vista] ?? title),
        headerRight:
          mapeo && vista !== 'prueba'
            ? () => (
                <Pressable
                  onPress={() => {
                    h.toggle();
                    setEditando((v) => !v);
                  }}
                  hitSlop={spacing.sm}
                  accessibilityRole="button"
                  accessibilityState={{ selected: editando }}
                  accessibilityLabel={
                    editando ? 'Terminar de editar' : 'Editar el mapeo'
                  }
                  style={[styles.lapiz, editando && styles.lapizOn]}
                >
                  <MaterialIcons
                    name={editando ? 'check' : 'edit'}
                    size={22}
                    color={editando ? t.background : t.accentText}
                  />
                </Pressable>
              )
            : undefined,
      }}
    />
  );

  if (!mapeo || !calc) {
    const gone = ready && online && !meta;
    return (
      <View style={styles.center}>
        {screenOptions}
        {gone ? (
          <EmptyState
            icon="cable"
            title="Este mapeo ya no está"
            subtitle="Lo ha borrado alguien del equipo."
          />
        ) : ready && !online ? (
          <EmptyState
            icon="cloud-off"
            title="Sin conexión"
            subtitle="Este mapeo aún no está guardado en este móvil. Se abre en cuanto haya conexión."
          />
        ) : (
          <ActivityIndicator color={t.accentText} />
        )}
      </View>
    );
  }

  const { sec, prog } = calc;
  const hzDe = (cid: string) => deCanal(calc.pend, cid);
  const dcaDe = (c: Canal): DcaInfo | undefined => {
    const n = /^dca\s*(\d+)/i.exec(c.origen)?.[1];
    return n ? calc.dcas.find((d) => d.n === Number(n)) : undefined;
  };
  const iaPidiendo = iaEstado(mapeo.ia, now) === 'pidiendo';

  const abrir = (cid: string) => {
    h.tap();
    setSel(cid);
  };
  const elegir = (cid: string) =>
    setSelec((prev) => {
      const next = new Set(prev ?? []);
      if (next.has(cid)) next.delete(cid);
      else next.add(cid);
      return next;
    });
  const empezarSeleccion = (cid?: string) => {
    h.menuOpen();
    setSel(null);
    setSelec(new Set(cid ? [cid] : []));
  };
  const irACanal = (cid: string) => {
    setQuery('');
    setSel(cid);
    if (vista === 'revisar' || vista === 'material' || vista === 'notas') {
      if (!panel) return;
    }
  };
  /** El filtro (las cifras de la cabecera); lo elegido que ya no se ve, fuera. */
  const cambiarFiltro = (f: Filtro) => {
    setFiltro(f);
    setSelec((prev) =>
      prev
        ? new Set(
            mapeo.canales
              .filter((c) => prev.has(c.id) && pasaFiltro(mapeo, c, f))
              .map((c) => c.id),
          )
        : prev,
    );
  };
  const avanzar = (c: Canal) => {
    const next = siguiente(estadoDe(mapeo, c.id));
    if (next) actions.marcar(c.id, next);
    else setSel(c.id);
  };
  const go = (v: Seccion_) => {
    h.navigate();
    if (v !== 'todo' && v !== 'mesa' && v !== 'escenario') setSelec(null);
    setQuery('');
    setVista(v);
  };
  // En la prueba de línea, lo que falla se aparta (vuelve con «Repetir»):
  // si no, el mismo canal se quedaría delante para siempre.
  const pasarDeLargo = (cid: string) => {
    if (vista === 'prueba') setSaltados((x) => new Set(x).add(cid));
  };
  const pedirIa = () => {
    if (!online) return;
    h.tap();
    actions.revisarConIa();
  };

  const card = (
    c: Canal,
    v: Vista,
    strip?: boolean,
    s: Seccion | undefined = sec.get(c.s),
  ) =>
    s ? (
      <CanalCard
        key={c.id}
        c={c}
        sec={s}
        vista={v}
        estado={estadoDe(mapeo, c.id)}
        marca={mapeo.estado[c.id]}
        medio={medioDe(mapeo, c).medio}
        hallazgos={hzDe(c.id)}
        dcaCount={dcaDe(c)?.canales.length}
        strip={strip}
        selected={sel === c.id}
        checked={selec ? selec.has(c.id) : undefined}
        onPress={() => (selec ? elegir(c.id) : abrir(c.id))}
        onEstado={() => (selec ? elegir(c.id) : avanzar(c))}
        onOpciones={() => (selec ? elegir(c.id) : empezarSeleccion(c.id))}
      />
    ) : null;

  const grid = (cs: Canal[], v: Vista) =>
    dosCol ? (
      <View style={styles.grid2}>
        {cs.map((c) => (
          <View key={c.id} style={styles.cell2}>
            {card(c, v)}
          </View>
        ))}
      </View>
    ) : (
      <View style={styles.list}>{cs.map((c) => card(c, v))}</View>
    );

  // ── Cabecera: dónde, cómo va, lo que no cuadra y la IA ────────────────────
  const header = (
    <MapeoCabecera
      meta={meta}
      prog={prog}
      online={online}
      pending={pending}
      editando={editando}
      filtro={filtro}
      onFiltro={cambiarFiltro}
      onDatos={() => setForm('edit')}
      onListo={() => setEditando(false)}
    />
  );

  const buscador = (
    <View style={styles.search}>
      <MaterialIcons name="search" size={20} color={t.textMuted} />
      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder="Buscar canal, D2, nombre…"
        placeholderTextColor={t.textMuted}
        style={styles.searchInput}
        autoCorrect={false}
        autoCapitalize="none"
        clearButtonMode="while-editing"
        returnKeyType="search"
        accessibilityLabel="Buscar un canal"
      />
      {query ? (
        <Pressable
          onPress={() => setQuery('')}
          hitSlop={spacing.sm}
          accessibilityRole="button"
          accessibilityLabel="Borrar la búsqueda"
        >
          <MaterialIcons name="close" size={20} color={t.textSecondary} />
        </Pressable>
      ) : vista === 'todo' ? (
        // Tarjetas o tabla (como el documento): un botón, no otra fila.
        <Pressable
          onPress={() => {
            h.select();
            setComoTabla((v) => !v);
          }}
          hitSlop={spacing.xs}
          accessibilityRole="button"
          accessibilityLabel={
            comoTabla ? 'Ver en tarjetas' : 'Ver como tabla, como el documento'
          }
          style={({ pressed }) => [styles.forma, pressed && styles.pressed]}
        >
          <MaterialIcons
            name={comoTabla ? 'view-agenda' : 'table-chart'}
            size={20}
            color={t.textSecondary}
          />
          <Text style={styles.formaText}>
            {comoTabla ? 'Tarjetas' : 'Tabla'}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );

  // ── Cuerpo según la vista ─────────────────────────────────────────────────
  const visible = (c: Canal) => pasaFiltro(mapeo, c, filtro);
  let body: React.ReactNode = null;

  if (
    (vista === 'todo' || vista === 'mesa' || vista === 'escenario') &&
    query.trim()
  ) {
    const res = buscar(mapeo, query);
    body = (
      <View style={styles.list}>
        <Text style={styles.blockTitle}>
          {res.length
            ? `${res.length} canal${res.length === 1 ? '' : 'es'}`
            : 'Nada con eso'}
        </Text>
        {res.map((r) => (
          <View key={r.c.id} style={styles.resultado}>
            <Text style={styles.por}>{r.por}</Text>
            {card(r.c, 'todo')}
          </View>
        ))}
      </View>
    );
  } else if (vista === 'todo' && comoTabla) {
    body = (
      <TablaView
        mapeo={mapeo}
        filtro={filtro}
        editando={editando}
        sel={sel}
        selec={selec}
        onCanal={(cid) => (selec ? elegir(cid) : abrir(cid))}
        onCambiar={actions.ponerCanalTalCual}
        onAnadir={(sid) => {
          actions.anadirFila(sid);
        }}
        onQuitar={(c) =>
          void confirmAsync({
            title: '¿Quitar esta fila?',
            message: `«${c.origen || 'Fila libre'}» sale del mapeo para todo el equipo.`,
            confirmLabel: 'Quitar',
            destructive: true,
          }).then((ok) => {
            if (!ok) return;
            h.remove();
            actions.quitarFilas([c.id]);
          })
        }
        onRenombrar={actions.renombrarSeccion}
      />
    );
  } else if (vista === 'todo') {
    body = mapeo.secciones
      .filter((s) => s.k !== 'tabla')
      .map((s) => {
        const cs = mapeo.canales.filter((c) => c.s === s.id && visible(c));
        if (!cs.length) return null;
        return (
          <View key={s.id} style={styles.block}>
            <Text style={styles.blockTitle} accessibilityRole="header">
              {s.banco ? `Banco ${s.banco}` : s.t}
            </Text>
            {grid(cs, 'todo')}
          </View>
        );
      });
  } else if (vista === 'mesa') {
    body = (
      <VistaMesa
        mapeo={mapeo}
        filtro={filtro}
        tiras={strips && filtro === 'todo'}
        mitad={contentW >= 1180}
        dosCol={dosCol}
        dcas={calc.dcas}
        sec={sec}
        visible={visible}
        card={(c, strip, s2) => card(c, 'mesa', strip, s2)}
        grid={(cs) => grid(cs, 'mesa')}
        onCanal={abrir}
      />
    );
  } else if (vista === 'escenario') {
    body = (
      <VistaEscenario
        mapeo={mapeo}
        filtro={filtro}
        visible={visible}
        grid={(cs) => grid(cs, 'escenario')}
        onTodo={(g, ids) =>
          void confirmAsync({
            title: `¿Marcar ${ids.length} como conectados?`,
            message: `Los de «${g.caja}» que están por conectar. Cambia para todo el equipo.`,
            confirmLabel: 'Marcar',
          }).then((ok) => {
            if (!ok) return;
            h.success();
            actions.marcarVarios(ids, 'con');
          })
        }
      />
    );
  } else if (vista === 'revisar') {
    body = (
      <RevisionView
        mapeo={mapeo}
        pendientes={calc.pend}
        resueltos={calc.resueltos}
        ia={
          <IaBanner
            ia={mapeo.ia}
            onPedir={pedirIa}
            disabled={!online}
            vistos={calc.iaVistos}
          />
        }
        onCanal={irACanal}
        onArreglar={actions.arreglar}
        onArreglarVarios={actions.arreglarVarios}
        onMarcar={actions.hallazgo}
      />
    );
  } else if (vista === 'material') {
    body = <MaterialMapeo mapeo={mapeo} onCanal={irACanal} />;
  } else if (vista === 'notas') {
    body = (
      <NotasView
        mapeo={mapeo}
        onCanal={irACanal}
        onNota={(txt) => actions.nota(txt, 'nota')}
      />
    );
  }

  // ── Prueba de línea ───────────────────────────────────────────────────────
  const cola = vista === 'prueba' ? colaPrueba(mapeo, saltados) : [];
  const actual = cola[0];
  if (vista === 'prueba') {
    body = (
      <PruebaLinea
        mapeo={mapeo}
        c={actual}
        quedan={cola.length}
        total={prog.n}
        probados={prog.ok}
        saltados={saltados.size}
      />
    );
  }

  const menuActions: ContextMenuAction[] = [
    {
      key: 'selec',
      label: 'Elegir varios canales',
      icon: 'checklist',
      onPress: () => {
        if (vista !== 'mesa' && vista !== 'escenario') go('todo');
        empezarSeleccion();
      },
    },
    {
      key: 'prueba',
      label: 'Prueba de línea (canal a canal)',
      icon: 'graphic-eq',
      onPress: () => {
        setSaltados(new Set());
        go('prueba');
      },
    },
    {
      key: 'material',
      label: 'Material que hace falta',
      icon: 'inventory-2',
      onPress: () => go('material'),
    },
    {
      key: 'notas',
      label: `Incidencias y notas${mapeo.notas.length ? ` (${mapeo.notas.length})` : ''}`,
      icon: 'notes',
      onPress: () => go('notas'),
    },
    {
      key: 'ia',
      label: iaPidiendo ? 'La IA lo está mirando…' : 'Revisar con IA',
      icon: 'auto-awesome',
      disabled: iaPidiendo || !online,
      onPress: () => {
        pedirIa();
        go('revisar');
      },
    },
    ...(meta?.fuente && /^https?:\/\//.test(meta.fuente)
      ? [
          {
            key: 'original',
            label: 'Abrir el documento original',
            icon: 'open-in-new' as const,
            onPress: () => void Linking.openURL(meta.fuente as string),
          },
        ]
      : []),
    {
      key: 'import',
      label: 'Volver a importar (guarda las marcas)',
      icon: 'upload-file',
      onPress: () => setImportOpen(true),
    },
    ...(meta?.montaje
      ? [
          {
            key: 'montaje',
            label: 'Abrir su montaje',
            icon: 'construction' as const,
            onPress: () => openCantoral('Montaje', { id: meta.montaje }),
          },
        ]
      : []),
    {
      key: 'edit',
      label: 'Nombre, fecha y sitio',
      icon: 'edit',
      onPress: () => setForm('edit'),
    },
    {
      key: 'dup',
      label: 'Duplicar (para otro año)',
      icon: 'content-copy',
      onPress: () => setForm('dup'),
    },
    meta?.archived
      ? {
          key: 'unarchive',
          label: 'Sacar del archivo',
          icon: 'unarchive',
          onPress: () => list.setArchived(id, false),
        }
      : {
          key: 'archive',
          label: 'Archivar',
          icon: 'archive',
          onPress: () => list.setArchived(id, true),
        },
    {
      key: 'delete',
      label: 'Borrar el mapeo',
      icon: 'delete-outline',
      destructive: true,
      onPress: () =>
        void confirmAsync({
          title: '¿Borrar este mapeo?',
          message:
            'Se borra para todo el equipo, con sus marcas y notas. Si es para el año que viene, mejor archívalo.',
          confirmLabel: 'Borrar',
          destructive: true,
        }).then((ok) => {
          if (!ok) return;
          h.remove();
          list.remove(id);
          if (router.canGoBack()) router.back();
        }),
    },
  ];

  const revisarBadge = calc.malos ? String(calc.malos) : undefined;
  const enLista = vista === 'todo' || vista === 'mesa' || vista === 'escenario';
  const elegibles = () =>
    (query.trim() ? buscar(mapeo, query).map((r) => r.c) : seguibles(mapeo))
      .filter(visible)
      .map((c) => c.id);
  const barItems: BottomBarItem[] =
    selec && enLista
      ? barraSeleccion({
          n: selec.size,
          wide,
          editando,
          onMarcar: (e) => {
            actions.marcarVarios([...selec], e);
            setSelec(null);
          },
          onCambiar: () => setCampoOpen(true),
          onQuitar: () =>
            void confirmAsync({
              title: `¿Quitar ${selec.size} filas?`,
              message: 'Salen del mapeo para todo el equipo.',
              confirmLabel: 'Quitar',
              destructive: true,
            }).then((ok) => {
              if (!ok) return;
              h.remove();
              actions.quitarFilas([...selec]);
              setSelec(null);
            }),
          onTodos: () => setSelec(new Set(elegibles())),
          onCerrar: () => setSelec(null),
        })
      : vista === 'prueba'
        ? barraPrueba({
            hayActual: !!actual,
            saltados: saltados.size,
            wide,
            onSuena: () => actual && actions.marcar(actual.id, 'ok'),
            onNoSuena: () => actual && setFallaOpen(actual.id),
            onSaltar: () =>
              actual && setSaltados((x) => new Set(x).add(actual.id)),
            onRepetir: () => setSaltados(new Set()),
            onSalir: () => go('todo'),
          })
        : barraVistas({
            vista,
            wide,
            revisarBadge,
            iaPidiendo,
            go,
            onMas: () => setMenuOpen(true),
          });

  const conBuscador =
    vista === 'todo' || vista === 'mesa' || vista === 'escenario';
  const detalle = sel ? (
    <CanalDetalle
      key={`${sel}${editando ? '-e' : ''}`}
      mapeo={mapeo}
      cid={sel}
      editar={editando}
      hallazgos={calc.todosHz.filter((x) => x.canales.includes(sel))}
      dca={(() => {
        const c = mapeo.canales.find((x) => x.id === sel);
        return c ? dcaDe(c) : undefined;
      })()}
      actions={actions}
      onCanal={(cid) => setSel(cid)}
    />
  ) : null;

  return (
    <View style={styles.screen}>
      {screenOptions}
      <View style={styles.row}>
        <ScrollView
          style={styles.flex}
          contentInsetAdjustmentBehavior="automatic"
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={[
            styles.content,
            {
              paddingBottom: bottomSpace,
              maxWidth: vista === 'prueba' ? 720 : 1400,
            },
          ]}
        >
          {conBuscador ? header : null}
          {conBuscador ? buscador : null}
          {body}
        </ScrollView>
        {panel ? (
          <View style={[styles.panel, { paddingBottom: bottomSpace }]}>
            {detalle ? (
              <>
                <View style={styles.panelHead}>
                  <Text style={styles.panelTitle}>Canal</Text>
                  <Pressable
                    onPress={() => setSel(null)}
                    hitSlop={spacing.sm}
                    accessibilityRole="button"
                    accessibilityLabel="Cerrar el detalle"
                    style={styles.panelClose}
                  >
                    <MaterialIcons
                      name="close"
                      size={22}
                      color={t.textSecondary}
                    />
                  </Pressable>
                </View>
                <ScrollView
                  contentContainerStyle={styles.panelContent}
                  keyboardShouldPersistTaps="handled"
                >
                  {detalle}
                </ScrollView>
              </>
            ) : (
              <View style={styles.panelEmpty}>
                <MaterialIcons name="touch-app" size={40} color={t.textMuted} />
                <Text style={styles.panelEmptyText}>
                  Toca un canal para ver su recorrido, marcarlo y apuntar lo que
                  pase.
                </Text>
              </View>
            )}
          </View>
        ) : null}
      </View>

      <BottomBar items={barItems} />

      {!panel ? (
        <BottomSheet visible={!!sel} onClose={() => setSel(null)} title="Canal">
          <SheetScrollView keyboardShouldPersistTaps="handled">
            {detalle}
          </SheetScrollView>
        </BottomSheet>
      ) : null}

      <ContextMenuSheet
        visible={!!fallaOpen}
        onClose={() => setFallaOpen(null)}
        title="¿Qué falla?"
        actions={[
          ...MOTIVOS_FALLA.map((m) => ({
            key: m,
            label: m,
            icon: 'report-problem' as const,
            onPress: () => {
              if (fallaOpen) {
                actions.falla(fallaOpen, `Falla: ${m.toLowerCase()}`);
                pasarDeLargo(fallaOpen);
              }
            },
          })),
          {
            key: 'nada',
            label: 'No sé aún (marcar falla sin más)',
            icon: 'help-outline',
            onPress: () => {
              if (fallaOpen) {
                actions.falla(fallaOpen);
                pasarDeLargo(fallaOpen);
              }
            },
          },
        ]}
      />

      <ContextMenuSheet
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        title={title}
        actions={menuActions}
      />

      <ImportarMapeoSheet
        visible={importOpen}
        onClose={() => setImportOpen(false)}
        reemplazando={title}
        montajes={montajesEvento}
        montajeInicial={meta?.montaje}
        onImport={(v) => {
          setImportOpen(false);
          actions.reemplazar(v.doc);
          if (v.fuente) actions.patchMeta({ fuente: v.fuente });
          // La revisión, con el contenido nuevo (se lee del almacén).
          if (v.conIa && online) actions.revisarConIa();
          go('revisar');
        }}
      />

      <PonerCampoSheet
        visible={campoOpen}
        n={selec?.size ?? 0}
        onClose={() => setCampoOpen(false)}
        onPoner={(campo, valor) => {
          if (selec) actions.ponerEnVarios([...selec], campo, valor);
          h.success();
          setCampoOpen(false);
          setSelec(null);
        }}
      />

      <MapeoFormSheet
        visible={!!form}
        onClose={() => setForm(null)}
        mode={form ?? 'edit'}
        meta={meta ?? undefined}
        montajes={montajesEvento}
        onSave={(v) => {
          if (form === 'edit') {
            actions.patchMeta({
              title: v.title,
              date: v.date ?? '',
              place: v.place ?? '',
              mesa: v.mesa ?? '',
              montaje: v.montaje ?? '',
            });
            setForm(null);
            h.success();
            return;
          }
          const nuevo = list.duplicate(id, v);
          setForm(null);
          if (nuevo) {
            h.success();
            openCantoral('Mapeo', { id: nuevo });
          }
        }}
      />
    </View>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    flex: { flex: 1 },
    pressed: { opacity: 0.7 },
    screen: { flex: 1, backgroundColor: t.background },
    lapiz: {
      width: TouchTarget.min,
      height: TouchTarget.min,
      borderRadius: radii.pillFull,
      alignItems: 'center',
      justifyContent: 'center',
    },
    lapizOn: { backgroundColor: t.accent },
    center: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: t.background,
    },
    row: { flex: 1, flexDirection: 'row' },
    content: {
      paddingHorizontal: spacing.md,
      paddingTop: spacing.sm,
      gap: spacing.md,
      width: '100%',
      alignSelf: 'center',
    },
    forma: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      minHeight: TouchTarget.min - 8,
      paddingHorizontal: spacing.sm,
      borderRadius: radii.sm,
      backgroundColor: t.backgroundSunken,
      flexShrink: 0,
    },
    formaText: {
      ...typography.caption,
      color: t.textSecondary,
      fontWeight: '700',
    },
    search: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      backgroundColor: t.card,
      borderRadius: radii.md,
      paddingHorizontal: spacing.md,
      minHeight: TouchTarget.min,
    },
    searchInput: {
      ...typography.body,
      color: t.text,
      flex: 1,
      minWidth: 0,
      minHeight: TouchTarget.min,
    },
    block: { gap: spacing.sm },
    blockTitle: {
      ...typography.sectionLabel,
      color: t.textSecondary,
      marginTop: spacing.sm,
    },
    list: { gap: spacing.xs },
    grid2: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
    cell2: { width: '49.6%', flexGrow: 1 },
    resultado: { gap: 2 },
    por: {
      ...typography.caption,
      color: t.accentText,
      fontWeight: '700',
      marginLeft: spacing.xs,
    },
    panel: {
      width: PANEL,
      borderLeftWidth: StyleSheet.hairlineWidth,
      borderLeftColor: t.separator,
      backgroundColor: t.backgroundSunken,
    },
    panelHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: spacing.md,
      paddingTop: spacing.md,
    },
    panelTitle: { ...typography.sectionLabel, color: t.textSecondary },
    panelClose: {
      width: TouchTarget.min,
      height: TouchTarget.min,
      alignItems: 'center',
      justifyContent: 'center',
    },
    panelContent: { padding: spacing.md },
    panelEmpty: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: spacing.sm,
      padding: spacing.xl,
    },
    panelEmptyText: {
      ...typography.subhead,
      color: t.textSecondary,
      textAlign: 'center',
    },
  });
