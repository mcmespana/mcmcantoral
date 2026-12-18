/**
 * Los fallitos del equipo técnico (`services/fallitos`): la lista en vivo,
 * con la última copia en el móvil para verla sin red, y las acciones.
 */
import { useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAppSettings } from '@/contexts/AppSettingsContext';
import { initials, techMeName } from '@/services/montaje/model';
import {
  apuntar,
  applyUpdates,
  borrar,
  corregir,
  marcar,
  moverDeAño,
  parseFallitos,
  type Fallito,
  type FallitoUpdates,
} from '@/services/fallitos/model';
import { watchFallitos, writeFallitos } from '@/services/fallitos/firebase';
import { logger } from '@/utils/logger';

const CACHE_KEY = 'tecnica:fallitos:v1';

export function useFallitos() {
  const [raw, setRaw] = useState<unknown>(null);
  const [synced, setSynced] = useState(false);
  const { settings } = useAppSettings();
  const by = initials(techMeName(settings.techMe, settings.choirName));

  useEffect(() => {
    let live = false;
    AsyncStorage.getItem(CACHE_KEY)
      .then((s) => {
        if (!live && s) setRaw(JSON.parse(s));
      })
      .catch(() => {});
    const off = watchFallitos((v) => {
      live = true;
      setRaw(v);
      setSynced(true);
      AsyncStorage.setItem(CACHE_KEY, JSON.stringify(v ?? null)).catch(
        () => {},
      );
    });
    return off;
  }, []);

  const list: Fallito[] = useMemo(() => parseFallitos(raw), [raw]);

  const actions = useMemo(() => {
    const write = (u: FallitoUpdates) => {
      // Se ve al momento; Firebase lo confirma (o lo manda al volver la red).
      setRaw((r: unknown) => applyUpdates(r, u));
      writeFallitos(u).catch((e) => logger.warn('[fallitos] guardar', e));
    };
    return {
      apuntar: (all: Fallito[], year: number, text: string) =>
        write(apuntar(all, year, text, { by, now: Date.now() })),
      marcar: (id: string, done: boolean) => write(marcar(id, done)),
      corregir: (id: string, text: string) => write(corregir(id, text)),
      moverDeAño: (id: string, year: number) => write(moverDeAño(id, year)),
      borrar: (id: string) => write(borrar(id)),
    };
  }, [by]);

  return { list, synced, actions };
}
