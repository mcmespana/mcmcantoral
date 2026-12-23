/**
 * El Atril alrededor de la letra (`utils/songWorkspace.ts`), sacado de
 * `SongDetailScreen` para que la pantalla solo lo enchufe:
 *
 * - `useAtrilState`: «Solo la letra» (se guarda en los ajustes y sigue
 *   puesto al pasar de canción) y el panel que flota encima. Va arriba en la
 *   pantalla porque la cabecera lo usa.
 * - `useAtril`: la Lista, la Consola, las páginas de la hoja, los botones de
 *   la barra y la disposición (acoplada o flotando, más la píldora).
 *
 * La lista se edita en marcha (`utils/atrilList.ts`): saltar (tocar una
 * fila), ordenar (↑ ↓ ✕), meter una nueva y tocar una **suelta** sin salir
 * de la lista. Se guarda en la ruta (`list` + `currentIndex`/`anchor`), así
 * que «Siguiente» la sigue; si diriges y es la lista del directo, cada cambio
 * va también al directo (`LiveContext.editRepertorio`) y lo ven todos. **Y se
 * guarda sola** en el repertorio o la playlist de donde sale
 * (`useStoredList`, 23/12/2026): lo que se quita aquí no vuelve. «Guardar
 * como repertorio nuevo» hace una copia aparte.
 *
 * Las marcas de «empieza» / «solo» (`utils/songLeads.ts`) son de cada
 * canción: salen de su `.cho` y de sus apuntes (`useSongLeads`).
 */
import React, {
  useCallback,
  useEffect,
  useEffectEvent,
  useMemo,
  useState,
} from 'react';
import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useHeaderHeight } from 'expo-router/react-navigation';
import type { BottomBarItem } from '@/components/ui/BottomBar';
import SetlistPanel from '@/components/song-detail/SetlistPanel';
import ReaderPill from '@/components/song-detail/ReaderPill';
import AtrilWorkspace, {
  PageBadge,
} from '@/components/song-detail/AtrilWorkspace';
import LiveConsolePanel from '@/components/live/LiveConsolePanel';
import LiveMando from '@/components/live/LiveMando';
import { useLive } from '@/contexts/LiveContext';
import { useToast } from '@/contexts/AppToastContext';
import { useSettings } from '@/contexts/SettingsContext';
import { useListVocab } from '@/hooks/useListVocab';
import type { ResponsiveLayout } from '@/hooks/useResponsiveLayout';
import {
  bareTitle,
  setlistFor,
  songWorkspace,
  togglePanel,
} from '@/utils/songWorkspace';
import {
  findCatalogSong,
  putSongNavList,
  songNavItemFromEntry,
  type SongNavItem,
  type SongRouteParams,
} from '@/utils/songNavList';
import { useCatalogSongs } from '@/hooks/useCatalog';
import { extractSongMedia } from '@/types/songMedia';
import {
  editList,
  listNeighbors,
  nextSlot,
  type ListEdit,
} from '@/utils/atrilList';
import type { IndexedSong } from '@/utils/songIndex';
import type { LiveRepertorioItem } from '@/services/live/protocol';
import { useRepertorios } from '@/hooks/useRepertorios';
import { useStoredList } from '@/hooks/useStoredList';
import { catalogTitle } from '@/services/catalog/titles';
import { blockFillLine, blockTimeRange } from '@/utils/liveConsole';
import { shortDate } from '@/utils/repertorioMeta';
import { isSong, repertorioFromList } from '@/services/repertorios';
import { repertorioToLive } from '@/services/live/convert';
import { useSongLeads } from '@/hooks/useSongLeads';
import { useRowVoicing } from '@/hooks/useRowVoicing';
import { useSelectedSongs } from '@/contexts/SelectedSongsContext';
import { titleWithLeads } from '@/utils/songLeads';
import SongPickerSheet, {
  type AddWhere,
} from '@/components/song-detail/SongPickerSheet';
import spacing from '@/constants/spacing';
import { songTitle } from '@/utils/songTitle';

