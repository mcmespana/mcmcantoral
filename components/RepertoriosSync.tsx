/**
 * Guardado automático de lo compartido (`15-flujos-playlists-y-directo.md`
 * §3): cuando cambia una playlist que ya está en el coro o puesta en un
 * evento, el cambio sube solo. Una pieza invisible, montada una vez en la
 * raíz; qué toca hacer lo decide `services/repertorios/share.ts`.
 *
 * Espera un poco tras el último cambio (se ordena arrastrando: son muchos
 * seguidos) y, si no hay conexión, lo reintenta al volver a la app y cada
 * medio minuto. Nunca sube por primera vez nada: eso lo pide la persona.
 */
import { useEffect, useMemo, useRef } from 'react';
import { AppState } from 'react-native';
import { useChoirSession } from '@/contexts/ChoirSessionContext';
import { useAppSettings } from '@/contexts/AppSettingsContext';
import { useAdminStatus } from '@/hooks/useAdminStatus';
import { useCatalogSongs } from '@/hooks/useCatalog';
import { useEventos } from '@/hooks/useEventos';
import { useRepertorios } from '@/hooks/useRepertorios';
import {
  cloudState,
  eventSync,
  isSong,
  itemKeys,
  listSync,
  materialize,
  mergeItems,
  packRev,
  publishedIdOf,
  repertoriosStore,
  toEventPack,
  type Repertorio,
} from '@/services/repertorios';

const SETTLE_MS = 1_500;
const RETRY_MS = 30_000;

export default function RepertoriosSync() {
  const reps = useRepertorios();
  const { current } = useEventos();
  const { isAdmin } = useAdminStatus();
  // El tono del día sale del cantoral: sin él, no se publica nada.
  const catalogReady = !!useCatalogSongs().data;
  const { deviceId } = useChoirSession();
  const { settings } = useAppSettings();
  const name = settings.choirName.trim() || undefined;

  // Lo que se comparte: si no hay nada, ni se mira.
  const shared = useMemo(
    () => reps.list.filter((r) => r.link?.owned || r.published),
    [reps.list],
  );

  const run = () => {
    if (!deviceId) return;
    for (const rep of shared) {
      const status = listSync.getStatus().get(rep.id);
      if (cloudState(rep) === 'push' && status?.cloud !== 'conflict')
        void listSync.upload(rep.id, { deviceId, name });
      if (rep.published) syncEvent(rep, rep.published);
    }
  };

  const syncEvent = (
    rep: Repertorio,
    published: NonNullable<Repertorio['published']>,
  ) => {
    if (!catalogReady) return;
    // El evento de ahora ya es otro: la playlist se suelta y vuelve a ser
    // solo tuya (retocarla para otra cosa no cambia lo que se cantó).
    if (
      current?.eventId &&
      (current.eventId !== published.eventId ||
        (current.year ?? null) !== published.year)
    ) {
      repertoriosStore.update(rep.id, (r) => ({ ...r, published: null }));
      return;
    }
    const keyOf = (it: Parameters<typeof reps.findSong>[0]) =>
      reps.findSong(it)?.key;
    const pack = toEventPack(rep, published, keyOf);
    const remote = reps.packs.find((p) => p.source?.ref === publishedIdOf(rep));
    const todo = eventSync(
      published.rev,
      packRev(pack),
      remote ? packRev(remote) : null,
    );
    const to = { choirId: published.choirId };
    if (todo === 'push') {
      // Vacía no se publica nunca: sería quitársela a todos.
      if (isAdmin && rep.items.some(isSong))
        void listSync.publish(rep.id, pack, to);
      return;
    }
    if (!remote || (todo !== 'pull' && todo !== 'merge')) return;
    // Lo ha cambiado otra persona que administra: entra lo suyo sin perder
    // lo mío (y si había cambios míos, la mezcla se publica en la siguiente).
    const theirs = materialize(remote, keyOf).items;
    repertoriosStore.update(rep.id, (r) => ({
      ...r,
      name: todo === 'pull' ? remote.name : r.name,
      items:
        todo === 'pull'
          ? theirs
          : mergeItems(r.items, theirs, published.keys, 'mine'),
      published: {
        ...published,
        rev: packRev(remote),
        keys: itemKeys(theirs),
      },
    }));
  };

  const runRef = useRef(run);
  useEffect(() => {
    runRef.current = run;
  });
  // Tras cada cambio de una lista compartida (o de lo publicado), con calma.
  useEffect(() => {
    if (!shared.length) return;
    const soon = setTimeout(() => runRef.current(), SETTLE_MS);
    const again = setInterval(() => runRef.current(), RETRY_MS);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') runRef.current();
    });
    return () => {
      clearTimeout(soon);
      clearInterval(again);
      sub.remove();
    };
  }, [shared, reps.packs, isAdmin, deviceId, current, catalogReady]);

  return null;
}
