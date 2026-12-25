/**
 * La semilla de Villancicos (`services/mapeo/semilla.ts`) y el almacén de
 * los mapeos (`services/mapeo/store.ts`) con un Firebase de mentira.
 */
import { memoryFiles } from '@/services/catalog/filesTypes';
import { MapeoStore, type MapeoRemote } from '@/services/mapeo/store';
import {
  iaEstado,
  marcar,
  parseMapeo,
  pedirIa,
  setIn,
  IA_CADUCA_MS,
} from '@/services/mapeo/model';
import {
  montajeVillancicos,
  planSemilla,
  SEMILLA_ID,
} from '@/services/mapeo/semilla';
import type { MontajeMeta } from '@/services/montaje/model';

const now = Date.UTC(2026, 11, 15);
const mont = (p: Partial<MontajeMeta>): MontajeMeta => ({
  id: 'x',
  title: 'x',
  archived: false,
  createdAt: 0,
  updatedAt: 0,
  ...p,
});
const vill = mont({
  id: 'vill',
  title: 'Villancicos Solidarios 2026',
  date: '2026-12-19',
});

describe('semilla', () => {
  it('busca el montaje de Villancicos 2026', () => {
    expect(
      montajeVillancicos([
        mont({ id: 'a', title: 'Villancicos 2025', date: '2025-12-20' }),
        vill,
        mont({ id: 'c', title: 'Coro montado', kind: 'fija' }),
      ])?.id,
    ).toBe('vill');
  });

  it('espera a los dos índices y no repite', () => {
    const base = {
      mapeosSynced: true,
      mapeoIds: new Set<string>(),
      montajesSynced: true,
      montajes: [vill],
      now,
    };
    expect(planSemilla({ ...base, mapeosSynced: false })).toBeNull();
    expect(planSemilla({ ...base, montajesSynced: false })).toBeNull();
    expect(
      planSemilla({ ...base, mapeoIds: new Set([SEMILLA_ID]) }),
    ).toBeNull();
    const plan = planSemilla(base)!;
    const lista = plan.find((c) => c.scope === 'lista')!;
    expect(lista.id).toBe(SEMILLA_ID);
    expect(lista.value).toMatchObject({ montaje: 'vill', date: '2026-12-19' });
    // No toca los estados: crearla dos veces no borra lo marcado.
    expect(plan.some((c) => c.path[0] === 'est')).toBe(false);
  });
});

function fakeRemote() {
  let data: unknown = {};
  let connected = false;
  const docCbs = new Map<string, (raw: unknown) => void>();
  let indexCb: ((raw: unknown) => void) | null = null;
  let connCb: ((c: boolean) => void) | null = null;
  const at = (p: string[]) =>
    p.reduce<unknown>(
      (acc, k) =>
        acc && typeof acc === 'object'
          ? (acc as Record<string, unknown>)[k]
          : undefined,
      data,
    );
  const emit = () => {
    indexCb?.(at(['lista']) ?? null);
    for (const [id, cb] of docCbs) cb(at(['datos', id]) ?? null);
  };
  const remote: MapeoRemote = {
    watchIndex(cb) {
      indexCb = cb;
      cb(at(['lista']) ?? null);
      return () => (indexCb = null);
    },
    watchDoc(id, cb) {
      docCbs.set(id, cb);
      cb(at(['datos', id]) ?? null);
      return () => docCbs.delete(id);
    },
    watchConnected(cb) {
      connCb = cb;
      cb(connected);
      return () => (connCb = null);
    },
    async write(updates) {
      for (const [k, v] of Object.entries(updates))
        data = setIn(data, k.split('/'), v);
      emit();
    },
  };
  return {
    remote,
    get data() {
      return data;
    },
    connect(v: boolean) {
      connected = v;
      connCb?.(v);
    },
  };
}

