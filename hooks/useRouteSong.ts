/**
 * La canción que pide la ruta del cantoral (`/cancionero/cancion`,
 * `/cancionero/pantalla-completa`): los params son texto (`filename`, `list`,
 * `currentIndex`…), y la canción se busca en este orden:
 *
 *   1. en la lista con la que se abrió (`utils/songNavList.ts`): es la que
 *      eligió quien navega —p. ej. la del líder del coro, o la letra viva con
 *      un arreglo recién añadido—;
 *   2. en el catálogo (`songs`, la misma caché que pintan las listas);
 *   3. en el coro, si se está escuchando y es la canción del líder.
 *
 * `loading` es «todavía puede aparecer» (el catálogo aún carga en frío).
 */
import { useMemo } from 'react';
import { useCatalogSongs } from '@/hooks/useCatalog';
import { useLive } from '@/contexts/LiveContext';
import { extractSongMedia } from '@/types/songMedia';
import {
  findCatalogSong,
  getSongNavList,
  routeIndex,
  songFromList,
  type SongNavItem,
  type SongRouteParams,
} from '@/utils/songNavList';
import { songTitle } from '@/utils/songTitle';

export interface RouteSong {
  song: SongNavItem | null;
  /** La lista por la que se pasa de canción, si la hay. */
  list: SongNavItem[] | null;
  /** Posición de la canción en `list`. */
  index: number | undefined;
  /** Suelta (no está en `list`): dónde se dejó la lista. */
  anchor: number | undefined;
  /** Categoría del catálogo (la de la ruta o donde se encontró). */
  firebaseCategory: string | undefined;
  loading: boolean;
}

export function useRouteSong(params: Partial<SongRouteParams>): RouteSong {
  const filename = typeof params.filename === 'string' ? params.filename : '';
  const { data, loading } = useCatalogSongs();
  const remote = useLive().remote;

  return useMemo<RouteSong>(() => {
    const list = getSongNavList(params.list);
    const wanted = routeIndex(params.currentIndex);
    const inList = songFromList(list, filename, wanted);
    // Una suelta conserva la lista con la que se tocaba (y su sitio).
    const anchorAt = routeIndex(params.anchor);
    const keepList =
      !inList && list && anchorAt !== undefined && anchorAt < list.length;
    const catalog = inList
      ? null
      : findCatalogSong(data, filename, params.firebaseCategory);
    let song = inList?.song ?? catalog?.song ?? null;
    if (!song && remote?.filename === filename && remote.content) {
      song = {
        filename: remote.filename,
        title: songTitle(remote.filename, remote.title),
        author: remote.author,
        key: remote.songKey,
        capo: remote.capo,
        content: remote.content,
        media: extractSongMedia(remote) ?? undefined,
      };
    }
    return {
      song,
      list: inList || keepList ? list : null,
      index: inList?.index,
      anchor: keepList ? anchorAt : undefined,
      firebaseCategory:
        params.firebaseCategory ??
        catalog?.category ??
        (song === null ? undefined : remote?.firebaseCategory),
      loading: !song && loading,
    };
  }, [
    data,
    loading,
    filename,
    params.list,
    params.currentIndex,
    params.anchor,
    params.firebaseCategory,
    remote,
  ]);
}
