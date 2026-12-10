/**
 * Apuntes en directo que llegan solos (`09-directo-sencillo.md` §6): uno por
 * id del apunte (editar sustituye, borrar es una baja), quien dirige publica
 * todo y luego solo lo que cambia, y quien sigue guarda lo que llega y borra
 * solo lo que llegó por ese directo.
 */
import { update } from 'firebase/database';
import {
  EMPTY_VIEW,
  MAX_APUNTES,
  MAX_APUNTE_BAJAS,
  liveReducer,
  upsertApunteEvento,
  type ApunteEvento,
  type LiveView,
} from '@/services/live/protocol';
import {
  apunteBaja,
  apunteEvento,
  apunteSignature,
  isDbKey,
  liveSongs,
  planApuntesPublish,
  planFollowerApuntes,
  publishedApunte,
  remoteApuntes,
} from '@/services/live/apuntesSync';
import { readCloudExtras, syncApuntesLive } from '@/services/live/cloud';
import { parseWire } from '@/services/live/local/framing';
import { MAX_SHARED_APUNTES } from '@/services/apuntes/share';
import {
  ApuntesStore,
  MAX_DELETED,
  capDeleted,
  fileFor,
  parseDeleted,
} from '@/services/apuntes/store';
import { parseApunte, type Apunte } from '@/services/apuntes/model';
import { memoryFiles } from '@/services/catalog/filesTypes';
import { liveHint } from '@/components/apuntes/ApunteSheet';
import { apuntesDeviceHelp } from '@/components/apuntes/ApuntesSheet';

const SONG = { category: 'navidad', filename: 'noche.cho' };

function apunte(id: string, extra: Partial<Apunte> = {}): Apunte {
  return {
    id,
    song: SONG,
    line: 1,
    lineHash: 'h',
    lineText: 'noche de paz',
    layer: 'todos',
    kind: 'texto',
    text: `apunte ${id}`,
    updatedAt: 10,
    ...extra,
  };
}

const ev = (a: Apunte, at = 100, from = 'maestro') => apunteEvento(a, from, at);
const apply = (view: LiveView, ...events: ApunteEvento[]) =>
  events.reduce(
    (v, event) => liveReducer(v, { type: 'event', event }, 0),
    view,
  );

describe('el reductor guarda un apunte por id', () => {
  it('editar sustituye; lo mismo dos veces (por los dos caminos) no cambia nada', () => {
    const v1 = apply(EMPTY_VIEW, ev(apunte('a'), 100));
    expect(v1.apuntes).toHaveLength(1);
    expect(apply(v1, ev(apunte('a'), 100))).toBe(v1);
    const v2 = apply(v1, ev(apunte('a', { text: 'cambiado' }), 200));
    expect(v2.apuntes).toHaveLength(1);
    expect(parseApunte(v2.apuntes[0].apunte)?.text).toBe('cambiado');
    // Una copia vieja que llega tarde por el otro camino no pisa la nueva.
    expect(apply(v2, ev(apunte('a', { text: 'viejo' }), 150))).toBe(v2);
  });

  it('una baja lo quita y una copia vieja no lo resucita', () => {
    const v1 = apply(EMPTY_VIEW, ev(apunte('a'), 100));
    const v2 = apply(v1, apunteBaja('a', 'maestro', 200));
    expect(v2.apuntes).toEqual([
      { t: 'apunte', id: 'a', deleted: true, from: 'maestro', at: 200 },
    ]);
    expect(apply(v2, ev(apunte('a'), 100))).toBe(v2);
    // Volver a escribirlo después sí entra.
    const v3 = apply(v2, ev(apunte('a', { text: 'otra vez' }), 300));
    expect(v3.apuntes[0].deleted).toBeUndefined();
  });

  it('tope: los vivos y las bajas por separado', () => {
    let list: ApunteEvento[] = [];
    for (let i = 0; i < MAX_APUNTES + 5; i++) {
      list = upsertApunteEvento(list, ev(apunte(`a${i}`), i));
    }
    expect(list).toHaveLength(MAX_APUNTES);
    expect(list[0].id).toBe('a5');
    for (let i = 0; i < MAX_APUNTE_BAJAS + 3; i++) {
      list = upsertApunteEvento(list, apunteBaja(`b${i}`, 'm', 1000 + i));
    }
    expect(list.filter((a) => a.deleted)).toHaveLength(MAX_APUNTE_BAJAS);
    expect(list.filter((a) => !a.deleted)).toHaveLength(MAX_APUNTES);
  });

  it('viajan tantos como con un repertorio compartido', () => {
    expect(MAX_APUNTES).toBe(MAX_SHARED_APUNTES);
  });

  it('los apuntes de versiones viejas (id de evento) siguen entrando', () => {
    const viejo: ApunteEvento = {
      t: 'apunte',
      id: 'a-lq2x',
      apunte: publishedApunte(apunte('a')),
      from: 'm',
      at: 5,
    };
    expect(apply(EMPTY_VIEW, viejo).apuntes).toHaveLength(1);
  });
});

