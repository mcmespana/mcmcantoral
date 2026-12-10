/**
 * Repertorios para las pantallas: los del dispositivo, los bloques del
 * cantoral (`songs/packs`) y las acciones (`services/repertorios`).
 */
import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react';
import {
  keepPlayedVoicing,
  materialize,
  parsePacks,
  rebasedToCatalog,
  repertoriosStore,
  repertorioSeconds,
  type Repertorio,
  type RepertorioSongItem,
} from '@/services/repertorios';
import { useCatalogPacks, useCatalogSongs } from '@/hooks/useCatalog';
import type { SongEntry } from '@/utils/filterSongsData';
import { formatDuration } from '@/utils/songCategories';
import { estimateSongSeconds } from '@/utils/songDuration';

export function useRepertorios() {
  const state = useSyncExternalStore(
    repertoriosStore.subscribe,
    repertoriosStore.getState,
    repertoriosStore.getState,
  );
  useEffect(() => {
    void repertoriosStore.init();
  }, []);
  const packsRaw = useCatalogPacks();
  const packs = useMemo(() => parsePacks(packsRaw), [packsRaw]);
  const { data: songs } = useCatalogSongs({ raw: true });

  /** La canción del catálogo de un elemento (su categoría de casa primero). */
  const findSong = useCallback(
    (item: RepertorioSongItem): SongEntry | undefined => {
      if (!songs) return undefined;
      const inHome = songs[item.category]?.songs?.find(
        (s) => s?.filename === item.filename,
      );
      if (inHome) return inHome;
      for (const cat of Object.values(songs)) {
        const hit = cat?.songs?.find((s) => s?.filename === item.filename);
        if (hit) return hit;
      }
      return undefined;
    },
    [songs],
  );

  // El cantoral ha cambiado el tono original de alguna canción («Dejar este
  // tono en el cantoral», aquí o en otro aparato): las copias de bloques se
  // recolocan para seguir sonando igual (`rebasedToCatalog`). Corre al llegar
  // el catálogo o los repertorios, no con cada cambio de la lista.
  const storeReady = state.ready;
  useEffect(() => {
    if (!songs || !storeReady) return;
    const keyOf = (it: RepertorioSongItem) => findSong(it)?.key;
    for (const rep of repertoriosStore.getState().list) {
      if (rep.readOnly) continue;
      if (rebasedToCatalog(rep.items, keyOf) === rep.items) continue;
      repertoriosStore.update(rep.id, (r) => ({
        ...r,
        items: rebasedToCatalog(r.items, keyOf),
      }));
    }
  }, [songs, storeReady, findSong]);

  const durationOf = useCallback(
    (rep: Repertorio) =>
      repertorioSeconds(rep, (it) => {
        const song = findSong(it) as
          | { duration?: string; content?: string }
          | undefined;
        if (song?.duration) return song.duration;
        // Sin duración publicada: estimada por la letra (`11` §2). Las medias
        // reales del directo la sustituirán cuando existan.
        const guess = estimateSongSeconds(song?.content);
        return guess === null ? undefined : formatDuration(guess);
      }),
    [findSong],
  );

  /** Busca un repertorio (propio o bloque) por id. */
  const byId = useCallback(
    (id: string | undefined) =>
      id
        ? (state.list.find((r) => r.id === id) ??
          packs.find((p) => p.id === id))
        : undefined,
    [state.list, packs],
  );

  /**
   * Deja un repertorio listo para tocar como el ACTIVO. Un bloque del
   * cantoral no se edita: se usa (o se reutiliza) una copia, con el
   * transporte calculado hasta el tono del día.
   */
  const activate = useCallback(
    (rep: Repertorio): Repertorio => {
      if (!rep.readOnly) {
        repertoriosStore.setActive(rep.id);
        return rep;
      }
      const ready = materialize(rep, (it) => findSong(it)?.key);
      const existing = repertoriosStore
        .getState()
        .list.find(
          (r) => r.source?.kind === 'pack' && r.source.ref === rep.source?.ref,
        );
      if (existing) {
        repertoriosStore.update(existing.id, (r) => ({
          ...r,
          name: ready.name,
          event: ready.event,
          date: ready.date,
          // Lo tocado en los ensayos (tono, cejilla, partes) se queda.
          items: keepPlayedVoicing(r.items, ready.items),
        }));
        repertoriosStore.setActive(existing.id);
        return repertoriosStore.get(existing.id)!;
      }
      return repertoriosStore.create({
        ...ready,
        id: `b${Date.now().toString(36)}`,
        readOnly: undefined,
      });
    },
    [findSong],
  );

  return {
    ready: state.ready,
    list: state.list,
    activeId: state.activeId,
    packs,
    byId,
    findSong,
    durationOf,
    activate,
    create: (nameOrRep: string | Repertorio) =>
      repertoriosStore.create(nameOrRep),
    duplicate: (rep: Repertorio) => repertoriosStore.duplicate(rep),
    rename: (id: string, name: string) => repertoriosStore.rename(id, name),
    remove: (id: string) => repertoriosStore.remove(id),
    update: (id: string, fn: (r: Repertorio) => Repertorio) =>
      repertoriosStore.update(id, fn),
  };
}
