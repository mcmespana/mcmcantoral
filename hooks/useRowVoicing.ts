/**
 * La segunda línea de cada canción de una lista («SOL · C/3 · +5») como la
 * ve ESTE aparato (`utils/songVoicing.ts`): su instrumento, su cejilla y su
 * transporte. El tono y la cejilla de la canción salen del catálogo si la
 * lista no los trae.
 */
import { useMemo } from 'react';
import { useCatalogSongs } from '@/hooks/useCatalog';
import { useLive } from '@/contexts/LiveContext';
import { useSettings } from '@/contexts/SettingsContext';
import { findCatalogSong } from '@/utils/songNavList';
import { rowVoicing, type Parts, type RowVoicing } from '@/utils/songVoicing';

export interface RowSong {
  filename: string;
  category?: string;
  /** El tono y la cejilla de la canción (si no, los del catálogo). */
  key?: string;
  capo?: number;
  /** «Para todos» en esta lista. */
  transpose?: number;
  capoOverride?: number | null;
  parts?: Parts;
}

export function useRowVoicing(
  songs: readonly RowSong[] | null | undefined,
): Map<string, RowVoicing> {
  const { data } = useCatalogSongs();
  const { prefs } = useLive();
  const { notation } = useSettings().settings;
  const sig = JSON.stringify(songs ?? []);
  return useMemo(() => {
    const map = new Map<string, RowVoicing>();
    for (const s of songs ?? []) {
      const song =
        s.key === undefined
          ? findCatalogSong(data, s.filename, s.category)?.song
          : undefined;
      const r = rowVoicing({
        key: s.key ?? song?.key,
        songCapo: s.capo ?? song?.capo,
        transpose: s.transpose,
        capoOverride: s.capoOverride,
        parts: s.parts,
        prefs,
        notation,
      });
      if (r) map.set(s.filename, r);
    }
    return map;
    // `songs` cambia de identidad en cada render: manda su firma.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig, data, prefs, notation]);
}
