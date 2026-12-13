import { useCallback, useMemo } from 'react';
import { useAppSettings } from '@/contexts/AppSettingsContext';
import { usePeoplePool } from '@/hooks/useMontajes';
import { mergePeople, techMeName } from '@/services/montaje';

/**
 * Quién eres en el área técnica y las personas que ya se conocen: «Soy…»
 * (se recuerda en el dispositivo; si no hay, el nombre del coro) y los
 * nombres de los equipos de siempre, para no escribirlos cada montaje.
 */
export function useTechMe() {
  const { settings, setSettings } = useAppSettings();
  const pool = usePeoplePool();
  const me = techMeName(settings.techMe, settings.choirName);
  const { techPeople } = settings;

  const people = useMemo(
    () => mergePeople(techPeople, pool, me ? [me] : []),
    [techPeople, pool, me],
  );

  /** Recordar nombres para la próxima vez. */
  const remember = useCallback(
    (names: string[]) => {
      const next = mergePeople(techPeople, names);
      if (next.length !== (techPeople ?? []).length) {
        setSettings({ techPeople: next });
      }
    },
    [techPeople, setSettings],
  );

  /** Ser esta persona (vacío: volver al nombre del coro). */
  const setMe = useCallback(
    (name: string) => {
      const v = name.trim().replace(/\s+/g, ' ');
      setSettings({
        techMe: v,
        ...(v ? { techPeople: mergePeople(techPeople, [v]) } : {}),
      });
    },
    [techPeople, setSettings],
  );

  return { me, people, remember, setMe };
}
