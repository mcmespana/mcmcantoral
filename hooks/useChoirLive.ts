/**
 * «Tu coro está en directo» (`09-directo-sencillo.md` §4): escucha el
 * anuncio de «mi coro» (`choirs/<id>/live`, un nodo pequeño) y, antes de
 * enseñarlo, comprueba que la sesión existe y está viva. Sin coro elegido,
 * sin red o con un anuncio viejo: `null`.
 */
import { useEffect, useState } from 'react';
import { useMyChoir } from '@/hooks/useMyChoir';
import { subscribeChoirLive } from '@/services/choirDirectoryService';
import { fetchLiveness } from '@/services/live/cloud';
import { isChoirLiveFresh, type ChoirLive } from '@/services/live/forYou';
import { logger } from '@/utils/logger';

export function useChoirLive(enabled = true): ChoirLive | null {
  const { choir } = useMyChoir();
  const choirId = enabled ? (choir?.id ?? null) : null;
  const [found, setFound] = useState<{
    choirId: string;
    live: ChoirLive;
  } | null>(null);

  useEffect(() => {
    if (!choirId) return;
    let cancelled = false;
    let unsub: (() => void) | null = null;
    // Solo cuenta la comprobación del último anuncio: la de uno anterior
    // puede contestar cuando ese directo ya ha terminado.
    let turn = 0;
    try {
      unsub = subscribeChoirLive(choirId, (live) => {
        const mine = ++turn;
        if (!live) {
          if (!cancelled) setFound(null);
          return;
        }
        fetchLiveness(live.key)
          .then((session) => {
            if (cancelled || mine !== turn) return;
            setFound(
              isChoirLiveFresh(live, session, Date.now())
                ? { choirId, live }
                : null,
            );
          })
          .catch((e) => {
            logger.warn('[directo] comprobar el directo del coro', e);
            if (!cancelled && mine === turn) setFound(null);
          });
      });
    } catch (e) {
      logger.warn('[directo] escuchar el directo del coro', e);
    }
    return () => {
      cancelled = true;
      unsub?.();
    };
  }, [choirId]);

  return found && found.choirId === choirId ? found.live : null;
}
