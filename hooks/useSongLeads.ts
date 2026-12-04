/**
 * Las marcas de «empieza» / «solo» de las canciones de una lista
 * (`utils/songLeads.ts`): de su `.cho` (el de la lista o el del catálogo) y
 * de sus apuntes, que se cargan aquí. Cambian solas al apuntar algo.
 */
import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { apuntesStore, songKey } from '@/services/apuntes';
import { useCatalogSongs } from '@/hooks/useCatalog';
import { findCatalogSong } from '@/utils/songNavList';
import { hasLeads, leadsFromSong, type SongLeads } from '@/utils/songLeads';

export interface LeadSong {
  filename: string;
  /** Categoría de CASA (la de sus apuntes). */
  category?: string;
  /** La letra, si ya se tiene (si no, la del catálogo). */
  content?: string;
}

/** Por fichero; solo las que tienen alguna marca. */
export function useSongLeads(
  songs: readonly LeadSong[] | null | undefined,
): Map<string, SongLeads> {
  const state = useSyncExternalStore(
    apuntesStore.subscribe,
    apuntesStore.getState,
    apuntesStore.getState,
  );
  const { data } = useCatalogSongs();
  const key = (songs ?? [])
    .map((s) => `${s.category ?? ''}/${s.filename}`)
    .join('|');

  useEffect(() => {
    for (const s of songs ?? []) {
      void apuntesStore.load({
        category: s.category ?? '',
        filename: s.filename,
      });
    }
    // Basta con la clave: las mismas canciones no se vuelven a cargar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return useMemo(() => {
    const map = new Map<string, SongLeads>();
    for (const s of songs ?? []) {
      const content =
        s.content ??
        findCatalogSong(data, s.filename, s.category)?.song.content;
      const notes =
        state.bySong[
          songKey({ category: s.category ?? '', filename: s.filename })
        ] ?? [];
      const leads = leadsFromSong(content, notes);
      if (hasLeads(leads)) map.set(s.filename, leads);
    }
    return map;
    // `songs` cambia de identidad en cada render: manda la clave.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, state.bySong, data]);
}
