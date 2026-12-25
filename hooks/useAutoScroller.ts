/**
 * El desplazamiento automático de «Solo la letra», del lado de la pantalla:
 * si está en marcha, a qué velocidad (se recuerda en el aparato) y si la
 * hoja tiene algo que desplazar. El movimiento corre DENTRO de la hoja
 * (`utils/readerScript.ts`), igual en las tres plataformas; aquí solo se le
 * dice la velocidad (`sheetSpeed`, prop `reader` de `SongDisplay`) y se
 * escucha lo que avisa (`onMessage`).
 */
import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Velocidades en px/segundo, del 1 al 5. Curva para acompañar una canción
 * cantada: el 1 es deliberadamente «ambiental».
 */
export const AUTO_SCROLL_SPEEDS = [8, 22, 45, 85, 150] as const;

const DEFAULT_SPEED_INDEX = 2;
const STORAGE_KEY = '@mcm_song_autoscroll_speed_index';

export interface AutoScroller {
  isPlaying: boolean;
  /** Hay letra por debajo de la pantalla (y no va en páginas). */
  canScroll: boolean;
  speedIndex: number;
  setSpeedIndex: (i: number) => void;
  toggle: () => void;
  /** Para la hoja: `null` fuera de «Solo la letra»; 0, en pausa. */
  sheetSpeed: number | null;
  /** Mensajes de la hoja; `true` si era uno de los suyos. */
  onMessage: (data: unknown) => boolean;
}

export function useAutoScroller(enabled: boolean): AutoScroller {
  const [speedIndex, setIndex] = useState(DEFAULT_SPEED_INDEX);
  const [playing, setPlaying] = useState(false);
  const [canScroll, setCanScroll] = useState(false);
  // Al volver los menús se para (y no arranca solo al quitarlos otra vez).
  if (!enabled && playing) setPlaying(false);

  useEffect(() => {
    let alive = true;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((v) => {
        const n = v != null ? Number.parseInt(v, 10) : NaN;
        if (alive && n >= 0 && n < AUTO_SCROLL_SPEEDS.length) setIndex(n);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const setSpeedIndex = useCallback((i: number) => {
    const next = Math.max(0, Math.min(AUTO_SCROLL_SPEEDS.length - 1, i));
    setIndex(next);
    AsyncStorage.setItem(STORAGE_KEY, String(next)).catch(() => {});
  }, []);

  const toggle = useCallback(() => setPlaying((p) => !p), []);

  const onMessage = useCallback((data: unknown) => {
    const d = data as { type?: string; can?: boolean } | null;
    if (d?.type === 'scroll-end' || d?.type === 'user-paused') {
      setPlaying(false);
      return true;
    }
    if (d?.type === 'sheet-scroll') {
      setCanScroll(!!d.can);
      if (!d.can) setPlaying(false);
      return true;
    }
    return false;
  }, []);

  const isPlaying = enabled && playing;
  return {
    isPlaying,
    canScroll: enabled && canScroll,
    speedIndex,
    setSpeedIndex,
    toggle,
    sheetSpeed: enabled
      ? isPlaying
        ? AUTO_SCROLL_SPEEDS[speedIndex]
        : 0
      : null,
    onMessage,
  };
}