describe('por los caminos', () => {
  it('la wifi acepta altas y bajas, y nada más', () => {
    const baja = { type: 'event', event: apunteBaja('a', 'm', 1) };
    expect(parseWire(baja)).not.toBeNull();
    expect(parseWire({ type: 'event', event: ev(apunte('a')) })).not.toBeNull();
    expect(
      parseWire({
        type: 'event',
        event: { t: 'apunte', id: 'a', deleted: 'sí', from: 'm', at: 1 },
      }),
    ).toBeNull();
  });

  it('la nube: `apuntes/<idDelApunte>` = el apunte y borrar escribe null, de una vez', async () => {
    (update as jest.Mock).mockClear();
    const up = ev(apunte('a'));
    await syncApuntesLive('1912', [up], ['b']);
    expect(update).toHaveBeenCalledTimes(1);
    const patch = (update as jest.Mock).mock.calls[0][1];
    expect(patch['apuntes/a']).toEqual(up);
    expect(patch['apuntes/b']).toBeNull();
    (update as jest.Mock).mockClear();
    await syncApuntesLive('1912', [], []);
    expect(update).not.toHaveBeenCalled();
  });

  it('la nube se lee tolerante (lo que no tiene forma, fuera)', () => {
    const x = readCloudExtras({
      apuntes: { a: ev(apunte('a')), raro: { t: 'otro' }, n: 3 },
    });
    expect(x.apuntes.map((a) => a.id)).toEqual(['a']);
  });
});

