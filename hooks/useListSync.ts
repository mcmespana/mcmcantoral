/**
 * Cómo va una lista con el coro y el evento, para pintarlo
 * (`services/repertorios/sync.ts`), y quién es este aparato al subir.
 */
import { useMemo, useSyncExternalStore } from 'react';
import { useChoirSession } from '@/contexts/ChoirSessionContext';
import { useAppSettings } from '@/contexts/AppSettingsContext';
import {
  listSync,
  type ListSyncStatus,
  type Who,
} from '@/services/repertorios';

const NONE: ListSyncStatus = {};

export function useListSyncStatus(id: string | undefined): ListSyncStatus {
  const all = useSyncExternalStore(
    listSync.subscribe,
    listSync.getStatus,
    listSync.getStatus,
  );
  return (id && all.get(id)) || NONE;
}

/** El aparato y, si lo ha puesto en Ajustes, su nombre. */
export function useWho(): Who {
  const { deviceId } = useChoirSession();
  const { settings } = useAppSettings();
  const name = settings.choirName.trim() || undefined;
  return useMemo(() => ({ deviceId, name }), [deviceId, name]);
}
