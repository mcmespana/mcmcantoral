/**
 * Los montajes del equipo técnico para las pantallas
 * (`services/montaje`). Cada acción es un cambio pequeño que se ve al
 * momento y se manda cuando hay red; las marcas llevan las iniciales de tu
 * nombre del coro (Ajustes).
 */
import { useEffect, useMemo, useSyncExternalStore } from 'react';
import {
  createMontaje,
  deleteMontaje,
  duplicateDoc,
  importChanges,
  initials,
  techMeName,
  montajeStore,
  newId,
  nextOrder,
  patchMeta,
  putDoc,
  putItem,
  putNote,
  putTask,
  putTeam,
  removeDoc,
  removeItem,
  removeNote,
  removeTask,
  removeTeam,
  renameSite,
  moveItemsToSite,
  planDrop,
  type ReorderRow,
  nextMark,
  setMark,
  setPhase,
  setTaskDone,
  type Change,
  type CsvMaterialRow,
  type DocLink,
  type ItemMark,
  type ItemState,
  type MaterialItem,
  type MontajeMeta,
  type Task,
  type Team,
  type Trip,
  type WorkPhase,
} from '@/services/montaje';
import { planAnadir, type NuevaLinea } from '@/services/montaje/inventario';
import { useAppSettings } from '@/contexts/AppSettingsContext';

function useStoreState() {
  const state = useSyncExternalStore(
    montajeStore.subscribe,
    montajeStore.getState,
    montajeStore.getState,
  );
  useEffect(() => {
    void montajeStore.init();
  }, []);
  return state;
}

/**
 * Leer del almacén SIEMPRE por aquí: lo que devuelve `read` se vuelve a pedir
 * con cada cambio. Llamar a `montajeStore.montaje(id)` a pelo en el render
 * no vale: el React Compiler lo memoriza por `id` y no se entera de los
 * cambios (pasó: la pantalla se quedaba cargando). `read` tiene que devolver
 * lo mismo mientras no cambie el almacén (sus lecturas van memorizadas).
 */
export function useMontajeRead<T>(read: () => T): T {
  return useSyncExternalStore(montajeStore.subscribe, read, read);
}

const makeId = () => newId(Date.now());

export function useMontajes() {
  const state = useStoreState();
  const { active, archived } = useMontajeRead(() => montajeStore.index());

  return {
    ...state,
    active,
    archived,
    /** Un montaje nuevo, vacío o copiado de otro (`from`). Devuelve su id. */
    create(
      meta: Pick<
        MontajeMeta,
        'title' | 'date' | 'place' | 'kind' | 'lugar' | 'hasta'
      >,
      from?: string,
    ): string {
      const id = makeId();
      const now = Date.now();
      const source = from ? montajeStore.montaje(from) : null;
      montajeStore.apply(
        createMontaje(
          { id, ...meta, archived: false, createdAt: now, updatedAt: now },
          source ? duplicateDoc(source) : undefined,
        ),
      );
      return id;
    },
    setArchived(id: string, archived: boolean) {
      montajeStore.apply(patchMeta(id, { archived }));
    },
    remove(id: string) {
      montajeStore.apply(deleteMontaje(id));
    },
    /** Abrir uno para poder duplicarlo (sus datos tienen que estar cargados). */
    preload(id: string) {
      return montajeStore.open(id);
    },
  };
}