describe('quien dirige publica todo y luego solo lo que cambia', () => {
  it('al empezar, todos los compartibles (nunca «Solo yo»)', () => {
    const plan = planApuntesPublish({}, [
      apunte('a'),
      apunte('b', { layer: 'inst:bajo' }),
      apunte('c', { layer: 'yo' }),
    ]);
    expect(plan.upserts.map((a) => a.id)).toEqual(['a', 'b']);
    expect(plan.deletes).toEqual([]);
    expect(Object.keys(plan.next)).toEqual(['a', 'b']);
  });

  it('sin cambios no publica; editar publica ese; borrar publica la baja', () => {
    const first = planApuntesPublish({}, [apunte('a'), apunte('b')]);
    expect(planApuntesPublish(first.next, [apunte('a'), apunte('b')])).toEqual({
      upserts: [],
      deletes: [],
      next: first.next,
    });
    const edited = planApuntesPublish(first.next, [
      apunte('a', { text: 'nuevo', updatedAt: 20 }),
      apunte('b'),
    ]);
    expect(edited.upserts.map((a) => a.id)).toEqual(['a']);
    const removed = planApuntesPublish(edited.next, [apunte('b')]);
    expect(removed.upserts).toEqual([]);
    expect(removed.deletes).toEqual(['a']);
    // Pasarlo a «Solo yo» es, para el directo, una baja.
    const private_ = planApuntesPublish(removed.next, [
      apunte('b', { layer: 'yo' }),
    ]);
    expect(private_.deletes).toEqual(['b']);
  });

  it('no pisa lo que ya hay en el directo igual o más nuevo', () => {
    const remote = new Map([
      ['a', 10],
      ['b', 50],
    ]);
    const plan = planApuntesPublish(
      {},
      [apunte('a'), apunte('b'), apunte('c', { updatedAt: 5 })],
      remote,
    );
    expect(plan.upserts.map((a) => a.id)).toEqual(['c']);
    // Pero quedan como publicados: si luego se borran, se borran.
    expect(planApuntesPublish(plan.next, []).deletes.sort()).toEqual([
      'a',
      'b',
      'c',
    ]);
  });

  it('solo ids que valgan de clave en Firebase, y como mucho el tope', () => {
    expect(isDbKey('lq2x-abc')).toBe(true);
    expect(isDbKey('a/b')).toBe(false);
    expect(isDbKey('a.b')).toBe(false);
    expect(isDbKey('')).toBe(false);
    const many = Array.from({ length: MAX_APUNTES + 10 }, (_, i) =>
      apunte(`x${i}`),
    );
    expect(planApuntesPublish({}, many).upserts).toHaveLength(MAX_APUNTES);
    expect(planApuntesPublish({}, [apunte('a/b')]).upserts).toEqual([]);
  });

  it('lo que viaja no lleva lo de este aparato (huérfano)', () => {
    const a = apunte('a', { orphan: true });
    expect(publishedApunte(a)).not.toHaveProperty('orphan');
    expect(apunteSignature(a)).toBe(apunteSignature(apunte('a')));
  });

  it('las canciones del directo sin repetir', () => {
    expect(
      liveSongs([SONG, SONG, { category: '', filename: 'b.cho' }]),
    ).toEqual([SONG, { category: '', filename: 'b.cho' }]);
  });

  it('remoteApuntes ignora las bajas', () => {
    const r = remoteApuntes([
      ev(apunte('a', { updatedAt: 7 })),
      apunteBaja('b', 'm', 1),
    ]);
    expect([...r.entries()]).toEqual([['a', 7]]);
  });
});

