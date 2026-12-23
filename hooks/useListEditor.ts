/**
 * Cambiar una lista desde su pantalla: quitar, mover, añadir, ordenar,
 * vaciar. Todo se guarda al momento y lo que se pierde se puede deshacer
 * (`15-flujos-playlists-y-directo.md` §3.2). En un repertorio de un evento se
 * cambia la copia de este aparato (`useRepertorios().editable`).
 */
import { useCallback } from 'react';
import { useToast } from '@/contexts/AppToastContext';
import type { useRepertorios } from '@/hooks/useRepertorios';
import { catalogCategory, catalogTitle } from '@/services/catalog/titles';
import {
  isSong,
  listSync,
  repertoriosStore,
  undoItems,
  withSongs,
  type Repertorio,
  type RepertorioItem,
} from '@/services/repertorios';
import { h } from '@/utils/haptics';
import type { IndexedSong } from '@/utils/songIndex';
import { songTitle } from '@/utils/songTitle';
import { cleanSongTitle } from '@/utils/songUtils';

const UNDO_MS = 8000;

/** `items` con el elemento `from` en el sitio `to`. */
export function movedItem<T>(items: T[], from: number, to: number): T[] {
  if (from === to || !(from in items) || to < 0 || to >= items.length)
    return items;
  const next = [...items];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

/** Por momentos de la misa: el orden de las categorías del cantoral. */
export function sortedByMoment(
  items: RepertorioItem[],
  categoryOf: (filename: string) => string | undefined,
): RepertorioItem[] {
  const songs = items.filter(isSong).map((it, i) => ({
    it,
    i,
    // Sin categoría conocida, al final.
    cat: categoryOf(it.filename) || it.category || '~',
  }));
  songs.sort((a, b) => (a.cat === b.cat ? a.i - b.i : a.cat < b.cat ? -1 : 1));
  return withSongs(
    items,
    songs.map((s) => s.it),
  );
}

export function useListEditor(
  rep: Repertorio | undefined,
  pack: Repertorio | undefined,
  reps: ReturnType<typeof useRepertorios>,
) {
  const { toast } = useToast();
  const { editable, update } = reps;

  /** Cambia la guardada (la de un evento se guarda al primer cambio). */
  const change = useCallback(
    (fn: (r: Repertorio) => Repertorio) => {
      const id = pack ? editable(pack).id : rep?.id;
      if (id) update(id, fn);
      return id;
    },
    [pack, rep?.id, editable, update],
  );
  const changeItems = useCallback(
    (fn: (items: RepertorioItem[]) => RepertorioItem[]) =>
      change((r) => ({ ...r, items: fn(r.items) })),
    [change],
  );

  /**
   * Un cambio que se dice y se puede deshacer. Deshacer quita SOLO ese cambio:
   * lo que se haya añadido o quitado entretanto (aquí, en el Atril o en el
   * coro) se queda.
   */
  const undoable = (
    label: string,
    before: Repertorio,
    job: () => string | undefined,
    alsoBack?: (r: Repertorio) => Partial<Repertorio>,
  ) => {
    const id = job();
    const after = id && repertoriosStore.get(id);
    if (!after) return;
    toast.show({
      label,
      duration: UNDO_MS,
      actionLabel: 'Deshacer',
      onActionPress: ({ hide }) => {
        hide();
        update(id, (r) => ({
          ...r,
          items: undoItems(before.items, after.items, r.items),
          ...alsoBack?.(r),
        }));
      },
    });
  };

  const removeAt = (index: number) => {
    const gone = rep?.items[index];
    if (!rep || !gone) return;
    h.remove();
    const name = isSong(gone)
      ? cleanSongTitle(
          songTitle(gone.filename, catalogTitle(gone.filename), gone.title),
        )
      : gone.title;
    undoable(`Quitada «${name}»`, rep, () =>
      changeItems((items) => items.filter((_, i) => i !== index)),
    );
  };

  return {
    removeAt,
    move: (from: number, to: number) => {
      h.select();
      changeItems((items) => movedItem(items, from, to));
    },
    has: (filename: string) =>
      !!rep?.items.some((it) => isSong(it) && it.filename === filename),
    add: (song: Pick<IndexedSong, 'filename' | 'title' | 'categoryKey'>) =>
      changeItems((items) =>
        items.some((it) => isSong(it) && it.filename === song.filename)
          ? items
          : [
              ...items,
              {
                type: 'song',
                filename: song.filename,
                category: song.categoryKey,
                title: song.title,
              },
            ],
      ),
    removeSong: (filename: string) =>
      changeItems((items) =>
        items.filter((it) => !isSong(it) || it.filename !== filename),
      ),
    sort: () => {
      if (!rep) return;
      h.tap();
      undoable('Ordenada por momentos de la misa', rep, () =>
        changeItems((items) => sortedByMoment(items, catalogCategory)),
      );
    },
    /**
     * Vacía, y para otra cosa: se suelta del coro y del evento, que se quedan
     * con la que tenían (una lista vacía no pisa nunca la de nadie).
     */
    clear: () => {
      if (!rep) return;
      h.remove();
      const { link, published } = rep;
      undoable(
        'Vaciada',
        rep,
        () => {
          const id = pack ? editable(pack).id : rep.id;
          listSync.release(id, { cloud: true, event: true }, (r) => ({
            ...r,
            items: [],
          }));
          return id;
        },
        // Vuelve a su coro y a su evento, si no se ha llevado ya a otro.
        (r) => ({
          link: r.link ?? link,
          published: r.published ?? published,
        }),
      );
    },
  };
}
