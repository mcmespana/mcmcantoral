/**
 * ¿Hay conexión con la nube del directo? Se da por caída tras unos segundos
 * sin ella, contados con la app delante: Firebase corta al ir a segundo plano
 * y tarda un momento en volver, y avisar en ese momento sería un susto falso.
 * Vuelve al instante.
 */
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { watchCloudConnected } from '@/services/live/cloud';

export const CLOUD_DOWN_MS = 3_000;

export function useCloudUp(active: boolean): boolean {
  const [up, setUp] = useState(true);
  useEffect(() => {
    if (!active) return;
    let connected = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const check = () => {
      clearTimeout(timer);
      if (connected) setUp(true);
      else if (AppState.currentState !== 'background')
        timer = setTimeout(() => setUp(false), CLOUD_DOWN_MS);
    };
    const stop = watchCloudConnected((on) => {
      connected = on;
      check();
    });
    const sub = AppState.addEventListener('change', check);
    return () => {
      clearTimeout(timer);
      stop();
      sub.remove();
      setUp(true);
    };
  }, [active]);
  return up;
}
