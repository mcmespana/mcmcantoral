/**
 * El pedal en el Atril (`04-directo.md` §8): «siguiente» pasa página y, al
 * llegar al final, pide pulsar otra vez para pasar de canción; «anterior»
 * igual hacia atrás; la pulsación larga cambia de canción directamente. Si
 * quien lo pisa dirige, cambiar de canción ya publica en el directo (lo hace
 * la pantalla).
 *
 * `onStep` se adelanta a «siguiente/anterior» (quien dirige con «el pedal
 * pasa de sección»): si devuelve `true`, no se pasa página.
 *
 * En la web no: allí las flechas ya son atajos de la pantalla y la hoja pasa
 * página con su propio `keydown`.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { usePedal } from '@/hooks/usePedal';
import { h } from '@/utils/haptics';
import {
  createEdgeConfirm,
  edgeHint,
  type PedalAction,
} from '@/utils/pedalKeys';

export function useSongPedal({
  enabled,
  onNextSong,
  onPrevSong,
  onStep,
  canGo,
  songKey,
}: {
  enabled: boolean;
  onNextSong: () => void;
  onPrevSong: () => void;
  onStep?: (dir: 1 | -1) => boolean;
  /** ¿Hay canción en ese sentido? Sin ella, se avisa en vez de esperar. */
  canGo?: (dir: 1 | -1) => boolean;
  /** La canción abierta: al cambiar, se olvida la espera de «pulsa otra vez». */
  songKey?: string;
}) {
  const [pageRequest, setPageRequest] = useState<{
    dir: number;
    n: number;
  } | null>(null);
  const nRef = useRef(0);
  // Aviso para la hoja («Pulsa otra vez…»): `n` para repetir el mismo texto.
  const [hint, setHint] = useState<{ text: string; n: number } | null>(null);
  const [edge] = useState(() => createEdgeConfirm());

  // Una página más (o el borde: entonces la hoja avisa con `onPageEdge`). Lo
  // usa el pedal y, en el Atril en páginas, también el teclado.
  const requestPage = useCallback(
    (dir: number) => {
      edge.step(dir > 0 ? 1 : -1);
      nRef.current += 1;
      setPageRequest({ dir, n: nRef.current });
    },
    [edge],
  );

  /** Siguiente/anterior del pedal: la sección (si diriges con «pasa de
   *  sección») o la página. También para el teclado (los pedales de la web
   *  mandan teclas). */
  const stepOrPage = (dir: 1 | -1) => {
    if (!onStep?.(dir)) requestPage(dir);
  };

  const onAction = (a: PedalAction) => {
    if (a === 'nextSong') onNextSong();
    else if (a === 'prevSong') onPrevSong();
    else stepOrPage(a === 'next' ? 1 : -1);
  };

  const { relisten } = usePedal({
    enabled: enabled && Platform.OS !== 'web',
    onAction,
  });

  // Otra canción: la espera de «pulsa otra vez» era de la de antes.
  useEffect(() => {
    edge.reset();
    setHint(null);
  }, [songKey, edge]);

  // Ya en el borde de la hoja: la primera vez se avisa; la segunda (en el
  // mismo sentido, a tiempo), canción siguiente / anterior.
  const nextRef = useRef(onNextSong);
  const prevRef = useRef(onPrevSong);
  const canGoRef = useRef(canGo);
  useEffect(() => {
    nextRef.current = onNextSong;
    prevRef.current = onPrevSong;
    canGoRef.current = canGo;
  });
  const onPageEdge = useCallback(
    (dir: 1 | -1) => {
      const say = (text: string) => {
        nRef.current += 1;
        setHint({ text, n: nRef.current });
      };
      if (canGoRef.current && !canGoRef.current(dir)) {
        edge.reset();
        h.limit();
        say(edgeHint(dir, false));
        return;
      }
      if (edge.hit(dir) === 'go') {
        if (dir > 0) nextRef.current();
        else prevRef.current();
        return;
      }
      h.select();
      say(edgeHint(dir, true));
    },
    [edge],
  );

  return {
    pageRequest,
    onPageEdge,
    relisten,
    requestPage,
    stepOrPage,
    hint,
  };
}
