/**
 * Archivos de la playlist: exportar `.mcm`, exportar a PDF e importar un
 * `.mcm`. Estado y manejadores sacados tal cual de `SelectedSongsScreen`.
 */
import { useCallback, useState } from 'react';
import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import { PLAYLIST_UTI } from '@/constants/appLinks';
import type { PdfExportConfig } from '@/components/playlist/ExportPdfModal';
import type {
  SelectedSong,
  useSelectedSongs,
} from '@/contexts/SelectedSongsContext';
import type { SongSettings } from '@/contexts/SettingsContext';
import { repertoriosStore } from '@/services/repertorios';
import { logger } from '@/utils/logger';
import { buildPlaylistPdfHtml } from '@/utils/playlistPdfHtml';
import { defaultPlaylistName } from '@/utils/playlistCodes';
import { printWhenReady } from '@/utils/printWhenReady';
import {
  repertorioShareExtras,
  type ConfirmDialogState,
  type EnrichedSong,
  type PlaylistSharing,
  type SetState,
  type Toast,
} from '@/screens/selected-songs/types';

/**
 * Importa una lista desde texto JSON. Soporta:
 *  - v2: { version: 2, songs: SelectedSong[] }
 *  - v1: string[]
 */
export function importFromJson(raw: string): SelectedSong[] | null {
  try {
    const parsed = JSON.parse(raw);
    if (parsed && parsed.version === 2 && Array.isArray(parsed.songs)) {
      return parsed.songs as SelectedSong[];
    }
    if (Array.isArray(parsed)) {
      const now = Date.now();
      return parsed.map((filename: string, i: number) => ({
        filename,
        transpose: 0,
        order: i,
        addedAt: now + i,
      }));
    }
    return null;
  } catch {
    return null;
  }
}

