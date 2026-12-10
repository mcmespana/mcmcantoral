/**
 * Quien dirige cambia el tono, la cejilla o lo de un instrumento de una
 * canción: se guarda en su repertorio (el que suena) y el del directo lo
 * copia (`liveVoicingFrom`), para que la Lista de quien sigue —y quien va
 * por libre— diga lo mismo que suena. `onChange` recibe el repertorio nuevo
 * del directo: con él se publica también la playlist del coro, la que leen
 * MCM App y las versiones viejas (como al editar el repertorio; revisión,
 * 10/12/2026: allí se quedaba el tono de antes).
 */
import { useEffect, useRef, type RefObject } from 'react';
import { liveVoicingFrom } from '@/services/live/convert';
import { repertoriosStore } from '@/services/repertorios';
import type { LiveState } from '@/services/live/protocol';

export function useLiveVoicingSync(
  master: boolean,
  started: RefObject<LiveState | null>,
  current: () => LiveState | null,
  commit: (patch: { repertorio: LiveState['repertorio'] }) => void,
  onChange?: (repertorio: LiveState['repertorio']) => void,
): void {
  // La última, sin volver a suscribirse cuando cambia de identidad.
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    onChangeRef.current = onChange;
  });
  useEffect(() => {
    if (!master) return;
    const sync = () => {
      const s = started.current ? current() : null;
      if (!s) return;
      const rep = repertoriosStore.get(s.repertorio.id);
      if (!rep) return;
      const next = liveVoicingFrom(s.repertorio, rep);
      if (!next) return;
      commit({ repertorio: next });
      onChangeRef.current?.(next);
    };
    sync();
    return repertoriosStore.subscribe(sync);
  }, [master, started, current, commit]);
}
