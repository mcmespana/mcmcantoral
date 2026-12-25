/**
 * Lo común a las listas por año del equipo técnico (fallitos y aciertitos):
 * el nodo en vivo, con la última copia en el móvil para verla sin red, y la
 * escritura, que se ve al momento.
 */
import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAppSettings } from '@/contexts/AppSettingsContext';
import { applyUpdates } from '@/services/fallitos/model';
import { initials, techMeName } from '@/services/montaje/model';
import { logger } from '@/utils/logger';

type Updates = Record<string, unknown>;

/** De dónde sale cada lista. Una constante del módulo, nunca un literal. */
export interface FuenteLista {
  /** Para la copia del móvil y los avisos: `fallitos`, `aciertitos`. */
  nombre: string;
  watch: (cb: (raw: unknown) => void) => () => void;
  write: (u: Updates) => Promise<void>;
}

export function useListaTecnica(fuente: FuenteLista) {
  const [raw, setRaw] = useState<unknown>(null);
  const [synced, setSynced] = useState(false);
  const { settings } = useAppSettings();
  const by = initials(techMeName(settings.techMe, settings.choirName));

  useEffect(() => {
    const cacheKey = `tecnica:${fuente.nombre}:v1`;
    let live = false;
    AsyncStorage.getItem(cacheKey)
      .then((s) => {
        if (!live && s) setRaw(JSON.parse(s));
      })
      .catch(() => {});
    return fuente.watch((v) => {
      live = true;
      setRaw(v);
      setSynced(true);
      AsyncStorage.setItem(cacheKey, JSON.stringify(v ?? null)).catch(() => {});
    });
  }, [fuente]);

  const write = useCallback(
    (u: Updates) => {
      // Se ve al momento; Firebase lo confirma (o lo manda al volver la red).
      setRaw((r: unknown) => applyUpdates(r, u));
      fuente
        .write(u)
        .catch((e) => logger.warn(`[${fuente.nombre}] guardar`, e));
    },
    [fuente],
  );

  return { raw, synced, by, write };
}
