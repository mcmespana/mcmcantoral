/**
 * El inventario técnico para las pantallas (`services/inventario`). Cada
 * acción es un cambio pequeño que se ve al momento y se manda cuando hay
 * red; el historial lleva las iniciales de tu nombre del coro (Ajustes).
 *
 * Leer SIEMPRE con `useInventarioRead` (como `useMontajeRead`): llamar a
 * `inventarioStore.index()` a pelo en el render lo memoriza el React
 * Compiler y la pantalla no se entera de los cambios.
 */
import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import {
  abiertaDe,
  alta,
  borrarFicha,
  colorLibre,
  borrarPiezas,
  cerrar,
  deshacerAlta,
  duplicar,
  editFicha,
  editPieza,
  etiquetarFicha,
  etiquetarPieza,
  inventarioStore,
  juntar,
  marcar,
  probada,
  type Prueba,
  mover,
  newId,
  nuevaRevision,
  nextOrder,
  putSalida,
  salidaCambia,
  salidaDeMontaje,
  ponerQR,
  putDueno,
  putLugar,
  removeLugar,
  separar,
  setCode,
  setDueno,
  setEstado,
  type AltaInput,
  type Ctx,
  type Destino,
  type Dueno,
  type Estado,
  type Etiquetado,
  type Ficha,
  type Index,
  type LogEntry,
  type Marca,
  type Lugar,
  type Pegatina,
  type Pieza,
  type SitioRevision,
} from '@/services/inventario';
import {
  initials,
  techMeName,
  type Montaje,
  type MontajeMeta,
} from '@/services/montaje/model';
import { useAppSettings } from '@/contexts/AppSettingsContext';

export function useInventarioRead<T>(read: () => T): T {
  return useSyncExternalStore(inventarioStore.subscribe, read, read);
}

export function useInventarioState() {
  const state = useSyncExternalStore(
    inventarioStore.subscribe,
    inventarioStore.getState,
    inventarioStore.getState,
  );
  useEffect(() => {
    void inventarioStore.init();
  }, []);
  return state;
}

/** El índice del inventario (se vuelve a pedir con cada cambio). */
export function useInventarioIndex(): Index {
  useInventarioState();
  return useInventarioRead(() => inventarioStore.index());
}

export type AltaHecha = ReturnType<typeof alta> & { before: Index };

