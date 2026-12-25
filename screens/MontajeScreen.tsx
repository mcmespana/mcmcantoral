/**
 * Un montaje (`10-material-y-montaje.md`): Material · Equipos · Panel · Docs
 * en la barra de abajo (una pila, sin pestañas). Si estás en un equipo, se
 * abre en lo tuyo; si no, en el material.
 *
 * La fase (montaje / desmontaje) es de todo el equipo: cambiarla se confirma.
 * Elegir varias cosas del material (mantener una fila) cambia la barra a
 * «Cogido · No se lleva · No lo encuentro · Pendiente».
 *
 * Con el inventario técnico (F4, `13-inventario-tecnico.md` §5.6): lo que se
 * pide «Del inventario» se agrupa por dónde está ahora, y al cogerlo (y
 * recogerlo) sale (y vuelve) del inventario: la salida se calcula de las
 * marcas y se escribe aquí. Una **instalación** dice «Montar» y «Recoger».
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import TechGate from '@/components/montaje/KeyPrompt';
import { SyncLine } from '@/components/inventario/parts';
import MaterialView from '@/components/montaje/MaterialView';
import TeamsView from '@/components/montaje/TeamsView';
import PanelView from '@/components/montaje/PanelView';
import DocsView from '@/components/montaje/DocsView';
import ItemSheet from '@/components/montaje/ItemSheet';
import ReorderMaterial from '@/components/montaje/ReorderMaterial';
import SiteNameSheet from '@/components/montaje/SiteNameSheet';
import ImportSheet from '@/components/montaje/ImportSheet';
import ImportarMapeoSheet from '@/components/mapeo/ImportarMapeoSheet';
import { useMapeos } from '@/hooks/useMapeos';
import ReportSheet from '@/components/montaje/ReportSheet';
import MontajeFormSheet from '@/components/montaje/MontajeFormSheet';
import InventarioPickerSheet from '@/components/montaje/InventarioPickerSheet';
import {
  TaskSheet,
  TeamSheet,
  WhoSheet,
} from '@/components/montaje/TeamSheets';
import { useTechMe } from '@/hooks/useTechMe';
import BottomBar, {
  BOTTOM_BAR_SPACE,
  type BottomBarItem,
} from '@/components/ui/BottomBar';
import EmptyState from '@/components/ui/EmptyState';
import ContextMenuSheet, {
  type ContextMenuAction,
} from '@/components/ContextMenuSheet';
import { useTheme } from '@/hooks/useTheme';
import { useMontaje, useMontajes } from '@/hooks/useMontajes';
import {
  useInventarioActions,
  useInventarioIndex,
  useInventarioState,
} from '@/hooks/useInventario';
import {
  conSitiosVivos,
  estadoInstalacion,
  lineaInstalacion,
  lugarInstalacion,
} from '@/services/montaje/inventario';
import {
  dateLabel,
  myTeams,
  sitesOf,
  withSite,
  tripOf,
  type ItemState,
  type MaterialRow,
  type Task,
  type Team,
  type WorkPhase,
} from '@/services/montaje';
import { confirmAsync } from '@/utils/confirmDialog';
import { openCantoral } from '@/utils/cantoralNavigation';
import { TouchTarget } from '@/constants/theme';
import spacing from '@/constants/spacing';
import typography from '@/constants/typography';
import { h } from '@/utils/haptics';

type Section = 'material' | 'equipos' | 'panel' | 'docs';

export default function MontajeScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return (
    <TechGate>
      {id ? (
        <MontajeBody id={id} />
      ) : (
        <EmptyState icon="construction" title="Falta el montaje" />
      )}
    </TechGate>
  );
}

function MontajeBody({ id }: { id: string }) {
  const t = useTheme();
  const styles = useMemo(() => createStyles(t), [t]);
  const insets = useSafeAreaInsets();
  // Con la etiqueta del activo no caben las cuatro + «⋯» en un móvil de
  // 390 pt (la tira desliza y «Docs» queda fuera): ahí, solo iconos.
  const winW = useWindowDimensions().width;
  const wide = winW >= 420;
  // Eligiendo varias: en el móvil no caben cuatro botones con texto (el
  // último salía cortado): «Cogido» con texto y lo demás en dos menús.
  const roomy = winW >= 700;
  const [ordering, setOrdering] = useState(false);
  const [moveOpen, setMoveOpen] = useState(false);
  const [otherOpen, setOtherOpen] = useState(false);
  const { montaje, meta, actions, online, synced, pending, ready } =
    useMontaje(id);
  const list = useMontajes();
  const { me, people: pool, remember, setMe } = useTechMe();
  const [whoOpen, setWhoOpen] = useState(false);
  const inv = useInventarioState();
  const ix = useInventarioIndex();
  const invActions = useInventarioActions();
  const [pickerOpen, setPickerOpen] = useState(false);

  // La salida del inventario, al día con las marcas: lo cogido a la ida
  // menos lo recogido a la vuelta (solo escribe si cambia). Hace falta el
  // inventario cargado: con uno a medias se borraría lo que sí salió.
  const hasRef = !!montaje?.items.some((it) => it.ref);
  const hasSalida = !!ix.inv.salidas[id];
  useEffect(() => {
    if (!montaje || !meta || !inv.loaded) return;
    if (!hasRef && !hasSalida) return;
    invActions.syncSalida(meta, montaje);
  }, [montaje, meta, inv.loaded, hasRef, hasSalida, ix, invActions]);

  // Para coger: lo del inventario, en el sitio donde está ahora.
  const vivo = useMemo(
    () => (montaje ? conSitiosVivos(montaje, ix, id) : null),
    [montaje, ix, id],
  );

  const [section, setSection] = useState<Section | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [itemSheet, setItemSheet] = useState<{
    row: MaterialRow | null;
    site?: string;
  } | null>(null);
  const [teamSheet, setTeamSheet] = useState<{ team: Team | null } | null>(
    null,
  );
  const [taskSheet, setTaskSheet] = useState<{
    task: Task | null;
    teamId?: string;
  } | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [mapeoOpen, setMapeoOpen] = useState(false);
  const mapeos = useMapeos();
  // Sitio del material: `new` (crear) o el nombre del que se renombra.
  const [siteSheet, setSiteSheet] = useState<{ renaming?: string } | null>(
    null,
  );
  // Sitio nuevo ya aceptado: al cerrarse su hoja se abre «Añadir a la
  // lista» con él (iOS no presenta dos hojas a la vez).
  const pendingSiteRef = useRef<string | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [form, setForm] = useState<'edit' | 'dup' | null>(null);
  const [focusTeam, setFocusTeam] = useState<string | null>(null);
  // Sin red y sin copia en este móvil, el montaje no puede llegar: tras un
  // momento se dice, en vez de dejar la rueda girando para siempre.
  const hasMontaje = !!montaje;
  const [waited, setWaited] = useState(false);
  useEffect(() => {
    if (hasMontaje) return;
    const timer = setTimeout(() => setWaited(true), 2500);
    return () => clearTimeout(timer);
  }, [hasMontaje]);

  // Al llegar los datos: lo tuyo si estás en un equipo; si no, el material.
  // Ajustado en el render (patrón de React), no en un efecto: así no se pinta
  // un fotograma sin sección.
  if (!section && montaje) {
    setSection(myTeams(montaje, me).length ? 'equipos' : 'material');
  }

  // Lo elegido que ya no está (lo ha quitado otro) sale de la selección.
  if (montaje && selected.size > 0) {
    const ids = new Set(montaje.items.map((i) => i.id));
    if ([...selected].some((s) => !ids.has(s))) {
      setSelected(new Set([...selected].filter((s) => ids.has(s))));
    }
  }

  const bottomSpace =
    BOTTOM_BAR_SPACE +
    (TouchTarget.live - TouchTarget.min) +
    insets.bottom +
    spacing.lg;

  const title = meta?.title ?? 'Montaje';
  const screenOptions = <Stack.Screen options={{ title }} />;

  // Borrado por otro: sus datos llegan vacíos (no «sin datos»), así que se
  // mira el índice; si no, se quedaba abierto un montaje en blanco.
  const gone = ready && online && synced && !meta;
  if (!montaje || gone) {
    return (
      <View style={styles.center}>
        {screenOptions}
        {gone ? (
          <EmptyState
            icon="construction"
            title="Este montaje ya no está"
            subtitle="Lo ha borrado alguien del equipo."
          />
        ) : waited && ready && !online ? (
          <EmptyState
            icon="cloud-off"
            title="Sin conexión"
            subtitle="Este montaje aún no está guardado en este móvil. Se abre en cuanto haya conexión."
          />
        ) : (
          <ActivityIndicator color={t.accentText} />
        )}
      </View>
    );
  }

  const phase = montaje.phase;
  const trip = tripOf(phase);
  const selecting = selected.size > 0;
  const fija = meta?.kind === 'fija';

  const changePhase = (p: WorkPhase) => {
    if (p === phase) return;
    void confirmAsync(
      fija
        ? {
            title:
              p === 'desmontaje'
                ? '¿Pasar a recoger la instalación?'
                : '¿Volver a montarla?',
            message:
              p === 'desmontaje'
                ? 'Cambia para todo el equipo: la lista pasa a lo que hay que recoger. Lo que no se recoja sigue allí.'
                : 'Cambia para todo el equipo: vuelve la lista de montar.',
            confirmLabel: p === 'desmontaje' ? 'Recoger' : 'Volver',
          }
        : {
            title:
              p === 'desmontaje'
                ? '¿Pasar al desmontaje?'
                : '¿Volver al montaje?',
            message:
              p === 'desmontaje'
                ? 'Cambia para todo el equipo: el material pasa a la vuelta (recoger) y las tareas, a las de desmontaje.'
                : 'Cambia para todo el equipo: vuelve la lista de coger y las tareas de montaje.',
            confirmLabel: p === 'desmontaje' ? 'Pasar' : 'Volver',
          },
    ).then((ok) => {
      if (!ok) return;
      h.toggle();
      setSelected(new Set());
      actions.setPhase(p);
    });
  };

  const onSelect = (ids: string[], on: boolean) =>
    setSelected((prev) => {
      const next = new Set(prev);
      for (const x of ids) {
        if (on) next.add(x);
        else next.delete(x);
      }
      return next;
    });

  const markSelected = (s: ItemState | null) => {
    if (s === 'ok') h.success();
    else h.tap();
    actions.markMany(trip, [...selected], s);
    setSelected(new Set());
  };

  const go = (s: Section) => {
    h.navigate();
    setSelected(new Set());
    if (s !== 'equipos') setFocusTeam(null);
    setSection(s);
  };

  const syncLine = (
    <SyncLine
      online={online}
      pending={pending}
      offline="Sin conexión · lo que marques se manda al volver"
    />
  );
  const when = fija
    ? ['Instalación', meta ? lugarInstalacion(ix, meta) : undefined]
        .filter(Boolean)
        .join(' · ')
    : [dateLabel(meta?.date), meta?.place].filter(Boolean).join(' · ');
  const estado =
    fija && meta
      ? lineaInstalacion(estadoInstalacion(montaje), meta, ix)
      : undefined;
  const header = (
    <>
      {when ? (
        <Text style={styles.when} numberOfLines={2}>
          {when}
        </Text>
      ) : null}
      {estado ? (
        <Text style={styles.estado} accessibilityLiveRegion="polite">
          {estado}
        </Text>
      ) : null}
      {syncLine}
    </>
  );

  const menuActions: ContextMenuAction[] = [
    {
      key: 'report',
      label: 'Compartir un informe en PDF',
      icon: 'picture-as-pdf',
      onPress: () => setReportOpen(true),
    },
    {
      key: 'inv',
      label: 'Añadir del inventario',
      icon: 'inventory',
      onPress: () => setPickerOpen(true),
    },
    {
      key: 'add',
      label: 'Añadir algo a mano (alquilado, prestado…)',
      icon: 'playlist-add',
      onPress: () => setItemSheet({ row: null }),
    },
    ...(Platform.OS !== 'web' && montaje.items.length > 1
      ? [
          {
            key: 'order',
            label: 'Ordenar y mover de sitio (arrastrando)',
            icon: 'swap-vert' as const,
            onPress: () => {
              setSelected(new Set());
              setSection('material');
              setOrdering(true);
            },
          },
        ]
      : []),
    {
      key: 'mapeo',
      label: 'Importar el mapeo de direcciones',
      icon: 'cable',
      onPress: () => setMapeoOpen(true),
    },
    {
      key: 'import',
      label: 'Importar material (CSV)',
      icon: 'upload-file',
      onPress: () => setImportOpen(true),
    },
    {
      key: 'team',
      label: 'Nuevo equipo',
      icon: 'group-add',
      onPress: () => setTeamSheet({ team: null }),
    },
    {
      key: 'edit',
      label: fija ? 'Nombre, lugar y fechas' : 'Nombre, fecha y sitio',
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
          onPress: () => {
            list.setArchived(id, true);
            if (meta?.kind === 'fija') invActions.soltarSalida(id);
          },
        },
  ];

  const otherStates: ContextMenuAction[] = [
    {
      key: 'skip',
      label: trip === 'ida' ? 'No se lleva' : 'No se recoge',
      icon: 'remove',
      onPress: () => markSelected('skip'),
    },
    {
      key: 'lost',
      label: trip === 'ida' ? 'No lo encuentro' : 'No ha vuelto',
      icon: 'search-off',
      onPress: () => markSelected('lost'),
    },
    {
      key: 'pending',
      label: 'Otra vez pendiente',
      icon: 'undo',
      onPress: () => markSelected(null),
    },
  ];
  const moveActions: ContextMenuAction[] = sitesOf(montaje).map((site) => ({
    key: `site:${site}`,
    label: site,
    icon: 'place',
    onPress: () => {
      h.success();
      actions.moveToSite([...selected], site);
      setSelected(new Set());
    },
  }));
  const moveItem: BottomBarItem = {
    key: 'move',
    icon: 'drive-file-move',
    label: 'Mover a otro sitio',
    showLabel: roomy,
    live: true,
    onPress: () => {
      h.menuOpen();
      setMoveOpen(true);
    },
  };
  const cancelItem: BottomBarItem = {
    key: 'cancel',
    icon: 'close',
    label: 'Dejar de elegir',
    live: true,
    pin: true,
    onPress: () => {
      h.tap();
      setSelected(new Set());
    },
  };

  const barItems: BottomBarItem[] = ordering
    ? [
        {
          key: 'done',
          icon: 'check',
          label: 'Listo',
          primary: true,
          showLabel: true,
          live: true,
          onPress: () => {
            h.tap();
            setOrdering(false);
          },
        },
      ]
    : selecting && !roomy
      ? [
          {
            key: 'ok',
            icon: 'check',
            label: `${trip === 'ida' ? 'Cogido' : 'Recogido'} (${selected.size})`,
            primary: true,
            showLabel: true,
            live: true,
            onPress: () => markSelected('ok'),
          },
          moveItem,
          {
            key: 'other',
            icon: 'more-horiz',
            label: 'Otro estado: no se lleva, no lo encuentro, pendiente',
            live: true,
            onPress: () => {
              h.menuOpen();
              setOtherOpen(true);
            },
          },
          cancelItem,
        ]
      : selecting
        ? [
            {
              key: 'ok',
              icon: 'check',
              label: `${trip === 'ida' ? 'Cogido' : 'Recogido'} (${selected.size})`,
              primary: true,
              showLabel: true,
              live: true,
              onPress: () => markSelected('ok'),
            },
            {
              key: 'skip',
              icon: 'remove',
              label: trip === 'ida' ? 'No se lleva' : 'No se recoge',
              showLabel: true,
              live: true,
              onPress: () => markSelected('skip'),
            },
            {
              key: 'lost',
              icon: 'search-off',
              label: trip === 'ida' ? 'No lo encuentro' : 'No ha vuelto',
              showLabel: true,
              live: true,
              onPress: () => markSelected('lost'),
            },
            {
              key: 'pending',
              icon: 'undo',
              label: 'Pendiente',
              showLabel: true,
              live: true,
              onPress: () => markSelected(null),
            },
            moveItem,
            cancelItem,
          ]
        : [
            {
              key: 'material',
              icon: 'inventory-2',
              label: 'Material',
              showLabel: wide && section === 'material',
              live: true,
              active: section === 'material',
              onPress: () => go('material'),
            },
            {
              key: 'equipos',
              icon: 'groups',
              label: 'Equipos',
              showLabel: wide && section === 'equipos',
              live: true,
              active: section === 'equipos',
              onPress: () => go('equipos'),
            },
            {
              key: 'panel',
              icon: 'dashboard',
              label: 'Panel',
              showLabel: wide && section === 'panel',
              live: true,
              active: section === 'panel',
              onPress: () => go('panel'),
            },
            {
              key: 'docs',
              icon: 'description',
              label: 'Docs',
              showLabel: wide && section === 'docs',
              live: true,
              active: section === 'docs',
              onPress: () => go('docs'),
            },
            {
              key: 'more',
              icon: 'more-horiz',
              label: 'Más: informe, importar, duplicar…',
              live: true,
              pin: true,
              onPress: () => {
                h.menuOpen();
                setMenuOpen(true);
              },
            },
          ];

  const row = itemSheet?.row ?? null;

  return (
    <View style={styles.screen}>
      {screenOptions}
      {section === 'material' && ordering ? (
        <ReorderMaterial
          montaje={montaje}
          onDrop={actions.drop}
          bottomSpace={bottomSpace}
        />
      ) : section === 'material' ? (
        <MaterialView
          montaje={vivo ?? montaje}
          fija={fija}
          onAddFromInventario={() => setPickerOpen(true)}
          actions={actions}
          phase={phase}
          onPhase={changePhase}
          selected={selected}
          onSelect={onSelect}
          onOpenItem={(r) => setItemSheet({ row: r })}
          onAddItem={(site) => setItemSheet({ row: null, site })}
          onNewSite={() => setSiteSheet({})}
          onRenameSite={(site) => setSiteSheet({ renaming: site })}
          onImport={() => setImportOpen(true)}
          bottomSpace={bottomSpace}
          header={header}
        />
      ) : section === 'equipos' ? (
        <TeamsView
          key={focusTeam ?? 'all'}
          montaje={montaje}
          actions={actions}
          phase={phase}
          onPhase={changePhase}
          myName={me}
          onWho={() => setWhoOpen(true)}
          onEditTeam={(team) => setTeamSheet({ team })}
          onEditTask={(task, teamId) => setTaskSheet({ task, teamId })}
          bottomSpace={bottomSpace}
          focusTeam={focusTeam}
          header={header}
        />
      ) : section === 'panel' ? (
        <PanelView
          montaje={montaje}
          phase={phase}
          onPhase={changePhase}
          onOpenMaterial={() => go('material')}
          onOpenTeam={(teamId) => {
            h.navigate();
            setFocusTeam(teamId);
            setSection('equipos');
          }}
          onShare={() => setReportOpen(true)}
          bottomSpace={bottomSpace}
          header={header}
        />
      ) : section === 'docs' ? (
        <DocsView
          montaje={montaje}
          actions={actions}
          onImportMapeo={() => setMapeoOpen(true)}
          bottomSpace={bottomSpace}
          header={header}
        />
      ) : null}

      <BottomBar items={barItems} />

      <ItemSheet
        visible={!!itemSheet}
        onClose={() => setItemSheet(null)}
        trip={trip}
        item={row?.item ?? null}
        mark={row?.mark}
        expected={row?.expected ?? 1}
        sites={withSite(sitesOf(montaje), itemSheet?.site)}
        defaultSite={itemSheet?.site}
        onMark={(s, extra) => {
          if (row) actions.mark(trip, row.item.id, s, extra);
        }}
        onSave={(d) => {
          if (row) actions.updateItem({ ...row.item, ...d });
          else actions.addItem(d);
        }}
        onDelete={() => {
          if (row) actions.deleteItem(row.item.id);
        }}
      />
      <SiteNameSheet
        visible={!!siteSheet}
        onClose={() => setSiteSheet(null)}
        onCloseComplete={() => {
          const site = pendingSiteRef.current;
          pendingSiteRef.current = null;
          if (site) setItemSheet({ row: null, site });
        }}
        renaming={siteSheet?.renaming}
        sites={sitesOf(montaje)}
        onSubmit={(name) => {
          if (siteSheet?.renaming) {
            h.success();
            actions.renameSite(siteSheet.renaming, name);
          } else {
            pendingSiteRef.current = name;
          }
          setSiteSheet(null);
        }}
      />
      <WhoSheet
        visible={whoOpen}
        onClose={() => setWhoOpen(false)}
        me={me}
        people={pool}
        onPick={setMe}
      />
      <TeamSheet
        visible={!!teamSheet}
        onClose={() => setTeamSheet(null)}
        team={teamSheet?.team ?? null}
        pool={pool}
        onSave={(d) => {
          h.success();
          remember(d.people);
          actions.saveTeam(d);
          setTeamSheet(null);
        }}
        onDelete={() => {
          if (teamSheet?.team) actions.deleteTeam(teamSheet.team.id);
          setTeamSheet(null);
        }}
      />
      <TaskSheet
        visible={!!taskSheet}
        onClose={() => setTaskSheet(null)}
        task={taskSheet?.task ?? null}
        defaults={{
          team: taskSheet?.teamId ?? montaje.teams[0]?.id ?? '',
          phase,
        }}
        teams={montaje.teams}
        done={!!(taskSheet?.task && montaje.taskMarks[taskSheet.task.id])}
        onSave={(d) => {
          h.success();
          actions.saveTask(d);
          setTaskSheet(null);
        }}
        onDelete={() => {
          if (taskSheet?.task) actions.deleteTask(taskSheet.task.id);
          setTaskSheet(null);
        }}
        onToggleDone={(done) => {
          if (taskSheet?.task) actions.setTaskDone(taskSheet.task.id, done);
        }}
      />
      <ImportSheet
        visible={importOpen}
        onClose={() => setImportOpen(false)}
        hasItems={montaje.items.length > 0}
        onImport={(rows, mode) => {
          actions.importRows(rows, mode);
          setImportOpen(false);
          setSection('material');
        }}
      />
      <ReportSheet
        visible={reportOpen}
        onClose={() => setReportOpen(false)}
        meta={{ title, date: meta?.date, place: meta?.place }}
        montaje={montaje}
      />
      <MontajeFormSheet
        visible={!!form}
        onClose={() => setForm(null)}
        editing={form === 'edit' ? meta : null}
        initialFrom={form === 'dup' ? id : undefined}
        onSubmit={(v) => {
          if (form === 'edit') {
            actions.patchMeta({
              title: v.title,
              date: v.date ?? null,
              place: v.place ?? null,
              kind: v.kind ?? null,
              lugar: v.lugar ?? null,
              hasta: v.hasta ?? null,
            });
            setForm(null);
            h.success();
            return;
          }
          const newId = list.create(
            {
              title: v.title,
              date: v.date,
              place: v.place,
              kind: v.kind,
              lugar: v.lugar,
              hasta: v.hasta,
            },
            v.from,
          );
          setForm(null);
          h.success();
          openCantoral('Montaje', { id: newId });
        }}
      />
      <InventarioPickerSheet
        visible={pickerOpen}
        onClose={() => setPickerOpen(false)}
        selfUso={id}
        onAdd={(lineas) => {
          actions.addFromInventario(lineas);
          setSection('material');
        }}
      />
      <ImportarMapeoSheet
        visible={mapeoOpen}
        onClose={() => setMapeoOpen(false)}
        montajes={list.active.filter((m) => m.kind !== 'fija')}
        montajeInicial={id}
        onImport={(v) => {
          const m = list.active.find((x) => x.id === v.montaje);
          const nuevo = mapeos.create(
            {
              title: v.title,
              date: m?.date,
              place: m?.place,
              montaje: v.montaje,
              fuente: v.fuente,
            },
            v.doc,
          );
          setMapeoOpen(false);
          if (v.conIa && mapeos.online) mapeos.revisarConIa(nuevo);
          openCantoral('Mapeo', { id: nuevo, vista: 'revisar' });
        }}
      />
      <ContextMenuSheet
        visible={otherOpen}
        onClose={() => setOtherOpen(false)}
        title={`${selected.size} elegida${selected.size === 1 ? '' : 's'}`}
        actions={otherStates}
      />
      <ContextMenuSheet
        visible={moveOpen}
        onClose={() => setMoveOpen(false)}
        title="Mover a…"
        actions={moveActions}
      />
      <ContextMenuSheet
        visible={menuOpen}
        onClose={() => setMenuOpen(false)}
        title={title}
        actions={menuActions}
      />
    </View>
  );
}

const createStyles = (t: ReturnType<typeof useTheme>) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: t.background },
    center: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: t.background,
    },
    when: {
      ...typography.subhead,
      color: t.textSecondary,
      marginTop: spacing.sm,
    },
    estado: {
      ...typography.subhead,
      color: t.text,
      fontWeight: '600',
      marginTop: spacing.xs,
    },
  });
