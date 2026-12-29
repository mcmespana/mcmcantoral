/**
 * Los apuntes en el disco (`services/apuntes/store.ts`): que cerrar la app a
 * media escritura, otra pestaña o haber abierto la canción desde una lista no
 * se los lleve por delante.
 */
import { ApuntesStore, fileFor } from '@/services/apuntes/store';
import type { Apunte } from '@/services/apuntes/model';
import { memoryFiles, type CatalogFiles } from '@/services/catalog/filesTypes';

const song = { category: 'entrada', filename: 'alegre.cho' };
const apunte = (id: string, over: Partial<Apunte> = {}): Apunte => ({
  id,
  song,
  line: 1,
  lineHash: 'h',
  lineText: 'x',
  layer: 'yo',
  kind: 'texto',
  text: id,
  updatedAt: 1,
  ...over,
});
const ids = (list: Apunte[]) => list.map((a) => a.id).sort();

describe('cerrar la app mientras guarda', () => {
  it('los apuntes que ya estaban no se pierden', async () => {
    const disk = memoryFiles();
    const a = new ApuntesStore(disk);
    a.upsert(apunte('uno'));
    await a.flush();
    // La siguiente escritura se corta a la mitad.
    const cut: CatalogFiles = {
      ...disk,
      write: async (name, text) => {
        disk.files.set(name, text.slice(0, 20));
        throw new Error('cerrada');
      },
    };
    const b = new ApuntesStore(cut);
    await b.load(song);
    b.upsert(apunte('dos'));
    await b.flush();
    const c = new ApuntesStore(disk);
    expect(ids(await c.load(song))).toEqual(['uno']);
  });

  it('cortada entre quitar el viejo y poner el nuevo, vale el nuevo', async () => {
    const disk = memoryFiles({
      [`${fileFor(song)}.tmp`]: JSON.stringify([apunte('uno')]),
    });
    expect(ids(await new ApuntesStore(disk).load(song))).toEqual(['uno']);
  });

  it('borrar el último no deja uno viejo en el temporal', async () => {
    const disk = memoryFiles({
      [`${fileFor(song)}.tmp`]: JSON.stringify([apunte('uno')]),
    });
    const a = new ApuntesStore(disk);
    await a.load(song);
    a.remove(song, 'uno');
    await a.flush();
    expect(ids(await new ApuntesStore(disk).load(song))).toEqual([]);
  });
});

/** Dos pestañas sobre el mismo disco: cada una oye lo que escribe la otra. */
function tabs() {
  const disk = memoryFiles();
  const heard: ((() => void) | undefined)[] = [];
  const tab = (me: number): CatalogFiles => {
    const tell = () => heard.forEach((l, i) => i !== me && l?.());
    return {
      ...disk,
      write: async (n, t) => {
        await disk.write(n, t);
        tell();
      },
      move: async (a, b) => {
        await disk.move(a, b);
        tell();
      },
      remove: async (n) => {
        await disk.remove(n);
        tell();
      },
      watch: (l) => {
        heard[me] = l;
      },
    };
  };
  return { disk, a: new ApuntesStore(tab(0)), b: new ApuntesStore(tab(1)) };
}
const settle = async (...stores: ApuntesStore[]) => {
  for (let i = 0; i < 5; i++) for (const s of stores) await s.flush();
};

describe('dos pestañas (web)', () => {
  it('lo que se apunta en una no se pierde al apuntar en la otra', async () => {
    const { disk, a, b } = tabs();
    await a.load(song);
    await b.load(song);
    b.upsert(apunte('de-b'));
    await settle(a, b);
    a.upsert(apunte('de-a'));
    await settle(a, b);
    expect(ids(await new ApuntesStore(disk).load(song))).toEqual([
      'de-a',
      'de-b',
    ]);
    expect(ids(b.get(song))).toEqual(['de-a', 'de-b']);
  });

  it('lo borrado en una no vuelve con la otra', async () => {
    const { disk, a, b } = tabs();
    a.upsert(apunte('uno', { layer: 'todos' }));
    await settle(a, b);
    await b.load(song);
    a.remove(song, 'uno');
    await settle(a, b);
    b.upsert(apunte('dos', { layer: 'todos' }));
    await settle(a, b);
    expect(ids(await new ApuntesStore(disk).load(song))).toEqual(['dos']);
  });
});

