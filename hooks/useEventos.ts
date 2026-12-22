/**
 * Los eventos con sus ediciones (años) y repertorios, y la edición de ahora
 * (`services/repertorios/eventos.ts`, `12-playlists-y-eventos.md`). Ligero:
 * solo lee los repertorios publicados y la config, no el almacén.
 */
import { useMemo } from 'react';
import { buildEvents, parsePacks } from '@/services/repertorios';
import { EVENTOS_ANOTADOS } from '@/constants/eventosAnotados';
import { useCatalogPacks } from '@/hooks/useCatalog';
import { useCantoralConfig } from '@/hooks/useCantoralConfig';

export function useEventos() {
  const packsRaw = useCatalogPacks();
  const { event, reviewTag } = useCantoralConfig();
  return useMemo(
    () =>
      buildEvents(
        parsePacks(packsRaw),
        event,
        undefined,
        // En revisión de tiendas no hay eventos.
        reviewTag ? [] : EVENTOS_ANOTADOS,
      ),
    [packsRaw, event, reviewTag],
  );
}