describe('almacén', () => {
  it('sin red se ve al momento; al volver se manda con el progreso en el índice', async () => {
    const fb = fakeRemote();
    let t = now;
    const store = new MapeoStore({
      files: memoryFiles(),
      remote: fb.remote,
      now: () => t,
    });
    await store.init();
    expect(store.getState().synced).toBe(true);
    store.apply(
      planSemilla({
        mapeosSynced: true,
        mapeoIds: new Set(),
        montajesSynced: true,
        montajes: [vill],
        now,
      })!,
    );
    store.open(SEMILLA_ID);
    t += 1;
    store.apply([marcar(SEMILLA_ID, 's1c2', 'con', t, 'DP')]);
    expect(store.mapeo(SEMILLA_ID)?.estado.s1c2?.s).toBe('con');
    expect(store.getState().pending).toBeGreaterThan(0);
    fb.connect(true);
    await new Promise((r) => setTimeout(r, 0));
    expect(store.getState().pending).toBe(0);
    expect(store.index().active[0]).toMatchObject({
      id: SEMILLA_ID,
      montaje: 'vill',
      pct: { n: 42, con: 1, ok: 0, falla: 0 },
    });
    expect(store.deMontaje('vill').map((m) => m.id)).toEqual([SEMILLA_ID]);
  });

  it('una marca vieja de la cola no pisa una más nueva de Firebase', async () => {
    const fb = fakeRemote();
    const store = new MapeoStore({
      files: memoryFiles(),
      remote: fb.remote,
      now: () => 100,
    });
    await store.init();
    fb.connect(true);
    await fb.remote.write({ 'datos/m/est/c1': { s: 'ok', at: 500, by: 'AN' } });
    store.open('m');
    fb.connect(false);
    store.apply([marcar('m', 'c1', 'con', 200, 'DP')]);
    fb.connect(true);
    await new Promise((r) => setTimeout(r, 0));
    expect(
      parseMapeo('m', (fb.data as { datos: Record<string, unknown> }).datos.m)
        .estado.c1,
    ).toEqual({
      s: 'ok',
      at: 500,
      by: 'AN',
    });
  });
});

describe('almacén, tras un corte de red', () => {
  /** Como Firebase: primero avisa de la conexión y los datos llegan luego. */
  function conCorte(cerrar: boolean) {
    let datos: unknown = {
      sec: { s1: { t: 'Banco F', k: 'entradas', o: 1 } },
      can: { c1: { s: 's1', o: 1, origen: 'Voz', mesa: 'IP1' } },
    };
    let connCb: ((c: boolean) => void) | null = null;
    let online = false;
    const docs = new Set<(raw: unknown) => void>();
    const store = new MapeoStore({
      files: memoryFiles(),
      now: () => 900,
      remote: {
        watchIndex: () => () => {},
        watchDoc(_id, cb) {
          docs.add(cb);
          setTimeout(() => online && docs.has(cb) && cb(datos), 0);
          return () => docs.delete(cb);
        },
        watchConnected(cb) {
          connCb = cb;
          cb(false);
          return () => {};
        },
        async write(updates) {
          for (const [k, v] of Object.entries(updates)) {
            const [scope, , ...path] = k.split('/');
            if (scope === 'datos') datos = setIn(datos, path, v);
          }
          docs.forEach((cb) => cb(datos));
        },
      },
    });
    const conectar = (c: boolean) => {
      online = c;
      connCb?.(c);
    };
    const espera = () => new Promise((r) => setTimeout(r, 15));
    return {
      store,
      conectar,
      espera,
      async correr() {
        await store.init();
        conectar(true);
        const off = store.open('m');
        await espera();
        conectar(false);
        store.apply([marcar('m', 'c1', 'con', 200, 'DP')]);
        if (cerrar) off();
      },
      otro: (v: unknown) => (datos = setIn(datos, ['est', 'c1'], v)),
      estado: () => parseMapeo('m', datos).estado.c1?.s,
    };
  }

  it.each([false, true])(
    'no pisa lo que otro marcó después (cerrado: %s)',
    async (cerrar) => {
      const x = conCorte(cerrar);
      await x.correr();
      x.otro({ s: 'falla', at: 500 });
      x.conectar(true);
      await x.espera();
      expect(x.estado()).toBe('falla');
      expect(x.store.getState().pending).toBe(0);
    },
  );

  it('lo mandado con el mapeo cerrado sigue marcado al abrirlo sin red', async () => {
    const x = conCorte(true);
    await x.correr();
    x.conectar(true);
    await x.espera();
    expect(x.estado()).toBe('con');
    x.conectar(false);
    x.store.open('m');
    expect(x.store.mapeo('m')?.estado.c1?.s).toBe('con');
  });
});

describe('la IA, compartida', () => {
  it('pedida: «pidiendo» para todos; colgada demasiado, cuenta como error', () => {
    let raw: unknown = {};
    for (const c of pedirIa('m', now, 'DP')) raw = setIn(raw, c.path, c.value);
    const m = parseMapeo('m', raw);
    expect(m.ia).toMatchObject({
      estado: 'pidiendo',
      pedido: now,
      by: 'DP',
      items: [],
    });
    expect(iaEstado(m.ia, now + 1000)).toBe('pidiendo');
    expect(iaEstado(m.ia, now + IA_CADUCA_MS + 1)).toBe('error');
  });
});