export type OverlayPanel = 'list' | 'console' | null;

/**
 * `short`: pantalla baja (el móvil girado, `useResponsiveLayout().isShort`).
 * Ahí la letra entra sola en «Solo la letra» —sin cabecera ni barra, que se
 * comían la mitad de los 390 pt— sin tocar el ajuste guardado; la píldora
 * saca los menús mientras siga girado. Al volver a girar, otra vez sin menús.
 */
export function useAtrilState(short = false) {
  const { settings, setSettings } = useSettings();
  const [overlayPanel, setOverlayPanel] = useState<OverlayPanel>(null);
  // Girado: ¿se han pedido los menús? Se olvida al dejar de estar girado
  // (el patrón de React de ajustar estado durante el render).
  const [shortMenus, setShortMenus] = useState(false);
  const [wasShort, setWasShort] = useState(short);
  if (wasShort !== short) {
    setWasShort(short);
    if (!short) setShortMenus(false);
  }
  const enterReaderMode = useCallback(() => {
    setOverlayPanel(null);
    if (short) setShortMenus(false);
    else setSettings({ readerMode: true });
  }, [setSettings, short]);
  const exitReaderMode = useCallback(() => {
    if (short) setShortMenus(true);
    setSettings({ readerMode: false });
  }, [setSettings, short]);
  return {
    readerMode: settings.readerMode || (short && !shortMenus),
    overlayPanel,
    setOverlayPanel,
    enterReaderMode,
    exitReaderMode,
  };
}

export type AtrilState = ReturnType<typeof useAtrilState>;

type OpenParams = Partial<SongRouteParams> & { filename: string };

/** Las dos listas son la misma (mismos ficheros en el mismo orden). */
const sameFiles = (a: { filename: string }[], b?: { filename: string }[]) =>
  !!b &&
  a.length === b.length &&
  a.every((x, i) => x.filename === b[i].filename);

