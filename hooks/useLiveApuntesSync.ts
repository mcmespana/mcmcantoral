/**
 * Apuntes del directo (`09` §6), fuera de `LiveContext` para que se lea solo.
 *
 *  - **Quien dirige** publica al empezar o entrar TODOS los compartibles de
 *    las canciones del repertorio y luego solo lo que cambia (altas, cambios
 *    y bajas), escuchando el almacén. Quitar una canción de la lista no es
 *    una baja: solo lo es borrar el apunte o pasarlo a «Solo yo». También
 *    quita del nodo lo que borró entre un directo y otro (`planApuntesPublish`
 *    con lo borrado). A la nube, solo cuando ya ha llegado el nodo de ESTE
 *    directo: antes no se sabe qué hay, y se pisaba lo más nuevo de otra
 *    persona. La wifi no espera.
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
  newerInCloud,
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
  /** El directo (`LiveState.sessionId`) que trae ahora el nodo de la nube. */
  cloudSessionId: string | null;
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
  cloudSessionId,
  deviceId,
}: LiveApuntesSync): void {
  /**
   * Quien dirige: lo publicado en este directo, por cada camino, y las
   * canciones que han pasado por su lista (las que se quitan no se llevan sus
   * apuntes).
   */
  const publishedRef = useRef<{
    sessionId: string | null;
    wire: Record<string, string>;
    cloud: Record<string, string>;
    songs: ApunteSong[];
  }>({ sessionId: null, wire: {}, cloud: {}, songs: [] });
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
    cloudApuntes,
    cloud: false,
    deviceId,
  });
  useEffect(() => {
    syncRef.current = {
      broadcast,
      viewApuntes: view.apuntes,
      cloudApuntes,
      cloud: isCloud(),
      deviceId,
    };
  });

  // Al reabrir con la misma clave, el nodo puede ser aún el del directo de
  // antes: vale cuando trae el estado de este.
  const cloudReady = cloudNode && cloudSessionId === liveSessionId;

  // Quien dirige: publicar.
  useEffect(() => {
    if (role !== 'master' || !code || !liveSessionId) return;
    if (publishedRef.current.sessionId !== liveSessionId) {
      publishedRef.current = {
        sessionId: liveSessionId,
        wire: {},
        cloud: {},
        songs: [],
      };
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
          const pub = publishedRef.current;
          const now = Date.now();
          const events = (list: Apunte[]) =>
            list.map((a) => apunteEvento(a, ctx.deviceId, now));
          const wire = planApuntesPublish(
            pub.wire,
            current,
            remoteApuntes(ctx.viewApuntes),
            gone,
          );
          pub.wire = wire.next;
          for (const event of events(wire.upserts))
            ctx.broadcast({ type: 'event', event });
          for (const id of wire.deletes) {
            ctx.broadcast({
              type: 'event',
              event: apunteBaja(id, ctx.deviceId, now),
            });
          }
          if (!ctx.cloud || !cloudReady) continue;
          const cloud = planApuntesPublish(
            pub.cloud,
            current,
            remoteApuntes(ctx.cloudApuntes ?? []),
            gone,
          );
          pub.cloud = cloud.next;
          syncApuntesLive(code, events(cloud.upserts), cloud.deletes).catch(
            (e) => logger.warn('[directo] apuntes', e),
          );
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
  }, [role, code, liveSessionId, songsKey, cloudReady]);

  // Todos: guardar lo que hay en el directo y quitar lo que se borra. Quien
  // dirige tiene su propio estado aunque la nube se corte: para él, que algo
  // falte solo es una baja si el nodo (el de este directo) está llegando.
  const liveNow =
    !!view.state && !view.ended && (role !== 'master' || cloudReady);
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
    const upserts = [
      ...plan.upserts,
      ...newerInCloud(view.apuntes, cloudApuntes ?? []),
    ];
    if (upserts.length) {
      apuntesStore
        .importMany(upserts)
        .catch((e) => logger.warn('[directo] guardar apuntes', e));
    }
    if (plan.removals.length) {
      apuntesStore
        .removeMany(plan.removals)
        .catch((e) => logger.warn('[directo] borrar apuntes', e));
    }
  }, [role, sessionKey, view.apuntes, liveNow, cloudAlive, cloudApuntes]);
}
