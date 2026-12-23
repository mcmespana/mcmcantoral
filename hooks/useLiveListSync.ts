/**
 * La lista de quien dirige y la del directo son la misma
 * (`15-flujos-playlists-y-directo.md` §3):
 *
 *  - Lo que cambia en su lista guardada —canciones, orden, nombre, tono,
 *    cejilla, lo de cada instrumento— llega al directo al momento, se cambie
 *    donde se cambie (el Atril, la pantalla de la playlist, el «+»).
 *  - Lo que cambia en el directo **otra persona que dirige** entra en la
 *    lista guardada, para que siga ahí al cerrar.
 *
 * Se lleva solo lo que ha cambiado cada lado (`mergeItems`), no la lista
 * entera: así ninguno deshace lo del otro. Hasta el 23/12/2026 solo viajaban
 * el tono y la cejilla. `onChange` recibe el repertorio nuevo del directo: con
 * él se publica la playlist del coro, la que leen MCM App y las versiones
 * viejas. Tests: `__tests__/liveListSync.test.tsx`.
 */
import { useEffect, useRef, type RefObject } from 'react';
import {
  liveVoicingFrom,
  replacedRepertorio,
  repertorioToLive,
} from '@/services/live/convert';
import {
  isSong,
  itemKeys,
  mergeItems,
  repertoriosStore,
  songKeys,
  withSongs,
  type RepertorioSongItem,
} from '@/services/repertorios';
import type { LiveRepertorioItem, LiveState } from '@/services/live/protocol';

/** Cómo eran las dos listas la última vez que se miró. */
interface Marks {
  id: string;
  name: string;
  store: string[];
  live: string[];
}

const same = (a: string[], b: string[]) =>
  a.length === b.length && a.every((k, i) => k === b[i]);

const toSongItem = (it: LiveRepertorioItem | RepertorioSongItem) =>
  JSON.parse(JSON.stringify(it)) as RepertorioSongItem;

export function useLiveListSync({
  master,
  started,
  seen,
  current,
  commit,
  onChange,
}: {
  master: boolean;
  /** Lo que ha publicado este aparato (null si acaba de abrirse la app). */
  started: RefObject<LiveState | null>;
  /** Lo último que se ve del directo (también lo de otros). */
  seen: LiveState | null;
  current: () => LiveState | null;
  commit: (patch: Partial<Pick<LiveState, 'repertorio' | 'index'>>) => void;
  onChange?: (repertorio: LiveState['repertorio']) => void;
}): void {
  const marksRef = useRef<Marks | null>(null);

  const sync = (fromStore: boolean) => {
    // Con la app recién abierta, el directo se conoce por lo que llega.
    const s = started.current || seen ? current() : null;
    const rep = s && repertoriosStore.get(s.repertorio.id);
    if (!s || !rep) {
      marksRef.current = null;
      return;
    }
    const store = songKeys(rep.items);
    // Vaciarla (para otra cosa) no deja sin lista a quien está siguiendo: en
    // cuanto tenga canciones, irán.
    if (!store.length) return;
    const live = itemKeys(s.repertorio.items);
    const m =
      marksRef.current?.id === rep.id
        ? marksRef.current
        : { id: rep.id, name: rep.name, store, live };

    // De mi lista al directo.
    let patch: Partial<Pick<LiveState, 'repertorio' | 'index'>> | null = null;
    if (!same(store, m.store) || rep.name !== m.name) {
      patch = replacedRepertorio(s, {
        ...s.repertorio,
        name: rep.name,
        items: mergeItems(
          s.repertorio.items,
          repertorioToLive(rep).items,
          m.store,
          'theirs',
        ),
      });
    }
    if (fromStore) {
      const base = patch?.repertorio ?? s.repertorio;
      const voiced = liveVoicingFrom(base, rep);
      if (voiced) patch = { ...patch, repertorio: voiced };
    }

    // Del directo (otra persona que dirige) a mi lista.
    let items = rep.items;
    if (!same(live, m.live)) {
      items = withSongs(
        rep.items,
        mergeItems(
          rep.items.filter(isSong),
          s.repertorio.items,
          m.live,
          'mine',
        ).map(toSongItem),
      );
    }

    // Antes de escribir: guardar avisa y se vuelve a pasar por aquí.
    marksRef.current = {
      id: rep.id,
      name: rep.name,
      store: songKeys(items),
      live: itemKeys((patch?.repertorio ?? s.repertorio).items),
    };
    if (!same(songKeys(items), store)) {
      repertoriosStore.update(rep.id, (r) => ({ ...r, items }));
    }
    if (patch?.repertorio) {
      commit(patch);
      onChange?.(patch.repertorio);
    }
  };

  // Lo último, sin volver a suscribirse cuando cambia de identidad.
  const syncRef = useRef(sync);
  useEffect(() => {
    syncRef.current = sync;
  });
  useEffect(() => {
    if (!master) {
      marksRef.current = null;
      return;
    }
    syncRef.current(true);
    return repertoriosStore.subscribe(() => syncRef.current(true));
  }, [master]);
  const seenList = seen?.repertorio;
  useEffect(() => {
    if (master && seenList) syncRef.current(false);
  }, [master, seenList]);
}
