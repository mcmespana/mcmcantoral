/**
 * El Atril alrededor de la letra (`utils/songWorkspace.ts`), sacado de
 * `SongDetailScreen` para que la pantalla solo lo enchufe:
 *
 * - `useAtrilState`: «Solo la letra» (se guarda en los ajustes y sigue
 *   puesto al pasar de canción) y el panel que flota encima. Va arriba en la
 *   pantalla porque la cabecera lo usa.
 * - `useAtril`: la Lista, la Consola, las páginas de la hoja, los botones de
 *   la barra y la disposición (acoplada o flotando, más la píldora).
 */
import React, { useCallback, useMemo, useState } from 'react';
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
import { useLive } from '@/contexts/LiveContext';
import { useSettings } from '@/contexts/SettingsContext';
import { useListVocab } from '@/hooks/useListVocab';
import type { ResponsiveLayout } from '@/hooks/useResponsiveLayout';
import {
  bareTitle,
  setlistFor,
  songWorkspace,
  togglePanel,
} from '@/utils/songWorkspace';
import type { SongNavItem } from '@/utils/songNavList';
import spacing from '@/constants/spacing';

export type OverlayPanel = 'list' | 'console' | null;

export function useAtrilState() {
  const { settings, setSettings } = useSettings();
  const [overlayPanel, setOverlayPanel] = useState<OverlayPanel>(null);
  const enterReaderMode = useCallback(() => {
    setOverlayPanel(null);
    setSettings({ readerMode: true });
  }, [setSettings]);
  const exitReaderMode = useCallback(
    () => setSettings({ readerMode: false }),
    [setSettings],
  );
  return {
    readerMode: settings.readerMode,
    overlayPanel,
    setOverlayPanel,
    enterReaderMode,
    exitReaderMode,
  };
}

export type AtrilState = ReturnType<typeof useAtrilState>;

export function useAtril({
  state,
  layout,
  navigationList,
  currentIndex,
  fromSelection,
  onPrev,
  onNext,
  onGoTo,
  onOtherMessage,
}: {
  state: AtrilState;
  layout: ResponsiveLayout;
  navigationList?: SongNavItem[];
  currentIndex?: number;
  fromSelection: boolean;
  onPrev: () => void;
  onNext: () => void;
  /** Ir a la canción `i` de la lista (con la animación de pasar). */
  onGoTo: (i: number, dir: 'next' | 'prev') => void;
  /** Lo que la hoja manda y no es del Atril (los apuntes). */
  onOtherMessage: (data: unknown) => boolean | void;
}) {
  const { readerMode, overlayPanel, setOverlayPanel, enterReaderMode } = state;
  const { settings, setSettings } = useSettings();
  const live = useLive();
  const v = useListVocab();
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();

  // ── La Lista ──
  const liveState = live.view.state;
  const isMaster = live.role === 'master';
  const following = live.role === 'follower' && !live.free;
  const setlist = useMemo(
    () =>
      setlistFor({
        followed: following ? liveState?.repertorio : null,
        followedIndex: liveState?.index,
        navigationList,
        currentIndex,
        masterRepertorioName: isMaster
          ? (liveState?.repertorio?.name ?? '')
          : null,
        selectionName: v.One,
        fromSelection,
      }),
    [
      following,
      liveState?.repertorio,
      liveState?.index,
      navigationList,
      currentIndex,
      isMaster,
      v.One,
      fromSelection,
    ],
  );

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
    const n = navigationList?.length ?? 0;
    if (typeof currentIndex !== 'number' || i === currentIndex) return;
    if (i < 0 || i >= n) return;
    setOverlayPanel(null);
    onGoTo(i, i > currentIndex ? 'next' : 'prev');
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
      setPages({ page: d.page ?? 0, count: d.count ?? 1 });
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
  // Ancha: Lista · ‹ · «Siguiente · …» delante y Consola · Solo la letra
  // detrás. En el móvil, la lista (si la hay) y lo de siempre.
  const navCount = navigationList?.length ?? 0;
  const at = typeof currentIndex === 'number' ? currentIndex : -1;
  const canNav = navCount > 1 && at >= 0;
  const hasPrevSong = canNav && at > 0;
  const hasNextSong = canNav && at < navCount - 1;
  const nextSongTitle = hasNextSong
    ? bareTitle(navigationList?.[at + 1]?.title ?? '')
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
  if (layout.isWide && canNav) {
    barLeading.push(
      {
        key: 'prev',
        icon: 'chevron-left',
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
    barTrailing.push({
      key: 'console',
      icon: 'campaign',
      label: consoleOpen ? 'Cerrar la consola' : 'Consola del directo',
      active: consoleOpen,
      onPress: () => togglePanelOpen('console'),
    });
  }
  if (layout.isWide) {
    barTrailing.push({
      key: 'reader',
      icon: 'fit-screen',
      label: 'Solo la letra',
      onPress: enterReaderMode,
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
    topInset: ws.docked ? panelTop : Math.max(insets.top, spacing.sm),
    bottomInset: insets.bottom,
    floating: !ws.docked,
  };

  const renderWorkspace = (
    sheet: React.ReactNode,
    requestPage: (dir: 1 | -1) => void,
  ) => (
    <>
      <AtrilWorkspace
        docked={ws.docked}
        left={
          setlist && listOpen ? (
            <SetlistPanel
              title={setlist.title}
              caption={setlist.caption}
              rows={setlist.rows}
              currentIndex={setlist.current}
              onSelect={setlist.selectable ? goToIndex : undefined}
              onClose={() => togglePanelOpen('list')}
              width={ws.listWidth}
              {...panelInsets}
            />
          ) : null
        }
        right={
          isMaster && consoleOpen ? (
            <LiveConsolePanel
              onClose={() => togglePanelOpen('console')}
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
            onPress={() => requestPage(1)}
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
        />
      ) : null}
    </>
  );

  return {
    isMaster,
    consoleOpen,
    paged,
    onSheetMessage,
    barLeading,
    barTrailing,
    renderWorkspace,
  };
}
