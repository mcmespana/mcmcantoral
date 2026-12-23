/**
 * Repertorios para las pantallas: los del dispositivo, los bloques del
 * cantoral (`songs/packs`) y las acciones (`services/repertorios`).
 */
import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react';
import {
  eventCopyOf,
  freshCopy,
  newId,
  ownPlaylistOf,
  parsePacks,
  rebasedToCatalog,
  repertoriosStore,
  repertorioSeconds,
  updatedCopy,
  withBaseKeys,
  type Repertorio,
  type RepertorioItem,
  type RepertorioSongItem,
} from '@/services/repertorios';
import { useCatalogPacks, useCatalogSongs } from '@/hooks/useCatalog';
import type { SongEntry, SongsData } from '@/utils/filterSongsData';
import { formatDuration } from '@/utils/songCategories';
import { estimateSongSeconds } from '@/utils/songDuration';

/**
 * El tono original de cada canción del catálogo la última vez que se miró, y
 * desde cuándo (`withBaseKeys`). Se apuntan todas, estén o no en un
 * repertorio: así lo primero que se ve es lo de al abrir la app y un cambio
 * después siempre se nota. Común a todas las pantallas.
 */
const seenKeys = new Map<string, { key: string; since: number }>();
/** Lo que se espera tras cambiar un original antes de sellar copias viejas. */
const SETTLE_MS = 60_000;

/** Solo para tests: olvida lo visto. */
export function __resetSeenKeys(): void {
  seenKeys.clear();
}

/** ¿El original de esta canción lleva un rato sin cambiar? (lo apunta). */
function steadyKey(filename: string, key: string, now: number): boolean {
  const seen = seenKeys.get(filename);
  // La primera vez se da por bueno: viene así de antes.
  if (!seen) seenKeys.set(filename, { key, since: 0 });
  else if (seen.key !== key) seenKeys.set(filename, { key, since: now });
  return now - (seenKeys.get(filename)?.since ?? now) >= SETTLE_MS;
}

/** Apunta el original de cada canción del catálogo. */
function noteKeys(songs: SongsData, now: number): void {
  for (const cat of Object.values(songs)) {
    for (const s of cat?.songs ?? []) {
      if (s?.filename && s.key) steadyKey(s.filename, s.key, now);
    }
  }
}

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
    const at = Date.now();
    noteKeys(songs, at);
    const steady = (it: RepertorioSongItem) => {
      const key = keyOf(it);
      return !!key && steadyKey(it.filename, key, at);
    };
    // Las copias de antes se sellan (`withBaseKeys`) y todas se recolocan.
    const fix = (items: RepertorioItem[]) =>
      rebasedToCatalog(withBaseKeys(items, keyOf, steady), keyOf);
    for (const rep of repertoriosStore.getState().list) {
      if (rep.readOnly) continue;
      if (fix(rep.items) === rep.items) continue;
      repertoriosStore.update(rep.id, (r) => ({ ...r, items: fix(r.items) }));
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
   * Un repertorio de evento como se ve y se toca en este aparato: tu playlist
   * si sale de ella, tu copia de trabajo al día o, si aún no lo has tocado,
   * el publicado. Solo lo calcula: no guarda nada (`editable`). Lo que ya es
   * tuyo, tal cual.
   */
  const working = useCallback(
    (rep: Repertorio): Repertorio => {
      if (!rep.readOnly) return rep;
      const own = ownPlaylistOf(state.list, rep);
      if (own) return own;
      const copy = eventCopyOf(state.list, rep);
      const keyOf = (it: RepertorioSongItem) => findSong(it)?.key;
      return copy ? updatedCopy(copy, rep, keyOf) : freshCopy(rep, keyOf);
    },
    [state.list, findSong],
  );

  /**
   * Lo mismo, guardado: lo que se edita (o se toca). La copia de un
   * repertorio de evento **no se pisa** con el publicado: conserva lo que has
   * quitado, añadido y ordenado (`updatedCopy`).
   */
  const editable = useCallback(
    (rep: Repertorio): Repertorio => {
      if (!rep.readOnly) return rep;
      const { list } = repertoriosStore.getState();
      const own = ownPlaylistOf(list, rep);
      if (own) return own;
      const keyOf = (it: RepertorioSongItem) => findSong(it)?.key;
      const copy = eventCopyOf(list, rep);
      if (copy) {
        repertoriosStore.update(copy.id, (r) => updatedCopy(r, rep, keyOf));
        return repertoriosStore.get(copy.id)!;
      }
      return repertoriosStore.create(
        { ...freshCopy(rep, keyOf), id: `b${newId(Date.now())}` },
        { activate: false },
      );
    },
    [findSong],
  );

  /** Lo deja listo para tocar como el ACTIVO. */
  const activate = useCallback(
    (rep: Repertorio): Repertorio => {
      const mine = editable(rep);
      repertoriosStore.setActive(mine.id);
      return mine;
    },
    [editable],
  );

  return {
    ready: state.ready,
    list: state.list,
    activeId: state.activeId,
    /** La playlist adonde va el «+» (`RepertoriosStore.getPlaylist`). */
    playlistId: state.playlistId,
    packs,
    byId,
    findSong,
    durationOf,
    working,
    editable,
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
