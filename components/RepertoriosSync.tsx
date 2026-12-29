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
  shareRev,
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
  const { data: songs } = useCatalogSongs();
  const catalogReady = !!songs;
  // Una canción que cambia de número o de categoría sigue en cada lista.
  useEffect(() => {
    if (songs) void repertoriosStore.relocate();
  }, [songs]);
  const { deviceId } = useChoirSession();
  const { settings } = useAppSettings();
  const name = settings.choirName.trim() || undefined;

  // Lo que se comparte: si no hay nada, ni se mira.
  const shared = useMemo(
    () => reps.list.filter((r) => r.link?.owned || r.published),
    [reps.list],
  );

  /** Desde cuándo el evento de ahora no es el de cada lista. */
  const otherEvent = useRef(new Map<string, number>());
  const run = () => {
    if (!deviceId) return;
    for (const rep of shared) {
      const status = listSync.getStatus().get(rep.id);
      // Las subidas con versiones de antes no llevan huella: si están al día,
      // se les pone, y desde ahora sus cambios también suben solos.
      if (rep.link?.owned && !rep.link.rev && cloudState(rep) === 'synced')
        repertoriosStore.update(rep.id, (r) =>
          r.link ? { ...r, link: { ...r.link, rev: shareRev(r) } } : r,
        );
      if (cloudState(rep) === 'push' && status?.cloud !== 'conflict')
        void listSync.upload(rep.id, { deviceId, name }, { auto: true });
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
      // Con calma: al abrir la app puede verse un momento el evento de antes,
      // hasta que llega la configuración.
      const since = otherEvent.current.get(rep.id) ?? Date.now();
      otherEvent.current.set(rep.id, since);
      if (Date.now() - since >= RETRY_MS)
        listSync.release(rep.id, { event: true });
      return;
    }
    otherEvent.current.delete(rep.id);
    const keyOf = (it: Parameters<typeof reps.findSong>[0]) =>
      reps.findSong(it)?.key;
    const pack = toEventPack(rep, published, keyOf);
    const remote = reps.packs.find((p) => p.source?.ref === publishedIdOf(rep));
    const remoteRev = remote ? packRev(remote) : null;
    // Lo mío sin confirmar no es un cambio de otra persona.
    const sent = listSync.unconfirmed(rep.id);
    const last = sent && sent.rev === remoteRev ? sent : published;
    const todo = eventSync(last.rev, packRev(pack), remoteRev);
    const to = { choirId: published.choirId, auto: true };
    if (todo === 'synced' && remote && !sent && published.rev !== remoteRev)
      return repertoriosStore.update(rep.id, (r) =>
        r.published
          ? {
              ...r,
              published: {
                ...r.published,
                rev: packRev(remote),
                keys: itemKeys(remote.items),
              },
            }
          : r,
      );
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
          : mergeItems(r.items, theirs, last.keys, 'mine'),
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
