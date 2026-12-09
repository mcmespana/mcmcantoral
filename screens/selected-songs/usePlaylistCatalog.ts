/**
 * La selección cruzada con el catálogo: mapas filename → canción, la lista
 * ordenada, la agrupación por categoría y el QR offline. Salió de
 * `SelectedSongsScreen` tal cual (mismos memos, mismas dependencias).
 */
import { useCallback, useMemo } from 'react';
import { APP_SCHEME } from '@/constants/appLinks';
import type { SelectedSong } from '@/contexts/SelectedSongsContext';
import {
  encodeOfflinePlaylist,
  parseSongNumber,
  type FilenameResolver,
} from '@/utils/offlinePlaylist';
import type {
  CatalogSong,
  CategorizedSongs,
  EnrichedSong,
  SongsData,
} from '@/screens/selected-songs/types';

export function usePlaylistCatalog(
  allSongsData: SongsData,
  selectedSongs: SelectedSong[],
) {
  // Mapa filename → datos completos de la canción (con categoría original).
  const allSongsMap = useMemo(() => {
    const map = new Map<string, CatalogSong>();
    if (!allSongsData) return map;
    for (const [categoryKey, categoryData] of Object.entries(allSongsData)) {
      categoryData.songs.forEach((song) => {
        map.set(song.filename, { ...song, originalCategoryKey: categoryKey });
      });
    }
    return map;
  }, [allSongsData]);

  // --- QR offline -----------------------------------------------------------
  // Resuelve filename → (categoría, número) para CODIFICAR la playlist offline.
  const resolveSongInfo = useCallback(
    (filename: string) => {
      const meta = allSongsMap.get(filename);
      if (!meta) return null;
      return {
        categoryKey: meta.originalCategoryKey,
        number: parseSongNumber(meta.title, filename),
      };
    },
    [allSongsMap],
  );

  // Resuelve (categoría, número) → filename para DECODIFICAR un QR offline
  // contra el catálogo cacheado del dispositivo.
  const offlineFilenameResolver = useMemo<FilenameResolver>(() => {
    const byCatNum = new Map<string, string>();
    if (allSongsData) {
      for (const [categoryKey, cat] of Object.entries(allSongsData)) {
        cat.songs.forEach((song) => {
          const n = parseSongNumber(song.title, song.filename);
          if (n != null) {
            const key = `${categoryKey}:${n}`;
            if (!byCatNum.has(key)) byCatNum.set(key, song.filename);
          }
        });
      }
    }
    return {
      resolveCategory: (categoryKey, number) =>
        byCatNum.get(`${categoryKey}:${number}`) ?? null,
      hasFilename: (filename) => allSongsMap.has(filename),
    };
  }, [allSongsData, allSongsMap]);

  // URL del QR offline con la playlist entera embebida.
  const offlineUrl = useMemo(() => {
    if (selectedSongs.length === 0) return undefined;
    const payload = encodeOfflinePlaylist(selectedSongs, resolveSongInfo);
    return `${APP_SCHEME}playlist?d=${encodeURIComponent(payload)}`;
  }, [selectedSongs, resolveSongInfo]);

  // Datos enriquecidos de la selección, ordenados por el campo `order`.
  const enrichedSelected = useMemo(() => {
    return selectedSongs
      .map((sel) => {
        const meta = allSongsMap.get(sel.filename);
        if (!meta) return null;
        return {
          ...meta,
          transpose: sel.transpose,
          capoOverride: sel.capoOverride ?? null,
          order: sel.order,
        };
      })
      .filter((s): s is EnrichedSong => s !== null);
  }, [selectedSongs, allSongsMap]);

  // Lista plana ordenada (para modo "manual") y para navegación entre canciones.
  const flatSelectedSongs = useMemo(
    () => [...enrichedSelected].sort((a, b) => a.order - b.order),
    [enrichedSelected],
  );

  const songIndexMap = useMemo(() => {
    const m = new Map<string, number>();
    flatSelectedSongs.forEach((s, i) => m.set(s.filename, i));
    return m;
  }, [flatSelectedSongs]);

  // Agrupación por categoría (modo "category").
  const categorized = useMemo<CategorizedSongs[]>(() => {
    if (!allSongsData) return [];
    const out: CategorizedSongs[] = [];
    for (const [categoryKey, categoryData] of Object.entries(allSongsData)) {
      const selectedInCat = enrichedSelected
        .filter((s) => s.originalCategoryKey === categoryKey)
        .sort((a, b) => a.filename.localeCompare(b.filename));
      if (selectedInCat.length > 0) {
        out.push({
          categoryKey,
          categoryTitle: categoryData.categoryTitle,
          data: selectedInCat,
        });
      }
    }
    out.sort((a, b) => a.categoryTitle.localeCompare(b.categoryTitle));
    return out;
  }, [allSongsData, enrichedSelected]);

  return {
    allSongsMap,
    offlineFilenameResolver,
    offlineUrl,
    flatSelectedSongs,
    songIndexMap,
    categorized,
  };
}
