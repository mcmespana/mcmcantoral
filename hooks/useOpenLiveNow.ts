/**
 * Ir a **la canción que suena** en el directo en el que estás: la banda del
 * directo (`components/live/LiveBanner.tsx`) y la tarjeta del evento en
 * Inicio (`components/home/HomeSections.tsx`) llevan al mismo sitio.
 *
 *  - Quien dirige: la canción con su repertorio, para que ‹ › sigan la lista
 *    del directo (si no está el repertorio, la canción suelta).
 *  - Quien sigue: la del maestro; si iba por libre, vuelve con él (y el
 *    seguimiento automático, `useChoirFollower`, le lleva).
 */
import { useCallback } from 'react';
import { useLive } from '@/contexts/LiveContext';
import { useRepertorios } from '@/hooks/useRepertorios';
import { useOpenRepertorio } from '@/hooks/useOpenRepertorio';
import { isSong } from '@/services/repertorios';
import { indexOfTurn, turnOf } from '@/utils/atrilList';
import { openCantoral } from '@/utils/cantoralNavigation';
import { songRouteParams } from '@/utils/songNavList';
import { remoteSongRouteParams } from '@/utils/liveNowPlaying';
import { songTitle } from '@/utils/songTitle';

export function useOpenLiveNow(): { canOpen: boolean; open: () => void } {
  const live = useLive();
  const reps = useRepertorios();
  const openRep = useOpenRepertorio();
  const isMaster = live.role === 'master';
  const state = live.view.state;
  const song = state?.song ?? null;
  const canOpen =
    live.role === 'off'
      ? false
      : isMaster
        ? !!song
        : live.free || !!live.remote;

  const open = useCallback(() => {
    if (live.role === 'off') return;
    if (!isMaster) {
      if (live.free) return live.setFree(false);
      if (live.remote)
        openCantoral('SongDetail', remoteSongRouteParams(live.remote));
      return;
    }
    if (!song || !state) return;
    const rep = [...reps.list, ...reps.packs].find(
      (r) => r.id === state.repertorio.id,
    );
    const at = rep
      ? indexOfTurn(
          rep.items.filter(isSong),
          song.filename,
          turnOf(state.repertorio.items, state.index),
        )
      : -1;
    if (rep && at >= 0) return openRep(rep, at);
    openCantoral(
      'SongDetail',
      songRouteParams({
        filename: song.filename,
        list: [
          {
            filename: song.filename,
            title: songTitle(song.filename, song.title),
            author: song.author,
            key: song.key,
            capo: song.capo,
            content: song.content ?? '',
          },
        ],
        currentIndex: 0,
        source: 'selection',
        firebaseCategory: song.category,
      }),
    );
  }, [live, isMaster, song, state, reps.list, reps.packs, openRep]);

  return { canOpen, open };
}
