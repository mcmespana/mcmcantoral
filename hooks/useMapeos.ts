/**
 * Los mapeos de direcciones para las pantallas (`services/mapeo`). Cada
 * acción es un cambio pequeño que se ve al momento y se manda cuando hay red;
 * las marcas llevan tus iniciales (Ajustes → nombre del coro o «Soy…»).
 */
import { useEffect, useSyncExternalStore } from 'react';
import {
  cambiarCanal,
  cambiarMeta,
  borrarMapeo,
  copiarContenido,
  crearMapeo,
  esLibre,
  filaNueva,
  marcar,
  marcarHallazgo,
  marcarVarios,
  mapeoStore,
  newId,
  ponerCanal,
  ponerNota,
  ponerSeccion,
  quitarCanal,
  quitarNota,
  reemplazarContenido,
  type Canal,
  type CampoCanal,
  type Contenido,
  type Estado,
  type Hallazgo,
  type HzEstado,
  type MapeoMeta,
  type NotaK,
} from '@/services/mapeo';
import { revisarConIa } from '@/services/mapeo/ia';
import { planSemilla } from '@/services/mapeo/semilla';
import { campoLabel } from '@/services/mapeo/model';
import { initials, montajeStore, techMeName } from '@/services/montaje';
import { useAppSettings } from '@/contexts/AppSettingsContext';
import { useMontajes } from '@/hooks/useMontajes';

function useStoreState() {
  const state = useSyncExternalStore(
    mapeoStore.subscribe,
    mapeoStore.getState,
    mapeoStore.getState,
  );
  useEffect(() => {
    void mapeoStore.init();
  }, []);
  return state;
}

/** Leer del almacén SIEMPRE por aquí (como `useMontajeRead`). */
export function useMapeoRead<T>(read: () => T): T {
  return useSyncExternalStore(mapeoStore.subscribe, read, read);
}

function useBy(): string | undefined {
  const { settings } = useAppSettings();
  return initials(techMeName(settings.techMe, settings.choirName));
}

const makeId = () => newId(Date.now());

function pedirRevision(id: string, by?: string) {
  const meta = mapeoStore.meta(id);
  const m = mapeoStore.mapeo(id);
  if (meta && m) void revisarConIa(mapeoStore, meta, m, by);
}

export function useMapeos() {
  const state = useStoreState();
  const by = useBy();
  const { active, archived } = useMapeoRead(() => mapeoStore.index());
  return {
    ...state,
    active,
    archived,
    /** Uno nuevo con su contenido (importado o copiado). Devuelve su id. */
    create(
      meta: Omit<MapeoMeta, 'id' | 'archived' | 'createdAt' | 'updatedAt'>,
      doc: Contenido,
    ): string {
      const id = makeId();
      const now = Date.now();
      mapeoStore.apply(
        crearMapeo(
          { id, ...meta, archived: false, createdAt: now, updatedAt: now },
          doc,
        ),
      );
      return id;
    },
    /** Una copia de otro, sin marcas (para el año que viene). */
    duplicate(
      fromId: string,
      meta: Pick<MapeoMeta, 'title'> & Partial<MapeoMeta>,
    ) {
      const src = mapeoStore.mapeo(fromId);
      if (!src) return null;
      const id = makeId();
      const now = Date.now();
      mapeoStore.apply(
        crearMapeo(
          {
            ...meta,
            id,
            archived: false,
            createdAt: now,
            updatedAt: now,
          },
          copiarContenido(src),
        ),
      );
      return id;
    },
    setArchived(id: string, archived: boolean) {
      mapeoStore.apply(cambiarMeta(id, { archived }));
    },
    remove(id: string) {
      mapeoStore.apply(borrarMapeo(id, Date.now()));
    },
    preload(id: string) {
      return mapeoStore.open(id);
    },
    /** Pedir la revisión con IA de uno (p. ej., recién importado). */
    revisarConIa(id: string) {
      pedirRevision(id, by);
    },
  };
}

/** Mantiene bajado el contenido de un mapeo mientras haga falta (p. ej.,
 *  para duplicarlo desde la lista sin haberlo abierto). */
export function useMapeoPreload(id: string | undefined) {
  useEffect(() => (id ? mapeoStore.open(id) : undefined), [id]);
}

/** Los mapeos de un montaje (para su pestaña de documentación). */
export function useMapeosDeMontaje(montajeId: string): MapeoMeta[] {
  useStoreState();
  return useMapeoRead(() => mapeoStore.deMontaje(montajeId));
}

/**
 * La semilla de Villancicos (`services/mapeo/semilla.ts`): en cuanto los
 * dos índices han llegado de Firebase, crea el mapeo de Edificio Hucha si
 * no está. Se llama desde las pantallas del área técnica.
 */
export function useMapeoSemilla() {
  const state = useStoreState();
  const montajes = useMontajes();
  const ids = useMapeoRead(() => mapeoStore.index().ids);
  const montajesSynced = montajes.synced;
  const all = montajes.active;
  useEffect(() => {
    const plan = planSemilla({
      mapeosSynced: state.synced && state.online,
      mapeoIds: ids,
      montajesSynced: montajesSynced && montajeStore.getState().online,
      montajes: all,
      now: Date.now(),
    });
    if (plan) mapeoStore.apply(plan);
  }, [state.synced, state.online, ids, montajesSynced, all]);
}

