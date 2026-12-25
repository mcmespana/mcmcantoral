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
