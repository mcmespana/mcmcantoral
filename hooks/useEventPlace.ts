/**
 * Una lista y el evento (`15-flujos-playlists-y-directo.md`, A1-A4): ponerla,
 * quitarla, publicar para todos lo que se ha cambiado aquí y volver a lo
 * publicado. Lo que se publica solo tras cada cambio va aparte
 * (`components/RepertoriosSync.tsx`).
 */
import { useMemo } from 'react';
import { useToast } from '@/contexts/AppToastContext';
import { useAdminStatus } from '@/hooks/useAdminStatus';
import { useCantoralConfig } from '@/hooks/useCantoralConfig';
import { useEventos } from '@/hooks/useEventos';
import { useListSyncStatus } from '@/hooks/useListSync';
import type { useRepertorios } from '@/hooks/useRepertorios';
import { removeEventPack } from '@/services/eventPacks';
import {
  eventCopyOf,
  freshCopy,
  isSong,
  listSync,
  overridePack,
  packRev,
  publishedIdOf,
  sameAsPublished,
  toEventPack,
  type Repertorio,
  type RepertorioSongItem,
} from '@/services/repertorios';
import { confirmAsync } from '@/utils/confirmDialog';
import { h } from '@/utils/haptics';
import { eventStatus, type StatusLine } from '@/utils/listStatus';
import { logger } from '@/utils/logger';

export function useEventPlace(
  /** Lo que se ve: la playlist o la copia de trabajo. */
  rep: Repertorio | undefined,
  /** El publicado, si se está viendo un repertorio de un evento. */
  pack: Repertorio | undefined,
  reps: ReturnType<typeof useRepertorios>,
) {
  const { toast } = useToast();
  const { isAdmin } = useAdminStatus();
  const config = useCantoralConfig();
  const eventos = useEventos();
  const { event: phase } = useListSyncStatus(rep?.id);
  const { current } = eventos;
  const group = eventos.groups.find((g) => g.id === current?.eventId);
  const choirId = config.event?.choir?.id;
  const { findSong } = reps;

  const name = group
    ? [group.title, current?.year].filter(Boolean).join(' ')
    : '';
  /** La playlist se puede poner en el evento de ahora. */
  const offered =
    !!rep &&
    !pack &&
    config.effectiveMode === 'navidad' &&
    !!choirId &&
    !!group;

  /** Puesta en un evento desde este aparato. */
  const own = rep?.published ? rep : null;
  const ref = own?.published ? publishedIdOf(own) : undefined;
  const remote = ref ? reps.byId(`pack:${ref}`) : undefined;
  // Publicada desde aquí y ya no está: la ha quitado alguien.
  const inEvent = !!own?.published && (!!remote || !own.published.rev);

  const { pending, dirty } = useMemo(() => {
    const keyOf = (it: RepertorioSongItem) => findSong(it)?.key;
    const place = own?.published;
    const mine = place && packRev(toEventPack(own, place, keyOf));
    return {
      // Que se vea aquí no basta: hasta que la nube lo confirma, va de camino.
      pending:
        !!place && (!remote || mine !== packRev(remote) || mine !== place.rev),
      dirty:
        !!rep && !!pack && !place ? !sameAsPublished(rep, pack, keyOf) : false,
    };
  }, [own, remote, rep, pack, findSong]);

  const status: StatusLine | null =
    own && inEvent ? eventStatus(own, phase, { pending, isAdmin }) : null;

  const keyOf = (it: RepertorioSongItem) => findSong(it)?.key;

  const say = (res: string, done: string) => {
    if (res === 'ok') {
      h.success();
      toast.show({ variant: 'success', label: done });
    } else if (res === 'offline')
      toast.show({ label: 'Sin conexión: saldrá cuando vuelva' });
    else if (res === 'error')
      toast.show({
        variant: 'danger',
        label: 'No se ha podido publicar. ¿Sigue valiendo el código?',
      });
  };

  /** Quita del evento lo publicado con ese id. */
  const removeRef = async (
    id: string,
    message: string,
    /** Antes de quitarlo; devuelve cómo volver atrás si no sale. */
    before?: () => () => void,
  ) => {
    const ok = await confirmAsync({
      title: `¿Quitar «${rep?.name}» del evento?`,
      message,
      confirmLabel: 'Quitar',
      destructive: true,
    });
    if (!ok || !choirId) return false;
    const back = before?.();
    try {
      await removeEventPack(choirId, id);
      return true;
    } catch (e) {
      logger.warn('[evento] quitar', e);
      back?.();
      toast.show({ variant: 'danger', label: 'No se ha podido quitar' });
      return false;
    }
  };

  return {
    /** «Villancicos Solidarios 2026». */
    name: own?.published
      ? [own.published.eventTitle, own.published.year].filter(Boolean).join(' ')
      : name,
    offered: offered && !!rep?.items.some(isSong),
    inEvent,
    status,
    /** Lo de este aparato no es lo publicado (en una copia de trabajo). */
    dirty,
    publishing: phase === 'busy',
    /** Se puede publicar para todos desde aquí. */
    canPublish: isAdmin && !!choirId,

    /** Poner la playlist en el evento: desde ahora, sus cambios salen solos. */
    put: async () => {
      if (!rep || !group || !choirId) return;
      const target = {
        eventId: group.id,
        eventTitle: group.title,
        year: current?.year ?? null,
        choir: config.event?.choir,
      };
      const res = await listSync.publish(
        rep.id,
        toEventPack(rep, target, keyOf),
        { choirId },
        target,
      );
      say(res, `Ya está en ${name}`);
    },

    /** La playlist deja el evento y sigue siendo tuya. */
    takeOut: async () => {
      if (!own || !ref) return false;
      const { id, published } = own;
      return removeRef(
        ref,
        'Deja de salir a todo el mundo. Tu playlist no se toca.',
        // Suelta primero: si no, un cambio de ahora la volvería a publicar.
        () => {
          listSync.release(id, { event: true });
          return () => reps.update(id, (r) => ({ ...r, published }));
        },
      );
    },

    /** Lo mismo, desde el repertorio publicado (lo puso otra persona). */
    takeOutPack: () =>
      pack?.source?.ref
        ? removeRef(pack.source.ref, 'Deja de salir a todo el mundo.')
        : Promise.resolve(false),

    /** Lo que se ha cambiado aquí, para todos. */
    saveForAll: async () => {
      if (!rep || !pack?.source?.ref || !choirId) return;
      const res = await listSync.publish(
        rep.id,
        overridePack(rep, pack, keyOf),
        { choirId, ref: pack.source.ref },
      );
      say(res, 'Guardado para todos');
    },

    /** Lo mío fuera: como está publicado. */
    revert: async () => {
      if (!pack) return;
      const ok = await confirmAsync({
        title: '¿Volver al publicado?',
        message:
          'Se pierde lo que has cambiado en este dispositivo: canciones, orden y tonos.',
        confirmLabel: 'Volver',
        destructive: true,
      });
      if (!ok) return;
      const copy = eventCopyOf(reps.list, pack);
      if (!copy) return;
      const fresh = freshCopy(pack, keyOf);
      reps.update(copy.id, (r) => ({ ...fresh, id: r.id }));
      h.success();
    },
  };
}