describe('apuntar antes de tener lo del disco', () => {
  const conUno = () =>
    memoryFiles({ [fileFor(song)]: JSON.stringify([apunte('uno')]) });
  /** Un disco cuya primera lectura de `name` falla. */
  const falla = (disk: CatalogFiles, name: string): CatalogFiles => {
    let left = 1;
    return {
      ...disk,
      read: async (n) => {
        if (n === name && left-- > 0) throw new Error('ocupado');
        return disk.read(n);
      },
    };
  };

  it('mientras se lee la canción, los de antes no se pierden', async () => {
    const disk = conUno();
    const a = new ApuntesStore(disk);
    const loading = a.load(song);
    a.upsert(apunte('dos'));
    await loading;
    await a.flush();
    expect(ids(a.get(song))).toEqual(['dos', 'uno']);
    expect(ids(await new ApuntesStore(disk).load(song))).toEqual([
      'dos',
      'uno',
    ]);
  });

  it('si la lectura falla una vez, lo siguiente no borra los de antes', async () => {
    const disk = conUno();
    const a = new ApuntesStore(falla(disk, fileFor(song)));
    await a.load(song);
    a.upsert(apunte('dos'));
    await a.flush();
    expect(ids(a.get(song))).toEqual(['dos', 'uno']);
    expect(ids(await new ApuntesStore(disk).load(song))).toEqual([
      'dos',
      'uno',
    ]);
  });

  it('si no hay manera de leer, no se escribe encima', async () => {
    const disk = conUno();
    const a = new ApuntesStore({
      ...disk,
      read: async () => {
        throw new Error('ocupado');
      },
    });
    await a.load(song);
    a.upsert(apunte('dos'));
    await a.flush();
    expect(ids(a.get(song))).toEqual(['dos']);
    expect(ids(await new ApuntesStore(disk).load(song))).toEqual(['uno']);
  });

  it('lo borrado mientras se lee no vuelve', async () => {
    const disk = conUno();
    const a = new ApuntesStore(disk);
    const loading = a.load(song);
    a.remove(song, 'uno');
    await loading;
    await a.flush();
    expect(a.get(song)).toEqual([]);
    expect(await new ApuntesStore(disk).load(song)).toEqual([]);
  });

  it('si falla la lectura de los borrados, los de antes se siguen recordando', async () => {
    const disk = memoryFiles({ 'borrados.json': JSON.stringify({ viejo: 5 }) });
    const a = new ApuntesStore(falla(disk, 'borrados.json'));
    await a.loadDeleted();
    a.upsert(apunte('uno', { layer: 'todos' }));
    a.remove(song, 'uno');
    await new Promise((r) => setTimeout(r, 0));
    await a.flush();
    expect(await new ApuntesStore(disk).loadDeleted()).toEqual({
      viejo: 5,
      uno: 1,
    });
  });
});

describe('la canción cambia de número en el cantoral', () => {
  const old = { category: 'entrada', filename: '03. Alegre.cho' };
  const now = { category: 'entrada', filename: '07. Alegre.cho' };
  const current = <T extends { category?: string; filename: string }>(s: T) =>
    s.filename === old.filename ? { ...s, ...now } : s;

  it('sus apuntes van con ella, y el fichero viejo se quita', async () => {
    const disk = memoryFiles({
      [fileFor(old)]: JSON.stringify([apunte('uno', { song: old })]),
    });
    const store = new ApuntesStore(disk, current);
    expect((await store.load(now))[0]).toMatchObject({ id: 'uno', song: now });
    await store.flush();
    expect([...disk.files.keys()]).toEqual([fileFor(now)]);
    expect(ids(await new ApuntesStore(disk).load(now))).toEqual(['uno']);
  });

  it('apuntar algo nada más abrirla no pierde los de antes', async () => {
    const disk = memoryFiles({
      [fileFor(old)]: JSON.stringify([apunte('uno', { song: old })]),
    });
    const store = new ApuntesStore(disk, current);
    store.upsert(apunte('dos', { song: now }));
    await store.flush();
    await store.flush();
    expect(ids(await new ApuntesStore(disk).load(now))).toEqual(['dos', 'uno']);
  });

  it('los que llegan de otro con el número viejo entran en la de ahora', async () => {
    const store = new ApuntesStore(memoryFiles(), current);
    await store.importMany([apunte('uno', { song: old, layer: 'todos' })]);
    expect(ids(store.get(now))).toEqual(['uno']);
  });
});
