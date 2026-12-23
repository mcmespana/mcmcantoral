/**
 * La lista que se toca en el Atril y la guardada son **la misma**
 * (`15-flujos-playlists-y-directo.md` §3). Hasta el 23/12/2026 quitar u
 * ordenar en el Atril solo cambiaba la que se tenía abierta: al volver a
 * entrar, todo estaba como antes.
 *
 *  - `write`: la edición del Atril, en la lista guardada (por archivo: las
 *    pausas y lo que no esté en el cantoral no se tocan).
 *  - Y al revés: si la guardada cambia por otro lado (el «+» de la cabecera,
 *    la pantalla de la playlist, otra persona que dirige), la del Atril la
 *    sigue sin perder el sitio.
 *
 * Solo si la lista abierta sale de verdad de la activa (`isListOf`): una
 * categoría, un resultado de búsqueda o la lista de quien dirige no escriben
 * en la tuya.
 */
import { useEffect, useEffectEvent, useRef } from 'react';
import {
  editItems,
  isListOf,
  isSong,
  repertoriosStore,
  type ItemEdit,
  type Repertorio,
  type RepertorioSongItem,
} from '@/services/repertorios';
import type { ListEdit } from '@/utils/atrilList';
import {
  findCatalogSong,
  putSongNavList,
  type SongNavItem,
  type SongRouteParams,
} from '@/utils/songNavList';
import type { SongsData } from '@/utils/filterSongsData';

/** La edición del Atril (por posición) dicha por archivo. */
export function toItemEdit(
  list: SongNavItem[],
  edit: ListEdit<SongNavItem>,
): ItemEdit | null {
  if (edit.t === 'remove') {
    const it = list[edit.at];
    return it ? { t: 'remove', filename: it.filename } : null;
  }
  if (edit.t === 'insert') {
    return {
      t: 'insert',
      song: {
        category: edit.item.category ?? '',
        filename: edit.item.filename,
        title: edit.item.title,
      },
      after: list[edit.at - 1]?.filename ?? null,
    };
  }
  const it = list[edit.from];
  if (!it) return null;
  const rest = list.filter((_, i) => i !== edit.from);
  return {
    t: 'move',
    filename: it.filename,
    after: rest[edit.to - 1]?.filename ?? null,
  };
}

export function useStoredList({
  rep,
  list,
  current,
  anchor,
  catalog,
  onRouteParams,
}: {
  /** La activa, si la lista abierta viene de ella. */
  rep: Repertorio | undefined;
  list: SongNavItem[] | null;
  /** La que suena. */
  current: string;
  /** Con una suelta sonando: dónde se dejó la lista. */
  anchor: number;
  catalog: SongsData | null | undefined;
  onRouteParams: (params: Partial<SongRouteParams>) => void;
}) {
  const files = list?.map((s) => s.filename).join('|') ?? '';
  const stored = rep?.items.filter(isSong);
  const storedKey = rep
    ? `${rep.id}|${stored!.map((s) => s.filename).join('|')}`
    : '';
  const backed =
    !!rep &&
    !!list &&
    isListOf(
      rep.items,
      list.map((s) => s.filename),
    );

  // ── La guardada cambió por otro lado: la del Atril la sigue ──
  const seen = useRef({ id: rep?.id, storedKey, backed });
  const followStored = useEffectEvent(() => {
    const was = seen.current;
    seen.current = { id: rep?.id, storedKey, backed };
    if (!rep || !list || backed) return;
    if (!was.backed || was.id !== rep.id || was.storedKey === storedKey) return;
    const have = new Map(list.map((s) => [s.filename, s] as const));
    const next = stored!.flatMap((s): SongNavItem[] => {
      const known = have.get(s.filename);
      if (known) return [known];
      const found = findCatalogSong(catalog, s.filename, s.category);
      return found ? [{ ...found.song, category: found.category }] : [];
    });
    if (!next.length) return;
    const at = (f: string | undefined) =>
      f ? next.findIndex((s) => s.filename === f) : -1;
    const now = at(current);
    // La que suena ya no está: sigue sonando, suelta, y «Siguiente» va detrás
    // de la que tenía delante.
    const was_ = list.findIndex((s) => s.filename === current);
    let back = was_ >= 0 ? was_ - 1 : anchor;
    while (back >= 0 && at(list[back]?.filename) < 0) back -= 1;
    const left = back >= 0 ? at(list[back].filename) : -1;
    seen.current = { id: rep.id, storedKey, backed: true };
    onRouteParams({
      list: putSongNavList(next),
      currentIndex: now >= 0 ? String(now) : undefined,
      anchor: now < 0 && left >= 0 ? String(left) : undefined,
    });
  });
  useEffect(() => {
    followStored();
  }, [storedKey, files]);

  /** Guarda la edición. Devuelve cómo deshacerla, o null si no se guardó. */
  const write = (edit: ListEdit<SongNavItem>): (() => void) | null => {
    if (!backed || !rep || !list) return null;
    const by = toItemEdit(list, edit);
    if (!by) return null;
    const before = stored!;
    repertoriosStore.update(rep.id, (r) => {
      const items = editItems(r.items, by);
      return items === r.items ? r : { ...r, items };
    });
    return () => {
      if (by.t !== 'remove') return;
      const i = before.findIndex((s) => s.filename === by.filename);
      if (i < 0) return;
      const song: RepertorioSongItem = before[i];
      const after = before[i - 1]?.filename ?? null;
      repertoriosStore.update(rep.id, (r) => ({
        ...r,
        items: editItems(r.items, { t: 'insert', song, after }),
      }));
    };
  };

  return { backed, write };
}