describe('quien sigue guarda y borra solo lo de este directo', () => {
  it('guarda lo nuevo o más reciente, una vez', () => {
    const view = [ev(apunte('a'), 100), ev(apunte('b', { layer: 'yo' }), 100)];
    const p1 = planFollowerApuntes(view, {}, true);
    expect(p1.upserts.map((a) => a.id)).toEqual(['a']);
    expect(p1.next.a).toEqual({ song: SONG, at: 100 });
    const p2 = planFollowerApuntes(view, p1.next, true);
    expect(p2.upserts).toEqual([]);
    const p3 = planFollowerApuntes(
      [ev(apunte('a', { text: 'otro' }), 200)],
      p1.next,
      true,
    );
    expect(p3.upserts[0].text).toBe('otro');
  });

  it('una baja por la wifi o el nodo borrado en la nube lo quita', () => {
    const imported = planFollowerApuntes(
      [ev(apunte('a')), ev(apunte('b'))],
      {},
      true,
    ).next;
    const baja = planFollowerApuntes(
      [apunteBaja('a', 'm', 300), ev(apunte('b'))],
      imported,
      true,
    );
    expect(baja.removals).toEqual([{ song: SONG, id: 'a' }]);
    expect(baja.next).not.toHaveProperty('a');
    const nube = planFollowerApuntes([ev(apunte('b'))], imported, true);
    expect(nube.removals).toEqual([{ song: SONG, id: 'a' }]);
  });

  it('una vista vacía mientras se cierra (o aún no ha llegado) no borra nada', () => {
    const imported = planFollowerApuntes([ev(apunte('a'))], {}, true).next;
    expect(planFollowerApuntes([], imported, false).removals).toEqual([]);
    // Las bajas explícitas sí valen siempre.
    expect(
      planFollowerApuntes([apunteBaja('a', 'm', 1)], imported, false).removals,
    ).toHaveLength(1);
  });

  it('con la vista llena, que falte uno no es una baja (puede no haber cabido)', () => {
    const imported = planFollowerApuntes([ev(apunte('a'))], {}, true).next;
    const full = Array.from({ length: MAX_APUNTES }, (_, i) =>
      ev(apunte(`n${i}`)),
    );
    expect(planFollowerApuntes(full, imported, true).removals).toEqual([]);
    // Una baja explícita sí vale.
    expect(
      planFollowerApuntes([...full, apunteBaja('a', 'm', 300)], imported, true)
        .removals,
    ).toEqual([{ song: SONG, id: 'a' }]);
    // Y en cuanto vuelve a caber todo, la ausencia vuelve a contar.
    expect(planFollowerApuntes(full.slice(1), imported, true).removals).toEqual(
      [{ song: SONG, id: 'a' }],
    );
  });

  it('con la vista llena y la nube llegando, es baja lo que tampoco está en el nodo', () => {
    const imported = planFollowerApuntes([ev(apunte('a'))], {}, true).next;
    const full = Array.from({ length: MAX_APUNTES }, (_, i) =>
      ev(apunte(`n${i}`)),
    );
    // En el nodo: no ha cabido en la vista, se queda.
    expect(
      planFollowerApuntes(full, imported, true, new Set(['a'])).removals,
    ).toEqual([]);
    // Borrado del nodo (la nube no deja baja): fuera, aunque la vista esté llena.
    expect(
      planFollowerApuntes(full, imported, true, new Set(['n0'])).removals,
    ).toEqual([{ song: SONG, id: 'a' }]);
    // Mientras se cierra (o aún no ha llegado), nada.
    expect(
      planFollowerApuntes(full, imported, false, new Set()).removals,
    ).toEqual([]);
  });

  it('lo que no llegó por el directo no se toca', () => {
    expect(planFollowerApuntes([], {}, true).removals).toEqual([]);
    expect(
      planFollowerApuntes([apunteBaja('mio', 'm', 1)], {}, true).removals,
    ).toEqual([]);
  });
});

describe('el almacén borra varios sin vaciar lo no cargado', () => {
  it('carga la canción antes de borrar', async () => {
    const files = memoryFiles();
    const first = new ApuntesStore(files);
    await first.load(SONG);
    first.upsert(apunte('a'));
    first.upsert(apunte('b'));
    await Promise.resolve();
    // Otro arranque: nada cargado todavía.
    const store = new ApuntesStore(files);
    const n = await store.removeMany([
      { song: SONG, id: 'a' },
      { song: SONG, id: 'zz' },
    ]);
    expect(n).toBe(1);
    expect(store.get(SONG).map((a) => a.id)).toEqual(['b']);
    await Promise.resolve();
    expect(files.files.has(fileFor(SONG))).toBe(true);
  });
});

