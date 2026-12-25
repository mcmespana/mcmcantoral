/**
 * Editar en marcha la lista del Atril (`08` §1): cada cambio se queda en la
 * guardada (`useStoredList`) y, si se dirige, en el directo.
 *
 * Es donde más fácil es perder canciones, así que va aparte de la pantalla y
 * con su test (`__tests__/atrilEdits.test.tsx`): la lista del Atril **puede
 * ser más corta** que la guardada (no enseña las que este aparato no tiene en
 * su cantoral) y nunca se manda como si fuera la entera.
 */
import { useEffect, useEffectEvent } from 'react';
import { useToast } from '@/contexts/AppToastContext';
import type { useLive } from '@/contexts/LiveContext';
import { useSelectedSongs } from '@/contexts/SelectedSongsContext';
import { useListVocab } from '@/hooks/useListVocab';
import { useRepertorios } from '@/hooks/useRepertorios';
import { useStoredList } from '@/hooks/useStoredList';
import { duplicate, repertorioFromList } from '@/services/repertorios';
import { repertorioToLive } from '@/services/live/convert';
import type { LiveRepertorioItem } from '@/services/live/protocol';
import {
  editList,
  turnOf,
  type ListEdit,
  type ListPos,
} from '@/utils/atrilList';
import type { SongsData } from '@/utils/filterSongsData';
import { isoDateLocal } from '@/utils/liturgicalDay';
import { shortDate } from '@/utils/repertorioMeta';
import { bareTitle } from '@/utils/songWorkspace';
import {
  putSongNavList,
  type SongNavItem,
  type SongRouteParams,
} from '@/utils/songNavList';

export function useAtrilEdits({
  live,
  list,
  pos,
  listCategory,
  currentSong,
  fromSelection,
  listIsLive,
  title,
  catalog,
  onRouteParams,
}: {
  live: Pick<
    ReturnType<typeof useLive>,
    'role' | 'view' | 'setRepertorio' | 'editRepertorio'
  >;
  list: SongNavItem[] | null;
  pos: ListPos;
  listCategory?: string;
  currentSong: SongNavItem;
  /** La lista viene de la activa (no de una categoría ni del directo). */
  fromSelection: boolean;
  /** Dirigiendo, y la lista abierta es la del directo. */
  listIsLive: boolean;
  /** El nombre de la lista, para la copia. */
  title?: string;
  catalog: SongsData | null | undefined;
  onRouteParams: (params: Partial<SongRouteParams>) => void;
}) {
  const { toast } = useToast();
  const v = useListVocab();
  const reps = useRepertorios();
  const sel = useSelectedSongs();
  const isMaster = live.role === 'master';
  const liveList = live.view.state?.repertorio;

  // El repertorio guardado del que viene la lista: ahí se queda cada cambio.
  const activeRep = fromSelection
    ? reps.byId(reps.activeId ?? undefined)
    : undefined;
  const stored = useStoredList({
    rep: activeRep,
    list,
    current: currentSong.filename,
    index: pos.current,
    anchor: pos.anchor,
    catalog,
    onRouteParams,
  });
  const applyEdit = (
    edit: ListEdit<SongNavItem>,
    liveItem?: LiveRepertorioItem,
  ) => {
    const base = list ?? [currentSong];
    const basePos = list ? pos : { current: 0, anchor: -1 };
    const r = editList(base, basePos, edit);
    if (r.list === base) return false;
    onRouteParams({
      list: putSongNavList(r.list),
      currentIndex: r.pos.current >= 0 ? String(r.pos.current) : undefined,
      anchor: r.pos.anchor >= 0 ? String(r.pos.anchor) : undefined,
    });
    const undo = stored.write(edit);
    if (undo && edit.t === 'remove') {
      const title = bareTitle(base[edit.at].title);
      toast.show({
        label: `«${title}» quitada`,
        actionLabel: 'Deshacer',
        onActionPress: ({ hide }) => {
          undo();
          hide();
        },
      });
    }
    // Si es la guardada, el directo la copia de ahí (`useLiveListSync`).
    if (listIsLive && !(undo && activeRep?.id === liveList?.id)) {
      if (edit.t === 'move' || edit.t === 'remove') live.editRepertorio(edit);
      else if (liveItem) live.editRepertorio({ ...edit, item: liveItem });
    }
    return true;
  };

  // Quien dirige se pone a tocar OTRA lista (el bloque de la tarde, o el de
  // la mañana con canciones añadidas en su repertorio): esa pasa a ser la del
  // directo y quien sigue la ve al momento, con lo que suena y lo que viene
  // (usuario, 20/12/2026). Solo una lista de verdad (un repertorio o una
  // playlist, no una categoría) y solo cuando cambia la de quien dirige: si
  // otro maestro cambia la del directo, esta no se la vuelve a pisar.
  const listKey =
    isMaster && fromSelection && list && list.length > 1
      ? `${activeRep?.id ?? ''}|${list.map((s) => s.filename).join('|')}`
      : null;
  const pushListToLive = useEffectEvent(() => {
    if (!list || listIsLive) return;
    // La guardada, entera: en esta no salen las que este aparato no tiene en su
    // cantoral, y mandarla sin ellas las quitaría del directo y de la guardada.
    if (activeRep && stored.backed)
      return live.setRepertorio(repertorioToLive(activeRep));
    // Es la suya a medio cambiar: la lleva `useLiveListSync`.
    if (activeRep && activeRep.id === liveList?.id) return;
    // La lista abierta no es la guardada: va suelta, sin su id.
    live.setRepertorio({
      id: 'directo',
      name: liveList?.name ?? 'Directo',
      items: list.map((it, i): LiveRepertorioItem => {
        const turn = turnOf(list, i);
        const meta = sel.getSelectedSong(it.filename, turn);
        return {
          category: it.category ?? listCategory ?? '',
          filename: it.filename,
          title: it.title,
          transpose: meta?.transpose,
          capo: meta?.capoOverride ?? undefined,
          parts: meta ? sel.getParts(it.filename, turn) : undefined,
        };
      }),
    });
  });
  useEffect(() => {
    if (listKey) pushListToLive();
  }, [listKey]);

  // La lista como está, en un repertorio nuevo (el original no cambia).
  const saveCopy = () => {
    if (!list) return;
    const base = activeRep ?? null;
    const today = isoDateLocal();
    const name = base
      ? base.readOnly
        ? base.name
        : `${base.name} (copia)`
      : `${title ?? v.One} · ${shortDate(today)}`;
    const copy = reps.create(
      base && stored.backed
        ? // Entera, también con lo que este aparato no tiene en su cantoral.
          { ...duplicate(base, Date.now()), source: undefined, name }
        : repertorioFromList(base, list, { name, now: Date.now() }),
    );
    // Dirigiendo, se sigue con la copia: así lo que se prueba no toca la buena.
    if (isMaster && base && base.id === liveList?.id)
      live.setRepertorio(repertorioToLive(copy));
    toast.show({
      label: `«${copy.name}» está en ${v.yours.toLowerCase()}.${
        base ? ' El original no cambia.' : ''
      }`,
      variant: 'success',
    });
  };

  return { applyEdit, saveCopy };
}
