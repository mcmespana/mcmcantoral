/**
 * El pedal en el Atril (`04-directo.md` §8): «siguiente» pasa página y, al
 * llegar al final, pasa de canción; «anterior» igual hacia atrás; la
 * pulsación larga cambia de canción directamente. Si quien lo pisa dirige,
 * cambiar de canción ya publica en el directo (lo hace la pantalla).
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
import type { PedalAction } from '@/utils/pedalKeys';

export function useSongPedal({
  enabled,
  onNextSong,
  onPrevSong,
  onStep,
}: {
  enabled: boolean;
  onNextSong: () => void;
  onPrevSong: () => void;
  onStep?: (dir: 1 | -1) => boolean;
}) {
  const [pageRequest, setPageRequest] = useState<{
    dir: number;
    n: number;
  } | null>(null);
  const nRef = useRef(0);

  // Una página más (o el borde: entonces la hoja pide otra canción). Lo usa
  // el pedal y, en el Atril en páginas, también el teclado.
  const requestPage = useCallback((dir: number) => {
    nRef.current += 1;
    setPageRequest({ dir, n: nRef.current });
  }, []);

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

  // Ya en el borde de la hoja: canción siguiente / anterior.
  const nextRef = useRef(onNextSong);
  const prevRef = useRef(onPrevSong);
  useEffect(() => {
    nextRef.current = onNextSong;
    prevRef.current = onPrevSong;
  });
  const onPageEdge = useCallback((dir: 1 | -1) => {
    if (dir > 0) nextRef.current();
    else prevRef.current();
  }, []);

  return { pageRequest, onPageEdge, relisten, requestPage, stepOrPage };
}
