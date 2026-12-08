/**
 * La letra para el público (`/letra`): escucha lo justo del directo
 * (`watchPublicLive`, solo lectura) y lo cruza con el cantoral offline para
 * tener la letra de lo que suena, de lo que va después y de lo que sonó.
 * La decisión de qué se enseña es pura: `services/live/publicView.ts`.
 */
import { useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { watchPublicLive } from '@/services/live/cloud';
import {
  EMPTY_FEED,
  christmasFxDefault,
  publicView,
  type PublicFeed,
  type PublicView,
} from '@/services/live/publicView';
import { useCatalogSongs } from '@/hooks/useCatalog';
import { useCantoralConfig } from '@/hooks/useCantoralConfig';
import { localIsoDate } from '@/utils/cantoralConfig';

/** Cada cuánto se mira si el directo ha caducado sin que nadie avise (ms). */
const EXPIRY_TICK_MS = 30_000;

export function usePublicLive(key: string | null): PublicView {
  // Lo que llega va con su clave: al cambiar de clave no se cuela lo de antes.
  const [live, setLive] = useState<{
    key: string | null;
    feed: PublicFeed;
    /** Ya hubo directo: si el nodo desaparece, ha terminado. */
    had: boolean;
  }>({ key: null, feed: EMPTY_FEED, had: false });
  const [now, setNow] = useState(() => Date.now());
  const { data: songs } = useCatalogSongs();

  useEffect(() => {
    if (!key) return;
    return watchPublicLive(key, (feed) =>
      setLive((prev) => ({
        key,
        feed,
        had:
          (prev.key === key && prev.had) ||
          !!(feed.state || feed.current || feed.expiresAt != null),
      })),
    );
  }, [key]);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), EXPIRY_TICK_MS);
    return () => clearInterval(t);
  }, []);

  const mine = live.key === key;
  const feed = mine ? live.feed : EMPTY_FEED;
  const had = mine && live.had;

  return useMemo(
    () => publicView({ key, feed, songs, now, hadSession: had }),
    [key, feed, songs, now, had],
  );
}

const FX_KEY = 'letra.navidad';

/**
 * Nieve y luces: lo que diga la configuración (`publicFx`) o, si quien mira
 * ya lo ha cambiado con el ❄, lo suyo (se recuerda en su navegador).
 */
export function usePublicChristmasFx(): [boolean, () => void] {
  const config = useCantoralConfig();
  const fallback = christmasFxDefault(
    config,
    config.publicFx,
    localIsoDate(new Date()),
  );
  const [mine, setMine] = useState<boolean | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(FX_KEY)
      .then((v) => {
        if (v === 'on' || v === 'off') setMine(v === 'on');
      })
      .catch(() => {});
  }, []);

  // Si la configuración lo apaga para todos, manda sobre lo guardado.
  const on = config.publicFx === 'off' ? false : (mine ?? fallback);
  const toggle = () => {
    const next = !on;
    setMine(next);
    AsyncStorage.setItem(FX_KEY, next ? 'on' : 'off').catch(() => {});
  };
  return [on, toggle];
}
