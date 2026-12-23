/**
 * Abrir un repertorio por una canción (▶ Empezar, o tras abrir un directo):
 * lo activa (un bloque se materializa con su tono del día) y abre el Atril
 * con la lista de sus canciones.
 */
import { useCallback } from 'react';
import { useRepertorios } from '@/hooks/useRepertorios';
import { openCantoral } from '@/utils/cantoralNavigation';
import { songNavItemFromEntry, songRouteParams } from '@/utils/songNavList';
import { isSong, type Repertorio } from '@/services/repertorios';
import { h } from '@/utils/haptics';

export function useOpenRepertorio() {
  const reps = useRepertorios();
  return useCallback(
    (rep: Repertorio, fromSong = 0) => {
      const active = reps.activate(rep);
      const songs = active.items.filter(isSong);
      const list = songs
        .map((it) => {
          const entry = reps.findSong(it);
          return entry?.filename
            ? {
                ...songNavItemFromEntry({ ...entry, filename: entry.filename }),
                category: it.category || undefined,
              }
            : null;
        })
        .filter((x): x is NonNullable<typeof x> => !!x);
      const first = songs[fromSong];
      if (!first || !list.length) return;
      h.tap();
      openCantoral(
        'SongDetail',
        songRouteParams({
          filename: first.filename,
          list,
          // Por archivo: las que no están en este cantoral no van en `list`.
          currentIndex: Math.max(
            0,
            list.findIndex((x) => x.filename === first.filename),
          ),
          source: 'selection',
          firebaseCategory: first.category || undefined,
        }),
      );
    },
    [reps],
  );
}