export function useMapeo(id: string) {
  const state = useStoreState();
  useEffect(() => mapeoStore.open(id), [id]);
  const by = useBy();
  const mapeo = useMapeoRead(() => mapeoStore.mapeo(id));
  const meta = useMapeoRead(() => mapeoStore.meta(id));

  const nota = (txt: string, k: NotaK, c?: string) => {
    const t = txt.trim();
    if (!t) return;
    mapeoStore.apply([
      ponerNota(id, { id: makeId(), at: Date.now(), by, txt: t, k, c }),
    ]);
  };

  /** Cambiar un canal; lo cambiado queda apuntado («Medio: Beta → SM58»). */
  const editarCanal = (next: Canal) => {
    const prev = mapeo?.canales.find((c) => c.id === next.id);
    mapeoStore.apply(
      prev ? cambiarCanal(id, prev, next) : [ponerCanal(id, next)],
    );
    if (!prev || esLibre(prev)) return;
    const cambios = (
      ['origen', 'destino', 'manguera', 'mesa', 'medio', 'dca', 'n'] as const
    )
      .filter((k) => (prev[k] ?? '') !== (next[k] ?? ''))
      .map((k) => `${campoLabel(k)}: ${prev[k] || '—'} → ${next[k] || '—'}`);
    const claves = new Set([
      ...Object.keys(prev.extra ?? {}),
      ...Object.keys(next.extra ?? {}),
    ]);
    for (const k of claves) {
      const a = prev.extra?.[k] ?? '';
      const b = next.extra?.[k] ?? '';
      if (a !== b) cambios.push(`${k}: ${a || '—'} → ${b || '—'}`);
    }
    if (cambios.length) nota(cambios.join(' · '), 'cambio', next.id);
  };

  return {
    ...state,
    mapeo,
    meta,
    by,
    actions: {
      marcar(cid: string, s: Estado) {
        mapeoStore.apply([marcar(id, cid, s, Date.now(), by)]);
      },
      marcarVarios(cids: string[], s: Estado) {
        mapeoStore.apply(marcarVarios(id, cids, s, Date.now(), by));
      },
      /** Falla: se marca y, si se dice por qué, queda en las incidencias. */
      falla(cid: string, porque?: string) {
        mapeoStore.apply([marcar(id, cid, 'falla', Date.now(), by)]);
        if (porque?.trim()) nota(porque, 'falla', cid);
      },
      editarCanal,
      nota,
      quitarNota(nid: string) {
        mapeoStore.apply([quitarNota(id, nid)]);
      },
      hallazgo(h: Hallazgo, s: HzEstado | null) {
        mapeoStore.apply([marcarHallazgo(id, h.id, s, Date.now(), by, h.txt)]);
      },
      /** El arreglo de un toque de un hallazgo; queda «arreglado». */
      arreglar(h: Hallazgo) {
        if (!h.fix || !mapeo) return;
        const c = mapeo.canales.find((x) => x.id === h.fix?.c);
        if (!c) return;
        const campo: CampoCanal = h.fix.campo;
        editarCanal({ ...c, [campo]: h.fix.valor || undefined });
        mapeoStore.apply([
          marcarHallazgo(id, h.id, 'arreglado', Date.now(), by, h.txt),
        ]);
      },
      /**
       * Varios arreglos de golpe: cada canal se cambia una vez con todos sus
       * arreglos (y una nota con lo cambiado) y los hallazgos quedan
       * «arreglados».
       */
      arreglarVarios(hs: Hallazgo[]) {
        if (!mapeo) return;
        const porCanal = new Map<string, Canal>();
        for (const h of hs) {
          if (!h.fix) continue;
          const c =
            porCanal.get(h.fix.c) ??
            mapeo.canales.find((x) => x.id === h.fix?.c);
          if (!c) continue;
          porCanal.set(c.id, { ...c, [h.fix.campo]: h.fix.valor || undefined });
        }
        for (const next of porCanal.values()) editarCanal(next);
        const at = Date.now();
        mapeoStore.apply(
          hs.map((h) => marcarHallazgo(id, h.id, 'arreglado', at, by, h.txt)),
        );
      },
      /** Cambiar un campo en varios canales («todos al DCA 5»). */
      ponerEnVarios(cids: string[], campo: CampoCanal, valor: string) {
        if (!mapeo) return;
        const v = valor.trim();
        for (const cid of cids) {
          const c = mapeo.canales.find((x) => x.id === cid);
          if (!c) continue;
          editarCanal(
            campo === 'origen'
              ? { ...c, origen: v }
              : { ...c, [campo]: v || undefined },
          );
        }
      },
      /** Una fila nueva al final de una sección; devuelve su id. */
      anadirFila(sid: string): string | null {
        if (!mapeo) return null;
        const c = filaNueva(mapeo, sid, Date.now());
        mapeoStore.apply([ponerCanal(id, c)]);
        return c.id;
      },
      quitarFilas(cids: string[]) {
        mapeoStore.apply(cids.flatMap((cid) => quitarCanal(id, cid)));
      },
      /** Cambiar una celda tal cual (tablas sueltas y columnas nuevas). */
      ponerCanalTalCual(c: Canal) {
        editarCanal(c);
      },
      renombrarSeccion(sid: string, t: string) {
        const s = mapeo?.secciones.find((x) => x.id === sid);
        const v = t.trim();
        if (!s || !v || v === s.t) return;
        mapeoStore.apply([ponerSeccion(id, { ...s, t: v })]);
      },
      /** Lee del almacén al momento: vale justo después de reimportar. */
      revisarConIa() {
        pedirRevision(id, by);
      },
      reemplazar(doc: Contenido) {
        if (!mapeo) return;
        mapeoStore.apply(reemplazarContenido(id, mapeo, doc));
      },
      patchMeta(patch: Parameters<typeof cambiarMeta>[1]) {
        mapeoStore.apply(cambiarMeta(id, patch));
      },
    },
  };
}
