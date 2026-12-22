import { WEB_BASE_URL } from '@/constants/appLinks';
import { trackEvent } from '@/utils/analytics';
import { tramoTamano } from '@/constants/analyticsEvents';
import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
} from 'react';
import { View, Text, FlatList, Platform, TouchableOpacity } from 'react-native';
import { useToast } from '@/contexts/AppToastContext';
import { shareText } from '@/utils/shareText';
import { extractSongMedia } from '@/types/songMedia';
import {
  useNavigation,
  useRoute,
  useHeaderHeight,
} from 'expo-router/react-navigation';
import { MaterialIcons } from '@/components/ui/icons';

import { useSelectedSongs } from '@/contexts/SelectedSongsContext';
import { isEventCopy, repertoriosStore } from '@/services/repertorios';
import { useChoirSession } from '@/contexts/ChoirSessionContext';
import { useCatalogSongs } from '@/hooks/useCatalog';
import { useColorScheme } from '@/hooks/useColorScheme';
import { useResponsiveLayout } from '@/hooks/useResponsiveLayout';
import { useTabBarPaddingBottom } from '@/hooks/useTabBarClearance';
import { openCantoral } from '@/utils/cantoralNavigation';
import { isoDateLocal, targetSunday } from '@/utils/liturgicalDay';
import { songRouteParams } from '@/utils/songNavList';
import ProgressWithMessage from '@/components/ProgressWithMessage';

import { h } from '@/utils/haptics';
import PlaylistRow from '@/components/playlist/PlaylistRow';
import { createStyles } from '@/components/playlist/selectedSongsStyles';
import SundayReadingsSheet from '@/components/playlist/SundayReadingsSheet';
import { useChoirHistory } from '@/hooks/useChoirHistory';
import {
  PlaylistHeaderBar,
  type ViewMode,
} from '@/components/playlist/PlaylistHeaderBar';
import { DraggableManualRow } from '@/components/playlist/DraggableManualRow';
import ReorderableList, {
  ReorderableListReorderEvent,
} from 'react-native-reorderable-list';
import PlaylistActionsBottomSheet from '@/components/playlist/PlaylistActionsBottomSheet';
import ExportPdfModal from '@/components/playlist/ExportPdfModal';
import CodeInputModal from '@/components/playlist/CodeInputModal';
import ConfirmChoiceModal from '@/components/playlist/ConfirmChoiceModal';
import ShareQrModal from '@/components/playlist/ShareQrModal';
import PasswordPromptModal from '@/components/playlist/PasswordPromptModal';
import LiveBanner from '@/components/live/LiveBanner';
import ChoirSheet from '@/components/playlist/ChoirSheet';
import EmptyPlaylistState from '@/components/playlist/EmptyPlaylistState';
import ExportFileModal from '@/components/playlist/ExportFileModal';
import PlaylistSongContextMenu from '@/components/playlist/PlaylistSongContextMenu';

import {
  usePlaylistSharing,
  SHARED_PASSWORD,
} from '@/hooks/usePlaylistSharing';
import { cantoralHeaderTint } from '@/utils/cantoralHeader';
import { useSettings } from '@/contexts/SettingsContext';
import { useListVocab } from '@/hooks/useListVocab';
import { themeColors } from '@/constants/colors';
import type {
  CategorizedSongs,
  CodeDialogState,
  ConfirmDialogState,
  EnrichedSong,
  PendingOverwrite,
  QrModalState,
  Song,
  SongsData,
} from '@/screens/selected-songs/types';
import { usePlaylistCatalog } from '@/screens/selected-songs/usePlaylistCatalog';
import { buildPlaylistShareText } from '@/screens/selected-songs/playlistShareText';
import { usePlaylistFiles } from '@/screens/selected-songs/usePlaylistFiles';
import { usePlaylistCloudActions } from '@/screens/selected-songs/usePlaylistCloudActions';
import { usePlaylistLinkParams } from '@/screens/selected-songs/usePlaylistLinkParams';
import { buildPlaylistSheetSections } from '@/screens/selected-songs/playlistSheetSections';

/*
 * La pantalla de la selección («Tu selección»). Las piezas grandes viven en
 * `screens/selected-songs/` (catálogo, archivos, nube y coro, enlaces, menú
 * «⋯», texto para WhatsApp) y en `components/playlist/`; aquí queda el estado
 * de los diálogos, la cabecera y las listas.
 */