/** Guarda el `.mcm` (descarga en web, hoja de compartir en móvil). */
async function writeMcmFile(fileName: string, payload: string) {
  if (Platform.OS === 'web') {
    const blob = new Blob([payload], { type: 'application/octet-stream' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => window.URL.revokeObjectURL(url), 1000);
  } else {
    const path = FileSystem.cacheDirectory + fileName;
    await FileSystem.writeAsStringAsync(path, payload, {
      encoding: FileSystem.EncodingType.UTF8,
    });
    await Sharing.shareAsync(path, {
      mimeType: 'application/octet-stream',
      dialogTitle: 'Compartir playlist',
      UTI: PLAYLIST_UTI,
    });
  }
}

/** Genera el PDF en móvil (expo-print) y abre la hoja de compartir. */
async function shareNativePdf(html: string, playlistName: string) {
  const Print = await import('expo-print');
  const { uri } = await Print.printToFileAsync({
    html,
    base64: false,
    // A4 en puntos (72 PPI); sin esto expo-print asume US Letter.
    width: 595,
    height: 842,
    // iOS ignora el `margin` de @page del CSS, así que ahí los
    // márgenes van por opción nativa (expo-print solo la aplica en
    // iOS; Android sí respeta el @page del HTML).
    margins: { top: 51, bottom: 51, left: 45, right: 45 },
  });
  const safeName =
    playlistName
      .replace(/[^\p{L}\p{N}\-_ ]/gu, '')
      .trim()
      .slice(0, 60) || 'Playlist';
  const finalPath = FileSystem.cacheDirectory + `${safeName}.pdf`;
  try {
    await FileSystem.moveAsync({ from: uri, to: finalPath });
  } catch {
    // Si el move falla (ya existe), simplemente usamos el original.
  }
  const sharePath = (await FileSystem.getInfoAsync(finalPath)).exists
    ? finalPath
    : uri;
  await Sharing.shareAsync(sharePath, {
    mimeType: 'application/pdf',
    dialogTitle: 'Compartir playlist en PDF',
    UTI: 'com.adobe.pdf',
  });
}

type AddSong = ReturnType<typeof useSelectedSongs>['addSong'];

export function usePlaylistFiles({
  selectedSongs,
  flatSelectedSongs,
  settings,
  toast,
  sharing,
  addSong,
  setConfirmDialog,
}: {
  selectedSongs: SelectedSong[];
  flatSelectedSongs: EnrichedSong[];
  settings: SongSettings;
  toast: Toast;
  sharing: PlaylistSharing;
  addSong: AddSong;
  setConfirmDialog: SetState<ConfirmDialogState>;
}) {
  const [showExportFileModal, setShowExportFileModal] = useState(false);
  const [exportFileName, setExportFileName] = useState('');
  const [showExportPdfModal, setShowExportPdfModal] = useState(false);
  const [exportPdfDefaultName, setExportPdfDefaultName] = useState('');

  const handleStartExportFile = useCallback(() => {
    setExportFileName(defaultPlaylistName());
    setShowExportFileModal(true);
  }, []);

  const handleConfirmExportFile = useCallback(async () => {
    try {
      const fileName = `${exportFileName}.mcm`;
      // `.mcm`: `version: 2` + `songs` para MCM App, y el repertorio entero
      // (`items`, nombre, evento) para MCM Cantoral. MCM App ignora lo demás.
      const payload = JSON.stringify({
        version: 2,
        createdAt: Date.now(),
        songs: selectedSongs,
        ...repertorioShareExtras(),
        ...(repertoriosStore.getActive()?.name
          ? { name: repertoriosStore.getActive()!.name }
          : {}),
      });
      await writeMcmFile(fileName, payload);
      setShowExportFileModal(false);
      toast.show({ label: 'Playlist exportada' });
    } catch (err) {
      logger.error('Error exportando playlist', err);
      setShowExportFileModal(false);
      toast.show({ label: 'Error al exportar' });
    }
  }, [exportFileName, selectedSongs, toast]);

  // --- Exportar a PDF -------------------------------------------------------

  const handleStartExportPdf = useCallback(() => {
    setExportPdfDefaultName(defaultPlaylistName());
    setShowExportPdfModal(true);
  }, []);

  const handleConfirmExportPdf = useCallback(
    async (cfg: PdfExportConfig) => {
      try {
        if (flatSelectedSongs.length === 0) {
          toast.show({ label: 'Playlist vacía' });
          setShowExportPdfModal(false);
          return;
        }
        const html = buildPlaylistPdfHtml({
          playlistName: cfg.playlistName,
          songs: flatSelectedSongs.map((s) => ({
            title: s.title,
            author: s.author,
            key: s.key,
            capo: s.capo,
            capoOverride: s.capoOverride,
            content: s.content,
            transpose: s.transpose,
          })),
          notation: settings.notation,
          pageBreakPerSong: cfg.pageBreakPerSong,
          showChords: cfg.showChords,
          lyricsFontPt: cfg.lyricsFontPt,
          printedDate: cfg.printedDate,
          compact: cfg.compact,
          twoColumns: cfg.twoColumns,
          // El estribillo y los números, como los tiene en la app.
          chorusStyle: settings.chorusStyle,
          chorusLabel: settings.chorusLabel,
          verseNumbers: settings.verseNumbers,
        });

        if (Platform.OS === 'web') {
          // Abre una nueva pestaña con el HTML listo para imprimir/PDF.
          const w = window.open('', '_blank');
          if (!w) {
            toast.show({
              label: 'Permite las ventanas emergentes para exportar',
            });
            return;
          }
          w.document.open();
          w.document.write(html);
          // Imprime cuando la hoja y la fuente (Inter) han llegado, no a
          // ciegas: los saltos de página se calculan para Inter. Se engancha
          // antes de `close()`, que es lo que dispara el `load`.
          void printWhenReady(w);
          w.document.close();
        } else {
          await shareNativePdf(html, cfg.playlistName);
        }
        setShowExportPdfModal(false);
        toast.show({ label: 'PDF listo' });
      } catch (err) {
        logger.error('Error exportando PDF', err);
        toast.show({ label: 'No se pudo generar el PDF' });
      }
    },
    [
      flatSelectedSongs,
      settings.notation,
      settings.chorusStyle,
      settings.chorusLabel,
      settings.verseNumbers,
      toast,
    ],
  );

  /**
   * Importación desde ARCHIVO (.mcm). Es el único sitio donde seguimos
   * preguntando "reemplazar o añadir": un archivo suele ser un trozo de
   * repertorio que quieres juntar con lo tuyo, mientras que una playlist del
   * coro o de un enlace es "la lista de hoy" y ahí reemplazar y ofrecer
   * deshacer es más rápido y menos confuso.
   */
  const askMergeOrReplace = useCallback(
    (imported: SelectedSong[]) => {
      if (selectedSongs.length === 0) {
        sharing.replaceWithUndo(
          imported,
          `Playlist importada (${imported.length} canciones)`,
          null,
        );
        return;
      }
      setConfirmDialog({
        title: 'Ya tienes una playlist',
        description: `Tu lista actual tiene ${selectedSongs.length} canciones. La importada tiene ${imported.length}.`,
        actions: [
          {
            label: 'Reemplazar la mía',
            variant: 'primary',
            onPress: () => {
              setConfirmDialog(null);
              sharing.replaceWithUndo(imported, 'Playlist reemplazada', null);
            },
          },
          {
            label: 'Añadir las nuevas',
            variant: 'secondary',
            onPress: () => {
              setConfirmDialog(null);
              const existing = new Set(selectedSongs.map((s) => s.filename));
              imported.forEach((s) => {
                if (!existing.has(s.filename)) {
                  addSong(s.filename, {
                    transpose: s.transpose,
                    categoryHint: s.categoryHint,
                  });
                }
              });
              toast.show({ label: 'Canciones añadidas' });
            },
          },
          {
            label: 'Cancelar',
            variant: 'secondary',
            onPress: () => setConfirmDialog(null),
          },
        ],
      });
    },
    [selectedSongs, sharing, addSong, toast, setConfirmDialog],
  );

  const handleImportFile = useCallback(async () => {
    const valid = ['.mcm', '.json', '.mcmsongs'];
    const isValid = (n: string) =>
      valid.some((ext) => n.toLowerCase().endsWith(ext));
    try {
      if (Platform.OS === 'web') {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.mcm,.json,.mcmsongs';
        input.onchange = async () => {
          if (!input.files || input.files.length === 0) return;
          const file = input.files[0];
          if (file.name && !isValid(file.name)) {
            toast.show({ label: 'Selecciona un archivo .mcm' });
            return;
          }
          const text = await file.text();
          const songs = importFromJson(text);
          if (!songs || songs.length === 0) {
            toast.show({ label: 'Archivo vacío o inválido' });
            return;
          }
          askMergeOrReplace(songs);
        };
        input.click();
      } else {
        const res = await DocumentPicker.getDocumentAsync({
          type: ['application/json', 'application/octet-stream'],
        });
        if (res.canceled || !res.assets || res.assets.length === 0) return;
        const file = res.assets[0];
        if (file.name && !isValid(file.name)) {
          toast.show({ label: 'Selecciona un archivo .mcm' });
          return;
        }
        const content = await FileSystem.readAsStringAsync(file.uri, {
          encoding: FileSystem.EncodingType.UTF8,
        });
        const songs = importFromJson(content);
        if (!songs || songs.length === 0) {
          toast.show({ label: 'Archivo vacío o inválido' });
          return;
        }
        askMergeOrReplace(songs);
      }
    } catch (err) {
      logger.error('Error importando playlist', err);
      toast.show({ label: 'Error al importar' });
    }
  }, [askMergeOrReplace, toast]);

  return {
    showExportFileModal,
    setShowExportFileModal,
    exportFileName,
    setExportFileName,
    showExportPdfModal,
    setShowExportPdfModal,
    exportPdfDefaultName,
    handleStartExportFile,
    handleConfirmExportFile,
    handleStartExportPdf,
    handleConfirmExportPdf,
    handleImportFile,
  };
}
