/**
 * Los aciertitos del equipo técnico (`services/aciertitos`): la lista en vivo,
 * con la última copia en el móvil para verla sin red, y las acciones.
 */
import { useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAppSettings } from '@/contexts/AppSettingsContext';
import { initials, techMeName } from '@/services/montaje/model';
import {
  apuntar,
  applyAciertitoUpdates,
  borrar,
  corregir,
  moverDeAño,
  parseAciertitos,
  type Aciertito,
  type AciertitoUpdates,
} from '@/services/aciertitos/model';
import {
  watchAciertitos,
  writeAciertitos,
} from '@/services/aciertitos/firebase';
import { logger } from '@/utils/logger';

const CACHE_KEY = 'tecnica:aciertitos:v1';

export function useAciertitos() {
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
    const off = watchAciertitos((v) => {
      live = true;
      setRaw(v);
      setSynced(true);
      AsyncStorage.setItem(CACHE_KEY, JSON.stringify(v ?? null)).catch(
        () => {},
      );
    });
    return off;
  }, []);

  const list: Aciertito[] = useMemo(() => parseAciertitos(raw), [raw]);

  const actions = useMemo(() => {
    const write = (u: AciertitoUpdates) => {
      // Se ve al momento; Firebase lo confirma (o lo manda al volver la red).
      setRaw((r: unknown) => applyAciertitoUpdates(r, u));
      writeAciertitos(u).catch((e) => logger.warn('[aciertitos] guardar', e));
    };
    return {
      apuntar: (all: Aciertito[], year: number, text: string) =>
        write(apuntar(all, year, text, { by, now: Date.now() })),
      corregir: (id: string, text: string) => write(corregir(id, text)),
      moverDeAño: (id: string, year: number) => write(moverDeAño(id, year)),
      borrar: (id: string) => write(borrar(id)),
    };
  }, [by]);

  return { list, synced, actions };
}