export function useMontaje(id: string) {
  const state = useStoreState();
  useEffect(() => montajeStore.open(id), [id]);
  const { settings } = useAppSettings();
  const by = initials(techMeName(settings.techMe, settings.choirName));
  const montaje = useMontajeRead(() => montajeStore.montaje(id));
  const meta = useMontajeRead(() => montajeStore.meta(id));

  const actions = useMemo(() => {
    const apply = (c: Change | Change[]) =>
      montajeStore.apply(Array.isArray(c) ? c : [c]);
    const current = () => montajeStore.montaje(id);
    const stamp = (extra: Partial<ItemMark> = {}) => ({
      ...(by ? { by } : {}),
      at: Date.now(),
      ...extra,
    });

    return {
      mark(
        trip: Trip,
        itemId: string,
        s: ItemState | null,
        extra: { n?: number; note?: string } = {},
      ) {
        const prev = current()?.marks[trip][itemId];
        apply(setMark(id, trip, itemId, nextMark(prev, s, extra, stamp())));
      },
      markMany(trip: Trip, itemIds: string[], s: ItemState | null) {
        const marks = current()?.marks[trip] ?? {};
        apply(
          itemIds.map((itemId) =>
            setMark(id, trip, itemId, nextMark(marks[itemId], s, {}, stamp())),
          ),
        );
      },
      /** Añadir material (con `markTrip`, ya marcado como cogido). */
      addItem(
        item: Omit<MaterialItem, 'id' | 'order'>,
        markTrip?: Trip,
      ): string {
        const m = current();
        const itemId = makeId();
        apply([
          putItem(id, {
            ...item,
            id: itemId,
            order: nextOrder(m?.items ?? []),
          }),
          ...(markTrip
            ? [setMark(id, markTrip, itemId, { s: 'ok', ...stamp() })]
            : []),
        ]);
        return itemId;
      },
      /**
       * Añadir del inventario (F4): lo que ya estaba en la lista suma
       * unidades; lo nuevo entra al final.
       */
      addFromInventario(lineas: NuevaLinea[]) {
        const m = current();
        if (!m || !lineas.length) return;
        const { suben, nuevas } = planAnadir(m, lineas);
        let order = nextOrder(m.items);
        apply([
          ...suben.map((it) => putItem(id, it)),
          ...nuevas.map((l) =>
            putItem(id, { ...l, id: makeId(), order: order++ }),
          ),
        ]);
      },
      updateItem(item: MaterialItem) {
        apply(putItem(id, item));
      },
      /** Cambiar el nombre de un sitio (en todas sus cosas). */
      renameSite(from: string, to: string) {
        const m = current();
        if (m) apply(renameSite(id, m, from, to));
      },
      deleteItem(itemId: string) {
        apply(removeItem(id, itemId));
      },
      /** Pasar varias cosas a otro sitio («Mover a…»). */
      moveToSite(itemIds: string[], site: string) {
        const m = current();
        if (m) apply(moveItemsToSite(id, m, itemIds, site));
      },
      /** Soltar una cosa arrastrada (`reorderRows`): de sitio y de orden. */
      drop(rows: ReorderRow[], from: number, to: number) {
        const m = current();
        if (m) apply(planDrop(id, m, rows, from, to));
      },
      importRows(rows: CsvMaterialRow[], mode: 'add' | 'replace') {
        const m = current();
        if (!m) return;
        apply(importChanges(id, m, rows, mode, makeId));
      },
      setPhase(phase: WorkPhase) {
        apply(setPhase(id, phase));
      },
      saveTeam(
        team: Omit<Team, 'id' | 'order'> & { id?: string; order?: number },
      ) {
        const m = current();
        apply(
          putTeam(id, {
            ...team,
            id: team.id ?? makeId(),
            order: team.order ?? nextOrder(m?.teams ?? []),
          }),
        );
      },
      deleteTeam(teamId: string) {
        const m = current();
        if (m) apply(removeTeam(id, m, teamId));
      },
      saveTask(
        task: Omit<Task, 'id' | 'order'> & { id?: string; order?: number },
      ) {
        const m = current();
        apply(
          putTask(id, {
            ...task,
            id: task.id ?? makeId(),
            order: task.order ?? nextOrder(m?.tasks ?? []),
          }),
        );
      },
      deleteTask(taskId: string) {
        apply(removeTask(id, taskId));
      },
      setTaskDone(taskId: string, done: boolean) {
        apply(
          setTaskDone(
            id,
            taskId,
            done ? { ...(by ? { by } : {}), at: Date.now() } : null,
          ),
        );
      },
      saveDoc(
        doc: Omit<DocLink, 'id' | 'order'> & { id?: string; order?: number },
      ) {
        const m = current();
        apply(
          putDoc(id, {
            ...doc,
            id: doc.id ?? makeId(),
            order: doc.order ?? nextOrder(m?.docs ?? []),
          }),
        );
      },
      deleteDoc(docId: string) {
        apply(removeDoc(id, docId));
      },
      addNote(text: string) {
        apply(
          putNote(id, {
            id: makeId(),
            text,
            ...(by ? { by } : {}),
            at: Date.now(),
          }),
        );
      },
      deleteNote(noteId: string) {
        apply(removeNote(id, noteId));
      },
      patchMeta(patch: Parameters<typeof patchMeta>[1]) {
        apply(patchMeta(id, patch));
      },
    };
  }, [id, by]);

  return { ...state, montaje, meta, by, actions };
}

/** Personas de otros montajes de este móvil, para autocompletar. */
export function usePeoplePool(): string[] {
  useStoreState();
  return useMontajeRead(() => montajeStore.people());
}
