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
  alta,
  borrarFicha,
  colorLibre,
  borrarPiezas,
  deshacerAlta,
  duplicar,
  editFicha,
  editPieza,
  inventarioStore,
  juntar,
  mover,
  newId,
  nextOrder,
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
  type Ficha,
  type Index,
  type LogEntry,
  type Lugar,
  type Pieza,
} from '@/services/inventario';
import { initials } from '@/services/montaje/model';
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
  const by = initials(settings.choirName);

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
