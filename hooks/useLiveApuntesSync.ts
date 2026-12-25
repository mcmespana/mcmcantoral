/**
 * Apuntes del directo (`09` §6), fuera de `LiveContext` para que se lea solo.
 *
 *  - **Quien dirige** publica al empezar o entrar TODOS los compartibles de
 *    las canciones del repertorio y luego solo lo que cambia (altas, cambios
 *    y bajas), escuchando el almacén. Quitar una canción de la lista no es
 *    una baja: solo lo es borrar el apunte o pasarlo a «Solo yo». También quita del nodo lo que borró
 *    entre un directo y otro (`planApuntesPublish` con lo borrado).
 *  - **Todos** (quien sigue y quien dirige) guardan en su aparato lo que hay
 *    en el directo: lo de otros que dirigen, lo de directos anteriores que el
 *    nodo del coro guarda (`keepsApuntes`). Lo que quien dirige borra
 *    desaparece, pero solo lo llegado por este directo.
 *
 * El almacén solo cambia si llega algo nuevo o más reciente: nada repinta
 * la hoja si no hay nada que pintar.
 */
import { useEffect, useMemo, useRef } from 'react';
import { apuntesStore, type Apunte } from '@/services/apuntes';
import type { ApunteSong } from '@/services/apuntes/model';
import {
  apunteBaja,
  apunteEvento,
  liveSongs,
  planApuntesPublish,
  planFollowerApuntes,
  remoteApuntes,
  type ImportedApuntes,
} from '@/services/live/apuntesSync';
import { syncApuntesLive } from '@/services/live/cloud';
import type {
  ApunteEvento,
  LiveMessage,
  LiveView,
} from '@/services/live/protocol';
import { logger } from '@/utils/logger';

export interface LiveApuntesSync {
  role: 'off' | 'master' | 'follower';
  /** Clave del nodo en la nube (la de la sesión del coro). */
  code: string | null;
  /** Clave de la sesión (la de la nube o `local`). */
  sessionKey: string | null;
  view: LiveView;
  broadcast: (msg: LiveMessage) => void;
  /** ¿Va también por la nube? (se mira al publicar, no al pintar). */
  isCloud: () => boolean;
  /** ¿Está llegando ahora el nodo de la nube? (un corte no borra nada). */
  cloudNode: boolean;
  /**
   * Los apuntes del nodo de la nube, todos (la vista guarda como mucho
   * `MAX_APUNTES`): con la vista llena, lo que falta en los dos es una baja.
   */
  cloudApuntes?: ApunteEvento[];
  deviceId: string;
}

export function useLiveApuntesSync({
  role,
  code,
  sessionKey,
  view,
  broadcast,
  isCloud,
  cloudNode,
  cloudApuntes,
  deviceId,
}: LiveApuntesSync): void {
  /**
   * Quien dirige: lo publicado en este directo y las canciones que han pasado
   * por su lista (las que se quitan no se llevan sus apuntes).
   */
  const publishedRef = useRef<{
    sessionId: string | null;
    map: Record<string, string>;
    songs: ApunteSong[];
  }>({ sessionId: null, map: {}, songs: [] });
  /** Lo guardado de este directo (para borrar solo eso). */
  const importedRef = useRef<{ key: string | null; map: ImportedApuntes }>({
    key: null,
    map: {},
  });

  const liveSessionId = view.state?.sessionId ?? null;
  const items = view.state?.repertorio.items;
  const songsKey = useMemo(
    () =>
      JSON.stringify(
        liveSongs(
          (items ?? []).map((i) => ({
            category: i.category,
            filename: i.filename,
          })),
        ),
      ),
    [items],
  );
  const syncRef = useRef({
    broadcast,
    viewApuntes: view.apuntes,
    cloud: false,
    deviceId,
  });
  useEffect(() => {
    syncRef.current = {
      broadcast,
      viewApuntes: view.apuntes,
      cloud: isCloud(),
      deviceId,
    };
  });

  // Quien dirige: publicar.
  useEffect(() => {
    if (role !== 'master' || !code || !liveSessionId) return;
    if (publishedRef.current.sessionId !== liveSessionId) {
      publishedRef.current = { sessionId: liveSessionId, map: {}, songs: [] };
    }
    const songs = liveSongs([
      ...(JSON.parse(songsKey) as ApunteSong[]),
      ...publishedRef.current.songs,
    ]);
    publishedRef.current.songs = songs;
    let cancelled = false;
    let running = false;
    let dirty = false;
    const run = async () => {
      if (running) {
        dirty = true;
        return;
      }
      running = true;
      try {
        do {
          dirty = false;
          const current: Apunte[] = [];
          for (const song of songs)
            current.push(...(await apuntesStore.load(song)));
          const gone = await apuntesStore.loadDeleted();
          if (cancelled) return;
          const ctx = syncRef.current;
          const plan = planApuntesPublish(
            publishedRef.current.map,
            current,
            remoteApuntes(ctx.viewApuntes),
            gone,
          );
          publishedRef.current.map = plan.next;
          if (!plan.upserts.length && !plan.deletes.length) continue;
          const now = Date.now();
          const ups = plan.upserts.map((a) =>
            apunteEvento(a, ctx.deviceId, now),
          );
          for (const ev of ups) ctx.broadcast({ type: 'event', event: ev });
          for (const id of plan.deletes) {
            ctx.broadcast({
              type: 'event',
              event: apunteBaja(id, ctx.deviceId, now),
            });
          }
          if (ctx.cloud) {
            syncApuntesLive(code, ups, plan.deletes).catch((e) =>
              logger.warn('[directo] apuntes', e),
            );
          }
        } while (dirty && !cancelled);
      } catch (e) {
        logger.warn('[directo] sincronizar apuntes', e);
      } finally {
        running = false;
      }
    };
    void run();
    const unsub = apuntesStore.subscribe(() => void run());
    return () => {
      cancelled = true;
      unsub();
    };
  }, [role, code, liveSessionId, songsKey]);

  // Todos: guardar lo que hay en el directo y quitar lo que se borra. Quien
  // dirige tiene su propio estado aunque la nube se corte: para él, que algo
  // falte solo es una baja si el nodo está llegando.
  const liveNow =
    !!view.state && !view.ended && (role !== 'master' || cloudNode);
  const cloudAlive = useMemo(
    () =>
      cloudNode && cloudApuntes
        ? new Set(cloudApuntes.filter((a) => !a.deleted).map((a) => a.id))
        : undefined,
    [cloudNode, cloudApuntes],
  );
  useEffect(() => {
    if (role === 'off' || !sessionKey) return;
    if (importedRef.current.key !== sessionKey) {
      importedRef.current = { key: sessionKey, map: {} };
    }
    const plan = planFollowerApuntes(
      view.apuntes,
      importedRef.current.map,
      liveNow,
      cloudAlive,
    );
    importedRef.current.map = plan.next;
    if (plan.upserts.length) {
      apuntesStore
        .importMany(plan.upserts)
        .catch((e) => logger.warn('[directo] guardar apuntes', e));
    }
    if (plan.removals.length) {
      apuntesStore
        .removeMany(plan.removals)
        .catch((e) => logger.warn('[directo] borrar apuntes', e));
    }
  }, [role, sessionKey, view.apuntes, liveNow, cloudAlive]);
}
