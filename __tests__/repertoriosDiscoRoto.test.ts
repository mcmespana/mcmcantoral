/**
 * Las playlists en el disco del móvil cuando algo va mal: un fichero
 * estropeado, la app que se cierra a medio guardar, el disco lleno.
 *
 * Si esto se rompe: al volver a abrir la app faltan playlists, reaparecen las
 * que se borraron o vuelve la versión de antes del último ensayo.
 */
import {
  isSong,
  RepertoriosStore,
  type Repertorio,
} from '@/services/repertorios';
import { memoryFiles, type CatalogFiles } from '@/services/catalog/filesTypes';

jest.mock('@/utils/logger', () => ({
  logger: {
    debug: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  },
}));

type Disco = CatalogFiles & { files: Map<string, string> };

const lista = (id: string, ...songs: string[]): Repertorio => ({
  id,
  name: `Lista ${id}`,
  updatedAt: 1,
  items: songs.map((filename) => ({ category: 'x', filename })),
});
const canciones = (s: RepertoriosStore, id: string) =>
  s
    .get(id)
    ?.items.filter(isSong)
    .map((i) => i.filename);
const ids = (s: RepertoriosStore) => s.getState().list.map((r) => r.id);

async function abre(files: Disco): Promise<RepertoriosStore> {
  const store = new RepertoriosStore({ files, now: () => 100 });
  await store.init();
  return store;
}

let disco: Disco;
let store: RepertoriosStore;
beforeEach(async () => {
  disco = memoryFiles();
  store = await abre(disco);
  const vacia = store.getState().activeId!;
  store.create(lista('uno', 'a.cho'));
  store.create(lista('dos', 'b.cho'));
  store.create(lista('tres', 'c.cho'));
  store.remove(vacia);
  await store.flush();
});

describe('al volver a abrir la app', () => {
  it('está todo: las listas, su orden, la activa y adónde va el «+»', async () => {
    store.create({
      ...lista('b1', 'z.cho'),
      source: { kind: 'pack', ref: 'm' },
    });
    store.setPlaylist('dos');
    await store.flush();
    const otra = await abre(disco);
    expect(ids(otra)).toEqual(['b1', 'tres', 'dos', 'uno']);
    expect(otra.getState()).toMatchObject({
      activeId: 'b1',
      playlistId: 'dos',
    });
  });

  it('muchos cambios seguidos: queda el último', async () => {
    for (let i = 0; i < 20; i++)
      store.update('uno', (r) => ({
        ...r,
        items: [...r.items, { category: 'x', filename: `${i}.cho` }],
      }));
    store.rename('uno', 'Con todo');
    await store.flush();
    const otra = await abre(disco);
    expect(canciones(otra, 'uno')).toHaveLength(21);
    expect(otra.get('uno')!.name).toBe('Con todo');
  });

  it('la borrada no vuelve, ni aunque se acabara de cambiar', async () => {
    store.rename('dos', 'Último cambio');
    store.remove('dos');
    // Un cambio que llega tarde (la nube, un «Deshacer») tampoco la revive.
    store.update('dos', (r) => ({ ...r, name: 'Tarde' }));
    await store.flush();
    const otra = await abre(disco);
    expect(ids(otra)).toEqual(['tres', 'uno']);
    expect([...disco.files.keys()].some((f) => f.startsWith('dos'))).toBe(
      false,
    );
  });

  it('borrar la que recibe el «+» pasa a otra playlist, no a un repertorio de evento', async () => {
    // Se está tocando un repertorio de evento: ese no recibe canciones sueltas.
    store.create({
      ...lista('b1', 'z.cho'),
      source: { kind: 'pack', ref: 'm' },
    });
    store.setPlaylist('tres');
    store.remove('tres');
    expect(store.getPlaylist()!.id).toBe('dos');
    await store.flush();
    expect((await abre(disco)).getPlaylist()!.id).toBe('dos');
  });
});

describe('un fichero estropeado', () => {
  it('no se lleva las demás: se abren y se siguen guardando', async () => {
    disco.files.set('dos.json', '{"id":"dos","items":[{"filena');
    const otra = await abre(disco);
    expect(canciones(otra, 'uno')).toEqual(['a.cho']);
    expect(canciones(otra, 'tres')).toEqual(['c.cho']);
    otra.rename('uno', 'Sigue viva');
    await otra.flush();
    expect((await abre(disco)).get('uno')!.name).toBe('Sigue viva');
  });

  it('si era la activa, queda activa otra (no la app sin lista)', async () => {
    disco.files.set('tres.json', 'basura');
    const otra = await abre(disco);
    expect(otra.getActive()?.id).toBe('dos');
    expect(otra.getPlaylist()?.id).toBe('dos');
  });
});

describe('se corta a medio guardar', () => {
  it('si se cierra escribiendo una lista, queda la versión de antes', async () => {
    // El móvil se queda a medias: escribe un trozo y ya no hace nada más.
    const { write } = disco;
    disco.write = async (name, text) => {
      await write(name, text.slice(0, 20));
      throw new Error('cortado');
    };
    store.update('uno', (r) => ({ ...r, items: [], name: 'A medias' }));
    await store.flush();
    const otra = await abre(memoryFiles(Object.fromEntries(disco.files)));
    expect(otra.get('uno')!.name).toBe('Lista uno');
    expect(canciones(otra, 'uno')).toEqual(['a.cho']);
  });

  it('un guardado que falla no impide los siguientes', async () => {
    const { write } = disco;
    disco.write = async () => {
      throw new Error('disco lleno');
    };
    store.rename('uno', 'No cabe');
    await store.flush();
    // En pantalla sigue lo que se ha escrito.
    expect(store.get('uno')!.name).toBe('No cabe');
    disco.write = write;
    store.rename('dos', 'Ya cabe');
    store.update('uno', (r) => ({ ...r, name: 'Ahora sí' }));
    await store.flush();
    const otra = await abre(disco);
    expect(otra.get('dos')!.name).toBe('Ya cabe');
    expect(otra.get('uno')!.name).toBe('Ahora sí');
  });
});

it('las canciones se guardan con su título, para verlas sin catálogo', async () => {
  const con = new RepertoriosStore({
    files: disco,
    now: () => 100,
    titleOf: (f) => (f === 'n.cho' ? 'Noche de paz' : undefined),
  });
  await con.init();
  con.update('uno', (r) => ({
    ...r,
    items: [...r.items, { category: 'x', filename: 'n.cho' }],
  }));
  await con.flush();
  expect((await abre(disco)).get('uno')!.items[1]).toMatchObject({
    title: 'Noche de paz',
  });
});