const SelectedSongsScreen: React.FC = () => {
  const {
    selectedSongs,
    isHydrated,
    addSong,
    removeSong,
    moveSong,
    isSongSelected,
    activeRepertorio,
  } = useSelectedSongs();
  // «Editar playlist» edita siempre una PLAYLIST: si lo activo es la copia de
  // trabajo de un repertorio de evento (se estaba tocando un bloque), se pasa
  // a la playlist destino (`12-playlists-y-eventos.md` §4).
  const editingEventCopy = !!activeRepertorio && isEventCopy(activeRepertorio);
  useEffect(() => {
    if (!editingEventCopy) return;
    repertoriosStore.setActive(repertoriosStore.ensurePlaylist().id);
  }, [editingEventCopy]);
  const choir = useChoirSession();
  const sung = useChoirHistory();
  // Escalar suelto a propósito: leer `choir.session?.current?.filename` DENTRO
  // de un callback hace que se infiera `choir.session` entera como dependencia,
  // así que el memo se rehace en cada latido del líder aunque la canción en
  // curso no cambie (mismo patrón que el `const uid = user?.uid` de TODO.md §2).
  const nowPlayingFilename = choir.session?.current?.filename;
  const { settings } = useSettings();
  const v = useListVocab();

  const navigation = useNavigation();
  const route = useRoute();
  const scheme = useColorScheme() || 'light';
  const isDark = scheme === 'dark';
  const layout = useResponsiveLayout();
  // Hueco de la barra de pestañas flotante al final de las tres listas.
  const tabBarBottom = useTabBarPaddingBottom(24);
  const listBottom = useMemo(
    () => ({ paddingBottom: tabBarBottom }),
    [tabBarBottom],
  );
  // En iOS el header es transparente (`headerTransparent`) y las FlatList lo
  // compensan con `contentInsetAdjustmentBehavior="automatic"`. La
  // `ReorderableList` (modo "Orden ajustado") NO respeta ese inset, así que su
  // contenido arrancaba bajo el header y al arrastrar la primera canción
  // quedaba tapada. Le damos el inset superior explícito.
  const headerHeight = useHeaderHeight();
  const reorderableTopInset = Platform.OS === 'ios' ? headerHeight : 0;
  const styles = useMemo(
    () => createStyles(scheme, layout.isWide, layout.readableMaxWidth),
    [scheme, layout.isWide, layout.readableMaxWidth],
  );
  const { data: catalogSongs, loading } = useCatalogSongs({ raw: true });
  const allSongsData = catalogSongs as SongsData;
  const { toast } = useToast();

  // Por defecto "Orden ajustado": es donde se reordena con drag & drop.
  const [viewMode, setViewMode] = useState<ViewMode>('manual');

  // Modales / sheets
  const [showActions, setShowActions] = useState(false);
  const [codeDialog, setCodeDialog] = useState<CodeDialogState>(null);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState>(null);
  const [qrModal, setQrModal] = useState<QrModalState>(null);
  const [pendingOverwrite, setPendingOverwrite] =
    useState<PendingOverwrite>(null);

  // Estado de "compartir": coro elegido, enlace con la nube, deshacer,
  // contraseña… todo vive en su propio hook (ver `usePlaylistSharing`).
  const sharing = usePlaylistSharing({
    onShowQr: (l) =>
      setQrModal({
        title: l.name ?? v.One,
        url: `${WEB_BASE_URL}/playlist?p=${l.code}`,
        code: l.code,
      }),
  });
  const link = sharing.link;

  const {
    allSongsMap,
    offlineFilenameResolver,
    offlineUrl,
    flatSelectedSongs,
    songIndexMap,
    categorized,
  } = usePlaylistCatalog(allSongsData, selectedSongs);

  // Contador que coincide con lo que realmente se ve en la lista. La lista
  // filtra canciones que no estén en el catálogo cargado, así que contar
  // `selectedSongs.length` daba descuadres (p. ej. "13" mostrando 12 filas).
  // Mientras el catálogo aún no ha cargado, caemos al total seleccionado para
  // no parpadear a 0.
  const visibleCount = allSongsData
    ? flatSelectedSongs.length
    : selectedSongs.length;

  // Si el maestro publica cambios en la playlist, refrescamos.
  useEffect(() => {
    if (choir.mode !== 'master') return;
    void choir.publishPlaylist(selectedSongs);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [choir.mode, selectedSongs]);

  // --- Acciones --------------------------------------------------------------

  const handleSongPress = useCallback(
    (song: Song) => {
      const completeSong = allSongsMap.get(song.filename);
      if (!completeSong) return;
      const index = songIndexMap.get(completeSong.filename) ?? -1;
      openCantoral(
        'SongDetail',
        songRouteParams({
          filename: completeSong.filename,
          list: flatSelectedSongs.map((s) => ({
            title: s.title,
            filename: s.filename,
            author: s.author,
            key: s.key,
            capo: s.capo,
            content: s.content,
            media: extractSongMedia(s) ?? undefined,
          })),
          currentIndex: index,
          source: 'selection',
          firebaseCategory: completeSong.originalCategoryKey || 'entrada',
        }),
      );
    },
    [allSongsMap, songIndexMap, flatSelectedSongs],
  );

  const handleShareText = useCallback(() => {
    const text = buildPlaylistShareText({
      viewMode,
      flatSelectedSongs,
      categorized,
      notation: settings.notation,
      link,
    });
    trackEvent('playlist_usada', {
      accion: 'compartida',
      tamano: tramoTamano(flatSelectedSongs.length),
    });
    // En escritorio se copia (es para pegarla en otro sitio); en móvil, hoja
    // del sistema. `shareText` no deja promesas rechazadas sueltas.
    shareText(text, {
      notify: (label) => toast.show({ label }),
      copiedLabel: 'Lista copiada al portapapeles',
      copyOnDesktop: true,
    });
  }, [
    viewMode,
    flatSelectedSongs,
    categorized,
    settings.notation,
    link,
    toast,
  ]);

  // Exportar (.mcm y PDF) e importar archivo.
  const files = usePlaylistFiles({
    selectedSongs,
    flatSelectedSongs,
    settings,
    toast,
    sharing,
    addSong,
    setConfirmDialog,
  });

  // Nube y coro en vivo por código.
  const cloud = usePlaylistCloudActions({
    selectedSongs,
    sharing,
    choir,
    toast,
    offlineUrl,
    offlineFilenameResolver,
    pendingOverwrite,
    setPendingOverwrite,
    setCodeDialog,
    setConfirmDialog,
    setQrModal,
  });

  // Al llegar por un enlace (?p, ?coro, ?c, ?d) o con ?hoja=….
  usePlaylistLinkParams({
    routeParams: route?.params,
    sharing,
    toast,
    handleJoinChoir: cloud.handleJoinChoir,
    allSongsData,
    offlineFilenameResolver,
    setCodeDialog,
  });

  // --- Reorden manual -------------------------------------------------------

  // Canción sobre la que está abierto el menú contextual (clic derecho en web).
  const [menuFilename, setMenuFilename] = useState<string | null>(null);

  const handleMoveUp = useCallback(
    (filename: string) => {
      const idx = flatSelectedSongs.findIndex((s) => s.filename === filename);
      if (idx > 0) moveSong(filename, idx - 1);
    },
    [flatSelectedSongs, moveSong],
  );

  const handleMoveDown = useCallback(
    (filename: string) => {
      const idx = flatSelectedSongs.findIndex((s) => s.filename === filename);
      if (idx >= 0 && idx < flatSelectedSongs.length - 1) {
        moveSong(filename, idx + 1);
      }
    },
    [flatSelectedSongs, moveSong],
  );

  // --- Acciones del sheet ---------------------------------------------------

  const hasSongs = flatSelectedSongs.length > 0;

  const [showSunday, setShowSunday] = useState(false);
  const openSunday = useCallback(() => setShowSunday(true), []);
  // Fuera del memo y como texto: la pestaña puede quedarse montada días y el
  // domingo cambia.
  const sunday = targetSunday(isoDateLocal());

  // El menú «⋯» (ver `playlistSheetSections.ts`).
  const { handleStartExportFile, handleStartExportPdf, handleImportFile } =
    files;
  const { handleDeleteFromCloud } = cloud;
  const sheetSections = useMemo(
    () =>
      buildPlaylistSheetSections({
        sharing,
        sung,
        choir,
        hasSongs,
        songCount: flatSelectedSongs.length,
        offlineUrl,
        sunday,
        openQr: setQrModal,
        openCodeDialog: setCodeDialog,
        onShareText: handleShareText,
        onExportPdf: handleStartExportPdf,
        onExportFile: handleStartExportFile,
        onImportFile: handleImportFile,
        onDeleteFromCloud: handleDeleteFromCloud,
        onOpenSundayReadings: openSunday,
      }),
    [
      sung,
      hasSongs,
      handleShareText,
      handleStartExportFile,
      handleStartExportPdf,
      handleImportFile,
      sharing,
      flatSelectedSongs.length,
      offlineUrl,
      choir,
      handleDeleteFromCloud,
      openSunday,
      sunday,
    ],
  );

  // --- Header ---------------------------------------------------------------

  /** Abre la hoja del coro por el paso que toque según si ya hay coro elegido. */
  const openChoirSheet = useCallback(
    (step: 'home' | 'save' = 'home') =>
      sharing.openSheet(sharing.myChoir ? step : 'choose'),
    [sharing],
  );

  // En iOS el header es transparente (casi negro / blanco según el modo); en
  // Android y web es la barra amarilla del cantoral, donde el blanco no se lee.
  const headerIconColor =
    Platform.OS === 'ios'
      ? themeColors(isDark).headerTint
      : cantoralHeaderTint(isDark);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <View style={styles.headerActions}>
          {/* El coro a un toque: es el camino principal para traer y dejar
              playlists, así que no puede vivir escondido en el menú. */}
          <TouchableOpacity
            onPress={() => openChoirSheet()}
            style={styles.headerIconBtn}
            hitSlop={6}
            accessibilityLabel="Playlists del coro"
          >
            <MaterialIcons name="groups" size={24} color={headerIconColor} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setShowActions(true)}
            style={styles.headerIconBtn}
            hitSlop={6}
            accessibilityLabel="Acciones"
          >
            <MaterialIcons
              name="more-horiz"
              size={24}
              color={headerIconColor}
            />
          </TouchableOpacity>
        </View>
      ),
    });
  }, [navigation, headerIconColor, styles, openChoirSheet]);

  // --- Render ---------------------------------------------------------------

  const headerComponent = useMemo(
    () => (
      <PlaylistHeaderBar
        visibleCount={visibleCount}
        link={link}
        isSynced={sharing.isSynced}
        onPressStatus={() => openChoirSheet('save')}
        onClear={sharing.clearWithUndo}
        viewMode={viewMode}
        setViewMode={setViewMode}
        styles={styles}
        showSungLegend={sung.enabled}
      />
    ),
    [
      sung.enabled,
      visibleCount,
      link,
      sharing.isSynced,
      sharing.clearWithUndo,
      openChoirSheet,
      viewMode,
      setViewMode,
      styles,
    ],
  );

  // ⚡ Bolt: Memoized render functions for FlatList items using `useCallback`.
  // This preserves referential equality across parent renders, preventing the entire list
  // from unnecessarily unmounting and remounting its child components when state changes.
  const renderCategoryGroup = useCallback(
    ({ item }: { item: CategorizedSongs }) => (
      <View style={styles.categoryContainer}>
        <Text style={styles.categoryTitle}>{item.categoryTitle}</Text>
        {item.data.map((song) => {
          const isNow = nowPlayingFilename === song.filename;
          return (
            <PlaylistRow
              key={song.filename}
              song={song}
              transpose={song.transpose}
              capoOverride={song.capoOverride}
              isNowPlaying={isNow}
              onPress={() => handleSongPress(song)}
              onRemove={() => removeSong(song.filename)}
            />
          );
        })}
      </View>
    ),
    [
      nowPlayingFilename,
      handleSongPress,
      removeSong,
      styles.categoryContainer,
      styles.categoryTitle,
    ],
  );

  const manualRowProps = useCallback(
    (
      item: EnrichedSong,
      index: number,
    ): React.ComponentProps<typeof PlaylistRow> => ({
      song: item,
      transpose: item.transpose,
      capoOverride: item.capoOverride,
      position: index + 1,
      showReorderControls: true,
      canMoveUp: index > 0,
      canMoveDown: index < flatSelectedSongs.length - 1,
      onMoveUp: () => handleMoveUp(item.filename),
      onMoveDown: () => handleMoveDown(item.filename),
      onContextMenu: () => setMenuFilename(item.filename),
      isNowPlaying: nowPlayingFilename === item.filename,
      onPress: () => handleSongPress(item),
      onRemove: () => removeSong(item.filename),
    }),
    [
      flatSelectedSongs.length,
      handleMoveUp,
      handleMoveDown,
      handleSongPress,
      removeSong,
      nowPlayingFilename,
      setMenuFilename,
    ],
  );

  const renderManualItem = useCallback(
    ({ item, index }: { item: EnrichedSong; index: number }) => (
      <PlaylistRow {...manualRowProps(item, index)} />
    ),
    [manualRowProps],
  );

  const renderDraggableManualItem = useCallback(
    ({ item, index }: { item: EnrichedSong; index: number }) => (
      <DraggableManualRow {...manualRowProps(item, index)} />
    ),
    [manualRowProps],
  );

  const handleReorder = ({ from, to }: ReorderableListReorderEvent) => {
    const song = flatSelectedSongs[from];
    if (!song || from === to) return;
    h.select();
    moveSong(song.filename, to);
  };

  const isEmpty = selectedSongs.length === 0;

  if (loading && selectedSongs.length === 0 && isHydrated) {
    return <ProgressWithMessage message="Cargando canciones..." />;
  }

  return (
    <View style={styles.container}>
      {isEmpty ? (
        <>
          <LiveBanner />
          <EmptyPlaylistState
            styles={styles}
            isDark={isDark}
            bottomPadding={tabBarBottom}
            myChoir={sharing.myChoir}
            onOpenChoir={() => openChoirSheet()}
            onEnterCode={() => setCodeDialog({ variant: 'cloud-download' })}
            onImportFile={handleImportFile}
          />
        </>
      ) : viewMode === 'manual' ? (
        Platform.OS === 'web' ? (
          // En web no hay drag & drop (la lista reordenable usa gestos
          // nativos); se reordena con las flechas ↑/↓ de cada fila.
          <FlatList
            data={flatSelectedSongs}
            renderItem={renderManualItem}
            keyExtractor={(it) => it.filename}
            ListHeaderComponent={headerComponent}
            contentContainerStyle={[styles.listContentContainer, listBottom]}
            contentInsetAdjustmentBehavior="automatic"
            showsVerticalScrollIndicator={false}
          />
        ) : (
          <ReorderableList
            data={flatSelectedSongs}
            onReorder={handleReorder}
            renderItem={renderDraggableManualItem}
            keyExtractor={(it) => it.filename}
            ListHeaderComponent={headerComponent}
            contentContainerStyle={[
              styles.listContentContainer,
              listBottom,
              { paddingTop: reorderableTopInset },
            ]}
            contentInsetAdjustmentBehavior="never"
            showsVerticalScrollIndicator={false}
          />
        )
      ) : (
        <FlatList
          data={categorized}
          renderItem={renderCategoryGroup}
          keyExtractor={(it) => it.categoryKey}
          ListHeaderComponent={headerComponent}
          contentContainerStyle={[styles.listContentContainer, listBottom]}
          contentInsetAdjustmentBehavior="automatic"
          showsVerticalScrollIndicator={false}
        />
      )}

      <SundayReadingsSheet
        visible={showSunday}
        onClose={() => setShowSunday(false)}
        songsData={allSongsData}
        isSelected={isSongSelected}
        onAdd={addSong}
        onRemove={removeSong}
      />
      <PlaylistActionsBottomSheet
        visible={showActions}
        sections={sheetSections}
        onClose={() => setShowActions(false)}
        title={
          choir.mode === 'master'
            ? 'Diriges al coro'
            : choir.mode !== 'off'
              ? 'Sigues al coro'
              : v.One
        }
      />

      {/* Menú contextual (clic derecho en web) sobre una canción de la lista */}
      <PlaylistSongContextMenu
        filename={menuFilename}
        songs={flatSelectedSongs}
        onClose={() => setMenuFilename(null)}
        onMoveUp={handleMoveUp}
        onMoveDown={handleMoveDown}
        onRemove={removeSong}
      />

      {codeDialog ? (
        <CodeInputModal
          visible
          variant={codeDialog.variant}
          initialCode={codeDialog.initial}
          onClose={() => setCodeDialog(null)}
          onScanOffline={
            codeDialog.variant === 'cloud-download'
              ? cloud.handleScannedOfflinePlaylist
              : undefined
          }
          onScanChoir={
            codeDialog.variant === 'cloud-download'
              ? cloud.handleScannedChoirQr
              : undefined
          }
          onSubmit={async (code, name) => {
            const fn = cloud.submitForVariant(
              codeDialog.variant,
              codeDialog.initial,
            );
            try {
              await fn(code, name);
            } catch (e: any) {
              if (e?.message === '__handled__') return;
              throw e;
            }
          }}
        />
      ) : null}

      {confirmDialog ? (
        <ConfirmChoiceModal
          visible
          title={confirmDialog.title}
          description={confirmDialog.description}
          actions={confirmDialog.actions}
          onClose={() => setConfirmDialog(null)}
        />
      ) : null}

      {qrModal ? (
        <ShareQrModal
          visible
          title={qrModal.title}
          url={qrModal.url}
          code={qrModal.code}
          offlineUrl={qrModal.offlineUrl}
          defaultMode={qrModal.defaultMode}
          onRequestUpload={cloud.handleQrRequestUpload}
          onClose={() => setQrModal(null)}
        />
      ) : null}

      {/* Hoja del coro: elegir coro, importar la última, histórico, guardar y
          dirigir/seguir en vivo. Es el camino principal; los códigos quedan
          como opción secundaria dentro del menú de acciones. */}
      <ChoirSheet
        visible={sharing.sheetStep !== null}
        initialStep={sharing.sheetStep ?? 'home'}
        myChoir={sharing.myChoir}
        onChooseChoir={sharing.setMyChoir}
        songCount={flatSelectedSongs.length}
        link={link}
        playlistName={activeRepertorio?.name}
        isSynced={sharing.isSynced}
        identity={sharing.identity}
        liveMode={choir.mode}
        liveKey={choir.code}
        onImport={(entry, c) => void sharing.importEntry(entry, c)}
        onSaveNew={(name, c) => void sharing.saveNew(name, c)}
        onSaveUpdate={sharing.saveUpdate}
        onLead={sharing.lead}
        onJoinLive={(c, session) => void sharing.joinLive(c, session)}
        onLeaveLive={sharing.leaveLive}
        onClose={sharing.closeSheet}
      />

      {/* Contraseña compartida ('coco'): machacar la playlist de otra persona
          o quitarle el mando al líder de un coro. */}
      {sharing.passwordRequest ? (
        <PasswordPromptModal
          visible
          title={sharing.passwordRequest.title}
          description={sharing.passwordRequest.description}
          expectedPassword={SHARED_PASSWORD}
          confirmLabel={sharing.passwordRequest.confirmLabel}
          onSuccess={sharing.passwordRequest.onSuccess}
          onClose={sharing.dismissPassword}
        />
      ) : null}

      {pendingOverwrite ? (
        <PasswordPromptModal
          visible
          title={`¿Sustituir ${v.theOne}?`}
          description={`El código ${pendingOverwrite.code} ya tiene ${v.aOne}. Para sustituirla hace falta la contraseña del coro.`}
          expectedPassword={SHARED_PASSWORD}
          confirmLabel="Sobrescribir"
          onSuccess={() => void cloud.handleConfirmOverwrite()}
          onClose={() => setPendingOverwrite(null)}
        />
      ) : null}

      {/* Modal de exportar a archivo (nombre del .mcm). */}
      <ExportFileModal
        visible={files.showExportFileModal}
        fileName={files.exportFileName}
        onChangeFileName={files.setExportFileName}
        onClose={() => files.setShowExportFileModal(false)}
        onConfirm={files.handleConfirmExportFile}
      />

      <ExportPdfModal
        visible={files.showExportPdfModal}
        initialName={files.exportPdfDefaultName}
        songCount={flatSelectedSongs.length}
        defaultCompact={settings.compactView}
        onClose={() => files.setShowExportPdfModal(false)}
        onSubmit={files.handleConfirmExportPdf}
      />
    </View>
  );
};

export default SelectedSongsScreen;