describe('lo de quien dirige se queda para siempre, y lo borrado no vuelve', () => {
  it('quien dirige quita del nodo lo que borró entre un directo y otro', () => {
    const remote = new Map([
      ['viejo', 10],
      ['editado-luego', 30],
      ['ya-de-yo', 10],
    ]);
    const plan = planApuntesPublish(
      {},
      [apunte('ya-de-yo', { layer: 'yo', updatedAt: 20 })],
      remote,
      { viejo: 10, 'editado-luego': 20 },
    );
    // Lo borrado (esa versión) y lo que pasó a «Solo yo» después, fuera;
    // lo que alguien editó después de borrarlo aquí, se queda.
    expect(plan.deletes.sort()).toEqual(['viejo', 'ya-de-yo']);
    expect(plan.upserts).toEqual([]);
  });

  it('no repite la baja de lo que ya iba a quitar', () => {
    const plan = planApuntesPublish({ a: 'x' }, [], new Map([['a', 10]]), {
      a: 10,
    });
    expect(plan.deletes).toEqual(['a']);
  });

  it('importar lo que ya está igual no toca nada (no repinta la hoja)', async () => {
    const s = new ApuntesStore(memoryFiles());
    await s.load(SONG);
    s.upsert(apunte('a', { updatedAt: 5, orphan: true }));
    const v = s.getState().version;
    // El mismo apunte, sin lo de este aparato: gana el que ya estaba.
    expect(await s.importMany([apunte('a', { updatedAt: 5 })])).toBe(0);
    expect(s.getState().version).toBe(v);
    expect(s.get(SONG)[0].orphan).toBe(true);
  });

  it('lo borrado aquí no vuelve con un directo o un repertorio; lo editado después, sí', async () => {
    const files = memoryFiles();
    const s = new ApuntesStore(files);
    await s.load(SONG);
    s.upsert(apunte('a', { updatedAt: 5 }));
    s.upsert(apunte('mio', { layer: 'yo', updatedAt: 5 }));
    s.remove(SONG, 'a');
    s.remove(SONG, 'mio');
    expect(await s.loadDeleted()).toEqual({ a: 5 });
    expect(await s.importMany([apunte('a', { updatedAt: 5 })])).toBe(0);
    expect(s.get(SONG)).toEqual([]);
    // En otro arranque, también (se guarda en el aparato).
    await new Promise((r) => setTimeout(r, 0));
    const again = new ApuntesStore(files);
    expect(await again.importMany([apunte('a', { updatedAt: 4 })])).toBe(0);
    expect(await again.importMany([apunte('a', { updatedAt: 6 })])).toBe(1);
  });

  it('una baja del directo no borra un apunte pasado a «Solo yo»', async () => {
    // Quien dirige lo pasa a «Solo yo»: sale del directo con una baja, que
    // le vuelve como a todos; en su aparato se tiene que quedar.
    const s = new ApuntesStore(memoryFiles());
    await s.load(SONG);
    s.upsert(apunte('a', { layer: 'yo' }));
    s.upsert(apunte('b'));
    const n = await s.removeMany([
      { song: SONG, id: 'a' },
      { song: SONG, id: 'b' },
    ]);
    expect(n).toBe(1);
    expect(s.get(SONG).map((a) => a.id)).toEqual(['a']);
  });

  it('lo que quien dirige borra en el directo tampoco vuelve', async () => {
    const s = new ApuntesStore(memoryFiles());
    await s.load(SONG);
    s.upsert(apunte('a', { updatedAt: 7 }));
    await s.removeMany([{ song: SONG, id: 'a' }]);
    expect((await s.loadDeleted()).a).toBe(7);
  });

  it('los borrados se leen tolerantes y se recuerdan los más recientes', () => {
    expect(parseDeleted('{"a":3,"b":"x"}')).toEqual({ a: 3 });
    expect(parseDeleted('[1]')).toEqual({});
    expect(parseDeleted('no')).toEqual({});
    const map: Record<string, number> = {};
    for (let i = 0; i < MAX_DELETED + 2; i++) map[`id${i}`] = i;
    capDeleted(map);
    expect(Object.keys(map)).toHaveLength(MAX_DELETED);
    expect(map.id0).toBeUndefined();
    expect(map[`id${MAX_DELETED + 1}`]).toBe(MAX_DELETED + 1);
  });
});

describe('las ayudas de la hoja de apuntes (`09` §6-§7)', () => {
  it('quien sigue sabe que lo suyo de «Todos» se queda en su aparato', () => {
    expect(liveHint('follower', true, 'este repertorio')).toContain(
      'Lo verán todos cuando dirijas o compartas este repertorio',
    );
    expect(liveHint('master', true, 'esta playlist')).toMatch(/llega solo/);
    expect(liveHint('master', true, 'x')).toMatch(/se queda en el coro/);
    expect(liveHint('follower', false, 'x')).toBeNull();
    expect(liveHint('off', true, 'x')).toBeNull();
  });

  it('los apuntes viven en cada aparato', () => {
    expect(apuntesDeviceHelp('la playlist')).toMatch(
      /comparte la playlist o abre un directo/,
    );
  });
});
