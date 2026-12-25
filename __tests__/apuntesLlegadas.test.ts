/**
 * Lo que LLEGA al almacén de apuntes (`services/apuntes/store.ts`) mientras
 * pasan otras cosas: un directo o un repertorio que trae apuntes de una
 * canción sin abrir, otra pestaña que borra, un disco lento o lleno. Que nada
 * de eso pise lo que la persona tenía ni devuelva lo que borró.
 * (Cerrar a media escritura y dos pestañas escribiendo: `apuntesDisco.test.ts`.)
 */
import type { Apunte } from '@/services/apuntes/model';
import { ApuntesStore, fileFor } from '@/services/apuntes/store';
import { memoryFiles, type CatalogFiles } from '@/services/catalog/filesTypes';

jest.mock('@/utils/logger', () => ({
  logger: {
    debug: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  },
}));

const song = { category: 'entrada', filename: 'alegre.cho' };
const apunte = (id: string, over: Partial<Apunte> = {}): Apunte => ({
  id,
  song,
  line: 1,
  lineHash: 'h',
  lineText: 'x',
  layer: 'todos',
  kind: 'texto',
  text: id,
  updatedAt: 1,
  ...over,
});
const ids = (list: Apunte[]) => list.map((a) => a.id).sort();
const disco = (...list: Apunte[]) =>
  memoryFiles({ [fileFor(song)]: JSON.stringify(list) });
const enDisco = async (disk: CatalogFiles) =>
  ids(await new ApuntesStore(disk).load(song));
const reposa = async (...stores: ApuntesStore[]) => {
  for (let i = 0; i < 5; i++) for (const s of stores) await s.flush();
};

/** Un almacén al que «otra pestaña» le puede avisar de que ha guardado. */
function conOtraPestana(files: CatalogFiles) {
  let avisa = () => {};
  const store = new ApuntesStore({ ...files, watch: (l) => (avisa = l) });
  return { store, avisa: () => avisa() };
}

describe('apuntes que llegan de un directo o de un repertorio', () => {
  it('en una canción sin abrir, se suman a los que ya tenía', async () => {
    const disk = disco(apunte('mio'), apunte('secreto', { layer: 'yo' }));
    const s = new ApuntesStore(disk);
    expect(await s.importMany([apunte('nuevo')])).toBe(1);
    await s.flush();
    expect(ids(s.get(song))).toEqual(['mio', 'nuevo', 'secreto']);
    expect(await enDisco(disk)).toEqual(['mio', 'nuevo', 'secreto']);
  });

  it('borrar justo al abrir la app también cuenta: no vuelve', async () => {
    const disk = disco(apunte('uno'), apunte('dos'));
    const s = new ApuntesStore(disk);
    await s.load(song);
    // La lista de borrados aún se está leyendo cuando borra…
    const leyendo = s.loadDeleted();
    s.remove(song, 'uno');
    await leyendo;
    // …y el directo se lo manda otra vez.
    await s.importMany([apunte('uno'), apunte('dos')]);
    await s.flush();
    expect(ids(s.get(song))).toEqual(['dos']);
  });

  it('lo borrado en otra pestaña no vuelve por esta', async () => {
    const disk = disco(apunte('uno'));
    const { store, avisa } = conOtraPestana(disk);
    await store.load(song);
    await store.loadDeleted();
    const otra = new ApuntesStore(disk);
    await otra.load(song);
    otra.remove(song, 'uno');
    await otra.loadDeleted();
    await reposa(otra);
    avisa();
    await reposa(store);
    await store.importMany([apunte('uno')]);
    await reposa(store);
    expect(store.get(song)).toEqual([]);
    expect(await enDisco(disk)).toEqual([]);
  });
});

describe('otra pestaña guarda mientras aquí pasa algo', () => {
  it('con el disco lleno, lo de aquí sigue en pantalla', async () => {
    const disk = disco(apunte('viejo'));
    const { store, avisa } = conOtraPestana({
      ...disk,
      write: async () => {
        throw new Error('lleno');
      },
    });
    await store.load(song);
    store.upsert(apunte('sin guardar'));
    await store.flush();
    avisa();
    await reposa(store);
    expect(ids(store.get(song))).toEqual(['sin guardar', 'viejo']);
  });

  it('lo que se apunta mientras se lee lo de la otra no desaparece', async () => {
    const disk = disco(apunte('viejo'));
    let suelta: (() => void) | null = null;
    let lento = false;
    const { store, avisa } = conOtraPestana({
      ...disk,
      read: async (name) => {
        const text = await disk.read(name);
        if (lento && name === fileFor(song)) {
          lento = false;
          await new Promise<void>((r) => (suelta = r));
        }
        return text;
      },
    });
    await store.load(song);
    await disk.write(
      fileFor(song),
      JSON.stringify([apunte('viejo'), apunte('de la otra')]),
    );
    lento = true;
    avisa();
    while (!suelta) await Promise.resolve();
    store.upsert(apunte('de aquí'));
    (suelta as () => void)();
    await reposa(store);
    expect(ids(store.get(song))).toContain('de aquí');
    expect(await enDisco(disk)).toContain('de aquí');
  });
});

describe('al abrir', () => {
  it('apuntar antes de que se lea la canción no esconde lo que ya había', async () => {
    const s = new ApuntesStore(disco(apunte('viejo')));
    const abriendo = s.load(song);
    s.upsert(apunte('nuevo'));
    await abriendo;
    expect(ids(s.get(song))).toEqual(['nuevo', 'viejo']);
  });

  it('las capas escondidas siguen escondidas al volver', async () => {
    const disk = memoryFiles();
    const s = new ApuntesStore(disk);
    s.setHidden(['inst:guitarra']);
    await s.flush();
    const luego = new ApuntesStore(disk);
    await luego.load(song);
    expect(luego.getState().hidden).toEqual(['inst:guitarra']);
  });
});