export function useAtril({
  state,
  layout,
  navigationList,
  currentIndex,
  anchor,
  listCategory,
  currentSong,
  fromSelection,
  onPrev,
  onNext,
  onOpen,
  onRouteParams,
  onOtherMessage,
}: {
  state: AtrilState;
  layout: ResponsiveLayout;
  navigationList?: SongNavItem[];
  currentIndex?: number;
  /** Suena una suelta: dónde se dejó la lista. */
  anchor?: number;
  /** La categoría de la lista (para volver a ella tras una suelta). */
  listCategory?: string;
  /** La que suena, por si hay que empezar una lista con ella. */
  currentSong: SongNavItem;
  fromSelection: boolean;
  onPrev: () => void;
  onNext: () => void;
  /** Abrir otra canción (con la animación de pasar). */
  onOpen: (params: OpenParams, dir: 'next' | 'prev') => void;
  /** Cambiar la ruta sin moverse (la lista editada). */
  onRouteParams: (params: Partial<SongRouteParams>) => void;
  /** Lo que la hoja manda y no es del Atril (los apuntes). */
  onOtherMessage: (data: unknown) => boolean | void;
}) {
  const { readerMode, overlayPanel, setOverlayPanel } = state;
  const { settings, setSettings } = useSettings();
  const live = useLive();
  const { toast } = useToast();
  const v = useListVocab();
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();
  const [pickerOpen, setPickerOpen] = useState(false);
  // El modo mando (consola y Lista a pantalla completa, sin la letra).
  const [mandoOpen, setMandoOpen] = useState(false);
  const reps = useRepertorios();

  // ── La Lista ──
  const liveState = live.view.state;
  const isMaster = live.role === 'master';
  const following = live.role === 'follower' && !live.free;
  const list = navigationList ?? null;
  // Quien sigue ve SIEMPRE la lista del directo, también por libre, y puede
  // tocar cualquiera: tocarla le pasa a «por libre» y se la abre, sin más
  // («Volver a directo» le devuelve con quien dirige; usuario, 10/12/2026).
  const sentRep =
    live.role === 'follower' && (liveState?.repertorio?.items.length ?? 0) > 1
      ? (liveState?.repertorio ?? null)
      : null;
  // Con los títulos del cantoral si no los trae (quien dirige puede llevar
  // una versión vieja, que mandaba solo los archivos).
  const liveRep = useMemo(
    () =>
      sentRep && {
        ...sentRep,
        items: sentRep.items.map((it) => ({
          ...it,
          title: songTitle(it.filename, it.title, catalogTitle(it.filename)),
        })),
      },
    [sentRep],
  );
  const showLive = !!liveRep;
  const { data: catalogData } = useCatalogSongs();
  // La lista del directo para pasar de canción por libre (‹ ›, deslizar):
  // cada una con su letra del cantoral; la que suena, con la de quien dirige.
  const remote = live.remote;
  const liveNav = useMemo(() => {
    if (!liveRep) return null;
    const out: SongNavItem[] = [];
    for (const it of liveRep.items) {
      const category = it.category || undefined;
      if (remote?.filename === it.filename && remote.content) {
        out.push({
          filename: remote.filename,
          title: songTitle(remote.filename, remote.title),
          author: remote.author,
          key: remote.songKey,
          capo: remote.capo,
          content: remote.content,
          media: extractSongMedia(remote) ?? undefined,
          category,
        });
        continue;
      }
      const found = findCatalogSong(catalogData, it.filename, it.category);
      if (found) out.push({ ...found.song, category });
    }
    return out.length > 1 ? out : null;
  }, [liveRep, catalogData, remote]);
  // Quien dirige toca el repertorio del directo: sus cambios van a todos.
  const listIsLive =
    isMaster && !!list && sameFiles(list, liveState?.repertorio?.items);
  const pos = { current: currentIndex ?? -1, anchor: anchor ?? -1 };
  // Las marcas de cada canción de la lista que se ve (la del directo si se
  // sigue): de su letra y de sus apuntes.
  const shownSongs = showLive
    ? liveRep?.items
    : list?.map((s) => ({ ...s, category: s.category ?? listCategory }));
  const leads = useSongLeads(shownSongs);
  // Y el tono de cada una como lo ve este aparato («SOL · C/3 · +5»).
  const sel = useSelectedSongs();
  const voicings = useRowVoicing(
    showLive
      ? liveRep?.items.map((it) => ({
          filename: it.filename,
          category: it.category,
          transpose: it.transpose,
          capoOverride: it.capo ?? null,
          parts: it.parts,
        }))
      : list?.map((it) => {
          const meta = fromSelection ? sel.getSelectedSong(it.filename) : null;
          return {
            filename: it.filename,
            category: it.category ?? listCategory,
            key: it.key,
            capo: it.capo,
            transpose: meta?.transpose,
            capoOverride: meta?.capoOverride ?? null,
            parts: meta ? sel.getParts(it.filename) : undefined,
          };
        }),
  );
  const nb = listNeighbors(list?.length ?? 0, pos);
  const setlist = useMemo(
    () =>
      setlistFor({
        followed: liveRep,
        // Siguiendo, la que lleva quien dirige; por libre, la que ve uno.
        followedIndex: following
          ? liveState?.index
          : (liveRep?.items.findIndex(
              (it) => it.filename === currentSong.filename,
            ) ?? -1),
        followedSongTitle: following
          ? liveState?.song?.title
          : currentSong.title,
        followedSelectable: true,
        followedCaption: following
          ? 'Tocar una te deja ir por libre'
          : 'Vas por libre: no cambias a nadie',
        navigationList,
        currentIndex,
        anchor,
        looseTitle: currentSong.title,
        masterRepertorioName: isMaster
          ? listIsLive
            ? (liveState?.repertorio?.name ?? '')
            : ''
          : null,
        selectionName: v.One,
        fromSelection,
        leadsFor: (f) => leads.get(f),
        voicingFor: (f) => voicings.get(f),
      }),
    [
      following,
      liveRep,
      liveState?.index,
      liveState?.song?.title,
      liveState?.repertorio?.name,
      navigationList,
      currentIndex,
      anchor,
      currentSong.filename,
      currentSong.title,
      isMaster,
      listIsLive,
      v.One,
      fromSelection,
      leads,
      voicings,
    ],
  );

  // La cabecera del bloque en la Lista: su hora («10:00–11:00») y cuánto
  // suma frente a lo que tiene que durar («59 de 60 min»), si la lista del
  // directo es un bloque del cantoral.
  const liveRepId =
    showLive || listIsLive ? (liveState?.repertorio?.id ?? null) : null;
  const block = useMemo(() => {
    const pack = liveRepId ? reps.packs.find((p) => p.id === liveRepId) : null;
    if (!pack) return null;
    const d = reps.durationOf(pack);
    return {
      time: blockTimeRange(pack.start, pack.targetMinutes),
      fill: blockFillLine(d.seconds, pack.targetMinutes, d.unknownSongs),
    };
  }, [liveRepId, reps]);

  // ── Los paneles ──
  const ws = songWorkspace({
    width: layout.width,
    hasList: !!setlist,
    isMaster,
    listPref: settings.listPanel,
    consolePref: settings.consolePanel,
    readerMode,
  });
  const listOpen = ws.docked ? ws.listOpen : overlayPanel === 'list';
  const consoleOpen = ws.docked ? ws.consoleOpen : overlayPanel === 'console';
  const togglePanelOpen = (which: 'list' | 'console') => {
    if (ws.docked) setSettings(togglePanel(which, ws, layout.width));
    else setOverlayPanel((o) => (o === which ? null : which));
  };
  // Si diriges, cambiar de canción ya la manda a todos (`publishToChoir`).
  const goToIndex = (i: number) => {
    if (!list || i < 0 || i >= list.length || i === pos.current) return;
    setOverlayPanel(null);
    const from = pos.current >= 0 ? pos.current : pos.anchor;
    onOpen(
      { filename: list[i].filename, currentIndex: String(i) },
      i > from ? 'next' : 'prev',
    );
  };

  // Quien sigue toca una de la lista del directo: se va por libre (si no lo
  // estaba) y la abre dentro de esa lista, para seguir con ‹ › por ella.
  const pickLive = (i: number) => {
    const it = liveRep?.items[i];
    setOverlayPanel(null);
    if (!it || it.filename === currentSong.filename) return;
    if (following) live.setFree(true);
    const items = liveRep?.items ?? [];
    const from = items.findIndex((x) => x.filename === currentSong.filename);
    const at = liveNav?.findIndex((s) => s.filename === it.filename) ?? -1;
    onOpen(
      liveNav && at >= 0
        ? {
            filename: it.filename,
            list: putSongNavList(liveNav),
            currentIndex: String(at),
            source: 'selection',
            firebaseCategory: it.category || undefined,
          }
        : { filename: it.filename, firebaseCategory: it.category || undefined },
      i > from ? 'next' : 'prev',
    );
  };
  // Al irse por libre, la que suena queda dentro de la lista del directo:
  // ‹ › y deslizar pasan por ella, como en un repertorio.
  const goneFree = live.role === 'follower' && live.free;
  const shortList = !list || list.length < 2;
  // Solo al irse por libre o al cambiar de canción: `onRouteParams` es nueva
  // en cada render (de ahí el `useEffectEvent`).
  const setRouteParams = useEffectEvent(onRouteParams);
  useEffect(() => {
    if (!goneFree || !shortList || !liveNav) return;
    const at = liveNav.findIndex((s) => s.filename === currentSong.filename);
    if (at < 0) return;
    setRouteParams({
      list: putSongNavList(liveNav),
      currentIndex: String(at),
      source: 'selection',
    });
  }, [goneFree, shortList, liveNav, currentSong.filename]);

  // ── Editar la lista en marcha ──
  // Sin lista (una canción sola), la primera edición la empieza con ella.
  // La del directo no se edita desde aquí (es de quien dirige).
  const editable = !following && !showLive;
  // El repertorio guardado del que viene la lista: ahí se queda cada cambio.
  const activeRep =
    fromSelection && !showLive
      ? reps.byId(reps.activeId ?? undefined)
      : undefined;
  const stored = useStoredList({
    rep: activeRep,
    list,
    current: currentSong.filename,
    anchor: pos.anchor,
    catalog: catalogData,
    onRouteParams,
  });
  const applyEdit = (
    edit: ListEdit<SongNavItem>,
    liveItem?: LiveRepertorioItem,
  ) => {
    const base = list ?? [currentSong];
    const basePos = list ? pos : { current: 0, anchor: -1 };
    const r = editList(base, basePos, edit);
    if (r.list === base) return false;
    onRouteParams({
      list: putSongNavList(r.list),
      currentIndex: r.pos.current >= 0 ? String(r.pos.current) : undefined,
      anchor: r.pos.anchor >= 0 ? String(r.pos.anchor) : undefined,
    });
    const undo = stored.write(edit);
    if (undo && edit.t === 'remove') {
      const title = bareTitle(base[edit.at].title);
      toast.show({
        label: `«${title}» quitada`,
        actionLabel: 'Deshacer',
        onActionPress: ({ hide }) => {
          undo();
          hide();
        },
      });
    }
    // Si es la guardada, el directo la copia de ahí (`useLiveListSync`).
    if (listIsLive && !(undo && activeRep?.id === liveState?.repertorio?.id)) {
      if (edit.t === 'move' || edit.t === 'remove') live.editRepertorio(edit);
      else if (liveItem) live.editRepertorio({ ...edit, item: liveItem });
    }
    return true;
  };

  // Quien dirige se pone a tocar OTRA lista (el bloque de la tarde, o el de
  // la mañana con canciones añadidas en su repertorio): esa pasa a ser la del
  // directo y quien sigue la ve al momento, con lo que suena y lo que viene
  // (usuario, 20/12/2026). Solo una lista de verdad (un repertorio o una
  // playlist, no una categoría) y solo cuando cambia la de quien dirige: si
  // otro maestro cambia la del directo, esta no se la vuelve a pisar.
  const listKey =
    isMaster && fromSelection && list && list.length > 1
      ? `${activeRep?.id ?? ''}|${list.map((s) => s.filename).join('|')}`
      : null;
  const pushListToLive = useEffectEvent(() => {
    if (!list || listIsLive) return;
    const repSongs = activeRep?.items.filter(isSong);
    const items: LiveRepertorioItem[] =
      activeRep && repSongs && sameFiles(list, repSongs)
        ? repertorioToLive(activeRep).items
        : list.map((it) => {
            const meta = sel.getSelectedSong(it.filename);
            return {
              category: it.category ?? listCategory ?? '',
              filename: it.filename,
              title: it.title,
              transpose: meta?.transpose,
              capo: meta?.capoOverride ?? undefined,
              parts: meta ? sel.getParts(it.filename) : undefined,
            };
          });
    live.setRepertorio({
      id: activeRep?.id ?? 'directo',
      name: activeRep?.name ?? liveState?.repertorio?.name ?? 'Directo',
      items,
    });
  });
  useEffect(() => {
    if (listKey) pushListToLive();
  }, [listKey]);

  // La lista como está, en un repertorio nuevo (el original no cambia).
  const saveCopyText = `Guardar como ${v.newOne.toLowerCase()}`;
  const saveCopy = () => {
    if (!list) return;
    const base = activeRep ?? null;
    const today = new Date().toISOString().slice(0, 10);
    const name = base
      ? base.readOnly
        ? base.name
        : `${base.name} (copia)`
      : `${setlist?.title ?? v.One} · ${shortDate(today)}`;
    const copy = reps.create(
      repertorioFromList(base, list, { name, now: Date.now() }),
    );
    toast.show({
      label: `«${copy.name}» está en ${v.yours.toLowerCase()}.${
        base ? ' El original no cambia.' : ''
      }`,
      variant: 'success',
    });
  };
  const addSong = (song: IndexedSong, where: AddWhere) => {
    const base = list ?? [currentSong];
    const basePos = list ? pos : { current: 0, anchor: -1 };
    const at = where === 'next' ? nextSlot(basePos, base.length) : base.length;
    const item = {
      ...songNavItemFromEntry({ ...song.entry, filename: song.filename }),
      category: song.categoryKey,
    };
    const ok = applyEdit(
      { t: 'insert', item, at },
      {
        category: song.categoryKey,
        filename: song.filename,
        title: song.title,
      },
    );
    if (ok) {
      toast.show({
        label:
          where === 'next'
            ? `«${song.title}» va la siguiente`
            : `«${song.title}» al final de la lista`,
        variant: 'success',
      });
    }
  };
  // Tocarla ya, sin meterla: suelta, con la lista y su sitio guardados.
  const playSong = (song: IndexedSong) => {
    const at = list ? list.findIndex((s) => s.filename === song.filename) : -1;
    if (at >= 0) return goToIndex(at);
    if (song.filename === currentSong.filename) return;
    setOverlayPanel(null);
    const from = pos.current >= 0 ? pos.current : pos.anchor;
    onOpen(
      {
        filename: song.filename,
        firebaseCategory: song.categoryKey,
        currentIndex: undefined,
        anchor: list && from >= 0 ? String(from) : undefined,
        listCategory,
      },
      'next',
    );
  };

  // ── La hoja en páginas (iPad, si no cabe ni a columnas) ──
  // Deslizar, las flechas y el pedal pasan página; en el borde, canción.
  const [pages, setPages] = useState({ page: 0, count: 1 });
  const paged = pages.count > 1;
  const onSheetMessage = (data: unknown) => {
    const d = data as {
      type?: string;
      page?: number;
      count?: number;
      dir?: number;
    } | null;
    if (d?.type === 'sheet-pages') {
      const page = d.page ?? 0;
      const count = d.count ?? 1;
      // El mismo aviso otra vez no vuelve a pintar la pantalla.
      setPages((p) =>
        p.page === page && p.count === count ? p : { page, count },
      );
      return true;
    }
    if (d?.type === 'sheet-nav') {
      // La hoja ya pasó su última (o primera) página.
      if (paged) {
        if (d.dir === -1) onPrev();
        else onNext();
      }
      return true;
    }
    return onOtherMessage(data);
  };

  // ── La barra de abajo, según el sitio ──
  // Ancha: Lista · ⏮ · «Siguiente · …» delante y la Consola detrás. En el
  // móvil, la lista, ⏮ ⏭ con iconos y lo de siempre (`SongControls`).
  // ‹ › en la barra, solo en un repertorio o una playlist (o el directo): en
  // una categoría no hacen falta (usuario, 05/12/2026); deslizar sigue igual.
  const inSetlist = fromSelection || following || isMaster;
  const canNav = inSetlist && !!list && (nb.prev !== null || nb.next !== null);
  const hasPrevSong = nb.prev !== null;
  const hasNextSong = nb.next !== null;
  // Con sus marcas: «Siguiente · 🎺 Feliz Navidad 🎸».
  const nextSong = nb.next !== null ? list?.[nb.next] : undefined;
  const nextSongTitle = nextSong
    ? titleWithLeads(bareTitle(nextSong.title), leads.get(nextSong.filename))
    : '';
  const barLeading: BottomBarItem[] = [];
  const barTrailing: BottomBarItem[] = [];
  if (setlist) {
    barLeading.push({
      key: 'list',
      icon: 'format-list-numbered',
      label: listOpen ? 'Cerrar la lista' : 'Lista',
      active: listOpen,
      onPress: () => togglePanelOpen('list'),
    });
  }
  // En el móvil (ensayos), ⏮ ⏭ con iconos solos y los dos iguales: sin
  // título, que no cabe, pero a un toque (además de deslizar). Quien dirige
  // ya los tiene a 56 pt en la fila del directo, justo encima: dos veces eran
  // dos pares de flechas y empujaban fuera de la barra el resto de botones
  // (05/12/2026).
  const masterRowNav = isMaster && !consoleOpen;
  const phoneNav = !layout.isWide && canNav && !masterRowNav;
  if (phoneNav) {
    barLeading.push(
      {
        key: 'prev',
        icon: 'skip-previous',
        label: 'Canción anterior',
        disabled: !hasPrevSong,
        live: isMaster,
        onPress: onPrev,
      },
      {
        key: 'next',
        icon: 'skip-next',
        label: hasNextSong ? `Siguiente: ${nextSongTitle}` : 'Es la última',
        disabled: !hasNextSong,
        live: isMaster,
        onPress: onNext,
      },
    );
  }
  if (layout.isWide && canNav) {
    barLeading.push(
      {
        key: 'prev',
        icon: 'skip-previous',
        label: 'Canción anterior',
        disabled: !hasPrevSong,
        live: isMaster,
        onPress: onPrev,
      },
      {
        key: 'next',
        icon: 'skip-next',
        label: hasNextSong ? `Siguiente · ${nextSongTitle}` : 'Es la última',
        grow: true,
        strong: hasNextSong,
        disabled: !hasNextSong,
        live: isMaster,
        onPress: onNext,
      },
    );
  }
  if (isMaster && (layout.isWide || !ws.docked)) {
    // Su propio icono: el 📣 es el de los avisos de un toque (fila del
    // directo); la consola es un panel. Quieta al final aunque la barra se
    // deslice: es de directo y va a un toque.
    barTrailing.push({
      key: 'console',
      icon: 'space-dashboard',
      label: consoleOpen ? 'Cerrar la consola' : 'Consola del directo',
      active: consoleOpen,
      // En el iPad la fila del directo no sale (‹ › ya están en la barra):
      // el punto rojo recuerda que diriges.
      liveDot: layout.isWide,
      pin: true,
      onPress: () => togglePanelOpen('console'),
    });
  }

  // ── La disposición ──
  // Los paneles empiezan bajo la cabecera (en iOS es transparente y la
  // pantalla pasa por debajo; en Android y web ya empieza debajo).
  const panelTop =
    Platform.OS === 'ios'
      ? headerHeight > 0
        ? headerHeight
        : insets.top + 44
      : 0;
  const panelInsets = {
    // En iOS la cabecera transparente (atrás, ✓) flota también sobre el
    // panel suelto del móvil: empieza debajo de ella, no debajo de la hora.
    topInset:
      ws.docked || (Platform.OS === 'ios' && !readerMode)
        ? panelTop
        : Math.max(insets.top, spacing.sm),
    bottomInset: insets.bottom,
    floating: !ws.docked,
  };

  // La Lista: en su panel (con ✕) o dentro del modo mando (sin ✕).
  const renderSetlist = (place: {
    onClose?: () => void;
    width: number;
    topInset?: number;
    bottomInset?: number;
    floating?: boolean;
  }) =>
    setlist ? (
      <SetlistPanel
        title={setlist.title}
        kickerExtra={block?.time ?? undefined}
        countdown={showLive || listIsLive ? liveState?.countdown : null}
        caption={
          [block?.fill, setlist.caption].filter(Boolean).join(' · ') ||
          undefined
        }
        rows={setlist.rows}
        currentIndex={setlist.current}
        anchorIndex={setlist.anchor}
        looseTitle={setlist.loose}
        onSelect={
          !setlist.selectable ? undefined : showLive ? pickLive : goToIndex
        }
        onMove={
          editable && list
            ? (from, to) => applyEdit({ t: 'move', from, to })
            : undefined
        }
        onRemove={
          editable && list ? (at) => applyEdit({ t: 'remove', at }) : undefined
        }
        onAdd={editable ? () => setPickerOpen(true) : undefined}
        onSaveCopy={editable && list ? saveCopy : undefined}
        saveCopyText={saveCopyText}
        {...place}
      />
    ) : null;

  // El buscador para meter canciones: dentro del mando si está abierto (si
  // no, se abriría detrás de él).
  const picker = (
    <SongPickerSheet
      visible={pickerOpen}
      onClose={() => setPickerOpen(false)}
      onPlay={playSong}
      onAdd={editable ? addSong : undefined}
      inList={(f) => !!list?.some((s) => s.filename === f)}
    />
  );

  const renderWorkspace = (
    sheet: React.ReactNode,
    requestPage: (dir: number) => void,
  ) => (
    <>
      <AtrilWorkspace
        docked={ws.docked}
        left={
          setlist && listOpen
            ? renderSetlist({
                onClose: () => togglePanelOpen('list'),
                width: ws.listWidth,
                ...panelInsets,
              })
            : null
        }
        right={
          isMaster && consoleOpen ? (
            <LiveConsolePanel
              onClose={() => togglePanelOpen('console')}
              onExpand={() => {
                setOverlayPanel(null);
                setMandoOpen(true);
              }}
              width={ws.consoleWidth}
              {...panelInsets}
            />
          ) : null
        }
        onDismiss={() => setOverlayPanel(null)}
        // Sin cabecera, en Android y web la hoja empezaría bajo la barra de
        // estado (en iOS lo hace el contentInset de la hoja).
        centerStyle={
          readerMode && Platform.OS !== 'ios'
            ? { paddingTop: insets.top }
            : undefined
        }
      >
        {sheet}
        {paged && !readerMode ? (
          <PageBadge
            page={pages.page}
            count={pages.count}
            top={panelTop + spacing.sm}
            // Hacia delante; en la última, vuelve a la primera.
            onPress={() =>
              requestPage(
                pages.page >= pages.count - 1 ? -(pages.count - 1) : 1,
              )
            }
          />
        ) : null}
      </AtrilWorkspace>
      {readerMode ? (
        <ReaderPill
          onShowMenus={state.exitReaderMode}
          onPrev={hasPrevSong ? onPrev : undefined}
          onNext={hasNextSong ? onNext : undefined}
          nextTitle={layout.isWide && hasNextSong ? nextSongTitle : undefined}
          pageLabel={paged ? `${pages.page + 1} / ${pages.count}` : undefined}
          live={live.role !== 'off'}
          nav={hasPrevSong || hasNextSong}
        />
      ) : null}
      <LiveMando
        visible={mandoOpen && isMaster}
        onClose={() => setMandoOpen(false)}
        renderList={setlist ? (w) => renderSetlist({ width: w }) : null}
        currentTitle={bareTitle(currentSong.title)}
        nextTitle={hasNextSong ? nextSongTitle : undefined}
        onPrev={onPrev}
        onNext={onNext}
        hasPrev={hasPrevSong}
        hasNext={hasNextSong}
      >
        {picker}
      </LiveMando>
      {mandoOpen && isMaster ? null : picker}
    </>
  );

  return {
    isMaster,
    consoleOpen,
    /** El buscador está abierto (el teclado y el pedal, quietos). */
    pickerOpen,
    paged,
    onSheetMessage,
    barLeading,
    barTrailing,
    /** Con ⏮ ⏭ en la barra del móvil no cabe el afinador: va en «⋯». */
    tunerInMenu: phoneNav,
    renderWorkspace,
  };
}