export function useInventarioActions() {
  const { settings } = useAppSettings();
  const by = initials(techMeName(settings.techMe, settings.choirName));

  return useMemo(() => {
    const ctx = (): Ctx => ({
      now: Date.now(),
      ...(by ? { by } : {}),
      makeId: () => newId(Date.now()),
    });
    const ix = () => inventarioStore.index();
    const apply = inventarioStore.apply.bind(inventarioStore);

    return {
      by,
      /** Dar de alta; devuelve lo necesario para deshacer. */
      alta(input: AltaInput): AltaHecha {
        const before = ix();
        const r = alta(before, input, ctx());
        apply(r.changes);
        return { ...r, before };
      },
      deshacer(done: AltaHecha) {
        apply(deshacerAlta(done.before, done, ctx()));
      },
      mover(ids: string[], d: Destino) {
        apply(mover(ix(), ids, d, ctx()));
      },
      setEstado(ids: string[], st: Estado, note?: string) {
        apply(setEstado(ix(), ids, st, ctx(), note));
      },
      setDueno(ids: string[], dueno?: string) {
        apply(setDueno(ix(), ids, dueno, ctx()));
      },
      editPieza(p: Pieza, why?: string) {
        apply(editPieza(ix(), p, ctx(), why));
      },
      editFicha(f: Ficha) {
        apply(editFicha(f, ctx()));
      },
      borrarPiezas(ids: string[]) {
        apply(borrarPiezas(ix(), ids, ctx()));
      },
      borrarFicha(id: string) {
        apply(borrarFicha(ix(), id, ctx()));
      },
      separar(loteId: string, n: number, codes?: string[]) {
        const r = separar(ix(), loteId, n, ctx(), codes);
        apply(r.changes);
        return r.ids;
      },
      juntar(ids: string[]) {
        apply(juntar(ix(), ids, ctx()));
      },
      duplicar(id: string, times: number) {
        const r = duplicar(ix(), id, times, ctx());
        apply(r.changes);
        return r.ids;
      },
      /** Poner el código; si ya lo lleva otra pieza, la devuelve sin tocar. */
      setCode(id: string, code: string | null): Pieza | undefined {
        const r = setCode(ix(), id, code, ctx());
        apply(r.changes);
        return r.taken;
      },
      /**
       * Etiquetar (F3): el código va a la siguiente unidad sin etiqueta de la
       * ficha, o a esa pieza; de un lote se separa una unidad.
       */
      etiquetarFicha(fichaId: string, code: string): Etiquetado {
        const r = etiquetarFicha(ix(), fichaId, code, ctx());
        apply(r.changes);
        return r;
      },
      etiquetarPieza(piezaId: string, code: string): Etiquetado {
        const r = etiquetarPieza(ix(), piezaId, code, ctx());
        apply(r.changes);
        return r;
      },
      /**
       * F4: dejar la salida de un montaje como dicen sus marcas (lo cogido a
       * la ida menos lo recogido a la vuelta). Solo escribe si cambia.
       */
      syncSalida(
        meta: Pick<MontajeMeta, 'id' | 'title' | 'kind' | 'lugar'> & {
          archived?: boolean;
        },
        m: Montaje,
      ): void {
        const now = ix();
        const next = salidaDeMontaje(now, meta, m, Date.now());
        if (salidaCambia(now.inv.salidas[meta.id], next)) {
          apply([putSalida(meta.id, next)]);
        }
      },
      /**
       * F4: soltar lo que tenía un montaje (al borrarlo, o al archivar una
       * instalación). Lo suyo vuelve a contar en su sitio.
       */
      soltarSalida(id: string): void {
        if (ix().inv.salidas[id]) apply([putSalida(id, null)]);
      },
      /** F5: la revisión abierta de un sitio, o una nueva. */
      revisar(sitio: SitioRevision): string {
        const open = abiertaDe(ix(), sitio);
        if (open) return open.id;
        const { id, change } = nuevaRevision(sitio, ctx());
        apply([change]);
        return id;
      },
      marcar(
        revId: string,
        piezaId: string,
        marca: Omit<Marca, 'at' | 'by'> | null,
      ): void {
        apply([marcar(revId, piezaId, marca, ctx())]);
      },
      cerrarRevision(revId: string, sinMarcarFalta: boolean): void {
        const r = ix().inv.revisiones.find((x) => x.id === revId);
        if (r) apply(cerrar(ix(), r, ctx(), sinMarcarFalta));
      },
      /** Día de pruebas: funciona, sigue mal o para retirar. */
      probada(id: string, r: Prueba, note?: string): void {
        apply(probada(ix(), id, r, ctx(), note));
      },
      /** QR propios para imprimir: guarda los códigos nuevos. */
      ponerQR(ids: string[]): { pegatinas: Pegatina[]; lotes: number } {
        const r = ponerQR(ix(), ids, ctx());
        apply(r.changes);
        return { pegatinas: r.pegatinas, lotes: r.lotes };
      },
      saveLugar(
        l: Omit<Lugar, 'id' | 'order' | 'u'> & { id?: string; order?: number },
      ): string {
        const id = l.id ?? newId(Date.now());
        const now = ix();
        const siblings = now.hijos.get(l.parent ?? '') ?? [];
        // Una zona nueva de arriba sin color: se le da uno libre.
        const color =
          l.color ?? (!l.id && !l.parent ? colorLibre(now) : undefined);
        apply([
          putLugar({
            ...l,
            ...(color ? { color } : {}),
            id,
            order: l.order ?? nextOrder(siblings),
            u: Date.now(),
          }),
        ]);
        return id;
      },
      removeLugar(id: string) {
        apply(removeLugar(ix(), id, ctx()));
      },
      saveDueno(d: Omit<Dueno, 'id' | 'u'> & { id?: string }): string {
        const id = d.id ?? newId(Date.now());
        apply([putDueno({ ...d, id, u: Date.now() })]);
        return id;
      },
    };
  }, [by]);
}

/** El historial de una pieza: Firebase + lo que aún está en la cola. */
export function usePiezaLog(piezaId?: string): LogEntry[] {
  const [remote, setRemote] = useState<{ id?: string; log: LogEntry[] }>({
    log: [],
  });
  useEffect(() => {
    if (!piezaId) return;
    return inventarioStore.watchLog(piezaId, (log) =>
      setRemote({ id: piezaId, log }),
    );
  }, [piezaId]);
  const pending = useInventarioRead(() =>
    piezaId ? inventarioStore.pendingLog(piezaId) : EMPTY_LOG,
  );
  // Lo de otra pieza (la de antes) no vale.
  const fromRemote = remote.id === piezaId ? remote.log : EMPTY_LOG;
  return useMemo(() => {
    const seen = new Set(fromRemote.map((e) => e.id));
    return [...pending.filter((e) => !seen.has(e.id)), ...fromRemote].sort(
      (a, b) => b.at - a.at,
    );
  }, [fromRemote, pending]);
}

const EMPTY_LOG: LogEntry[] = [];
