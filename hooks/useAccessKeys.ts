/**
 * Lo que este móvil tiene abierto con una llave (`utils/accessKeys.ts`): el
 * área del equipo técnico, la edición rápida y el código del evento. Se
 * guarda la HUELLA con la que se abrió (`@cantoral_llaves_v1`): si alguien
 * cambia la llave en la configuración, se vuelve a pedir.
 */
import { useCallback, useEffect, useSyncExternalStore } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCantoralConfig } from '@/hooks/useCantoralConfig';
import { checkKey, expectedHash, type AccessScope } from '@/utils/accessKeys';
import { logger } from '@/utils/logger';

const STORAGE_KEY = '@cantoral_llaves_v1';

type Stored = Partial<Record<AccessScope | 'evento', string>>;

let stored: Stored = {};
let loaded = false;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();
// La instantánea es un objeto NUEVO en cada cambio (también al terminar de
// cargar sin nada guardado): si no, `useSyncExternalStore` no repinta.
let state = { stored, loaded };

function emit() {
  state = { stored, loaded };
  listeners.forEach((l) => l());
}

function load(): Promise<void> {
  if (!loading) {
    loading = AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        const parsed = raw ? JSON.parse(raw) : null;
        if (parsed && typeof parsed === 'object') stored = parsed;
      })
      .catch((e) => logger.warn('[llaves] ilegibles', e))
      .finally(() => {
        loaded = true;
        emit();
      });
  }
  return loading;
}

function save(next: Stored) {
  stored = next;
  emit();
  AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch((e) =>
    logger.warn('[llaves] no se guardaron', e),
  );
}

/** Apuntar que se puso bien el código del evento (su huella del panel). */
export function rememberEventCode(leadPinHash: string) {
  void load().then(() => save({ ...stored, evento: leadPinHash }));
}

const snapshot = () => state;
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

export function useAccessKeys() {
  const config = useCantoralConfig();
  const { stored: keys, loaded: ready } = useSyncExternalStore(
    subscribe,
    snapshot,
    snapshot,
  );
  useEffect(() => {
    void load();
  }, []);

  const hashes: Record<AccessScope, string | undefined> = {
    tecnico: config.techKeyHash,
    edicion: config.editKeyHash,
  };
  const isOpen = (scope: AccessScope) =>
    keys[scope] === expectedHash(scope, hashes[scope]);

  /** Probar una llave: si vale, queda abierta en este móvil. */
  const tryKey = useCallback(
    (scope: AccessScope, text: string): boolean => {
      const configHash =
        scope === 'tecnico' ? config.techKeyHash : config.editKeyHash;
      if (!checkKey(scope, text, configHash)) return false;
      save({ ...stored, [scope]: expectedHash(scope, configHash) });
      return true;
    },
    [config.techKeyHash, config.editKeyHash],
  );

  const forget = useCallback((scope: AccessScope) => {
    const next = { ...stored };
    delete next[scope];
    save(next);
  }, []);

  const eventHash = config.event?.leadPinHash;
  return {
    ready,
    tecnico: isOpen('tecnico'),
    edicion: isOpen('edicion'),
    /** Puso el código del evento vigente. */
    evento: !!eventHash && keys.evento === eventHash,
    tryKey,
    forget,
  };
}
