/**
 * Las listas del aparato, contra el disco de verdad: cortes a media
 * escritura, archivos que llegan con la app aún arrancando y dos pestañas a
 * la vez. Pase lo que pase, ninguna lista se pierde.
 */
import {
  cloudState,
  RepertoriosStore,
  shareRev,
  type Repertorio,
} from '@/services/repertorios';
import { memoryFiles } from '@/services/catalog/filesTypes';

const list = (id: string): Repertorio => ({
  id,
  name: `Lista ${id}`,
  updatedAt: 1,
  items: [{ category: 'n', filename: `${id}.cho` }],
});
const make = (files: ReturnType<typeof memoryFiles>) =>
  new RepertoriosStore({ files, now: () => 100 });
const ids = (s: RepertoriosStore) => s.getState().list.map((r) => r.id);

/** Un disco con esas listas ya guardadas. */
async function saved(...names: string[]) {
  const files = memoryFiles({
    'indice.json': JSON.stringify({
      v: 1,
      ids: names,
      activeId: names[0],
      playlistId: names[0],
    }),
  });
  names.forEach((n) => files.files.set(`${n}.json`, JSON.stringify(list(n))));
  return files;
}
const reopened = async (files: ReturnType<typeof memoryFiles>) => {
  const s = make(files);
  await s.init();
  return s;
};

describe('una lista que entra antes de haber leído las de aquí', () => {
  it('abrir la app con un archivo .mcm no borra las que había', async () => {
    const files = await saved('a', 'b');
    const store = make(files);
    const loading = store.init();
    store.create(list('nueva'));
    await loading;
    await store.flush();
    expect(ids(store)).toEqual(['nueva', 'a', 'b']);
    expect(store.getState().activeId).toBe('nueva');
    expect(ids(await reopened(files))).toEqual(['nueva', 'a', 'b']);
  });
});

describe('la app se cierra a media escritura', () => {
  it('el índice a medias: las listas siguen todas', async () => {
    const files = await saved('a', 'b');
    files.files.set('indice.json', '{"v":1,"ids":["a"');
    const store = await reopened(files);
    expect(ids(store).sort()).toEqual(['a', 'b']);
    await store.flush();
    expect(ids(await reopened(files)).sort()).toEqual(['a', 'b']);
  });

  it('sin índice, tampoco se pierden (ni se crea una vacía)', async () => {
    const files = await saved('a', 'b');
    files.files.delete('indice.json');
    expect(ids(await reopened(files)).sort()).toEqual(['a', 'b']);
  });

  it('entre quitar la lista vieja y poner la nueva: está en el temporal', async () => {
    const files = await saved('a', 'b');
    files.files.set('b.json.tmp', files.files.get('b.json')!);
    files.files.delete('b.json');
    const store = await reopened(files);
    expect(ids(store)).toEqual(['a', 'b']);
    // Y al guardar otra cosa, sigue en el índice.
    store.create(list('c'));
    await store.flush();
    expect(ids(await reopened(files))).toEqual(['c', 'a', 'b']);
  });
});

describe('dos pestañas de la web a la vez', () => {
  /** Dos almacenes sobre el mismo disco; cada uno se entera de lo del otro. */
  async function twoTabs(...names: string[]) {
    const disk = await saved(...names);
    const watchers: (() => void)[] = [];
    const tab = (me: number) => {
      const warn = () => watchers.forEach((w, i) => i !== me && w());
      return new RepertoriosStore({
        now: () => 100,
        files: {
          ...disk,
          write: (n, t) => disk.write(n, t).then(warn),
          move: (a, b) => disk.move(a, b).then(warn),
          remove: (n) => disk.remove(n).then(warn),
          watch: (cb) => (watchers[me] = cb),
        },
      });
    };
    const [one, two] = [tab(0), tab(1)];
    await one.init();
    await two.init();
    const settle = async () => {
      for (let i = 0; i < 5; i++) {
        await one.flush();
        await two.flush();
        await new Promise((r) => setTimeout(r, 0));
      }
    };
    return { disk, one, two, settle };
  }

  it('la lista creada en una no la borra lo que se haga en la otra', async () => {
    const { disk, one, two, settle } = await twoTabs('a');
    two.create(list('b'));
    await settle();
    expect(ids(one).sort()).toEqual(['a', 'b']);
    expect(one.getState().activeId).toBe('a');
    one.create(list('c'));
    await settle();
    expect(ids(await reopened(disk)).sort()).toEqual(['a', 'b', 'c']);
  });

  it('lo cambiado en una no lo pisa una edición en la otra', async () => {
    const { disk, one, two, settle } = await twoTabs('a');
    two.rename('a', 'Misa del domingo');
    await settle();
    one.update('a', (r) => ({ ...r, date: '2026-12-27' }));
    await settle();
    const [a] = (await reopened(disk)).getState().list;
    expect(a).toMatchObject({ name: 'Misa del domingo', date: '2026-12-27' });
  });

  it('la que se quita en una, se quita en la otra', async () => {
    const { one, two, settle } = await twoTabs('a', 'b');
    two.remove('a');
    await settle();
    expect(ids(one)).toEqual(['b']);
    expect(one.getState()).toMatchObject({ activeId: 'b', playlistId: 'b' });
  });

  it('si no se ha podido guardar, no se pierde lo que se tiene delante', async () => {
    const { disk, one, two, settle } = await twoTabs('a');
    const write = disk.write;
    jest.spyOn(disk, 'write').mockRejectedValue(new Error('lleno'));
    one.rename('a', 'Sin guardar');
    await settle();
    jest.spyOn(disk, 'write').mockImplementation(write);
    two.create(list('b'));
    await settle();
    expect(one.get('a')?.name).toBe('Sin guardar');
  });
});

describe('una canción cambia de número en el cantoral', () => {
  it('la lista la sigue, con su tono, y no cuenta como editada', async () => {
    const files = await saved('a', 'b');
    let renamed = false;
    const store = new RepertoriosStore({
      files,
      now: () => 100,
      current: (ref) =>
        renamed && ref.filename === 'a.cho'
          ? { ...ref, filename: '07. a.cho' }
          : ref,
    });
    await store.init();
    store.update('a', (r) => ({
      ...r,
      items: [{ category: 'n', filename: 'a.cho', transpose: 2 }],
    }));
    // Estaba al día con el coro: lo sigue estando, no hay nada que subir.
    store.update('a', (r) => ({
      ...r,
      link: {
        code: '1234',
        signature: 's',
        rev: shareRev(r),
        syncedAt: 1,
        owned: true,
      },
    }));
    const [, b] = store.getState().list;
    const { version } = store.getState();
    await store.relocate();
    expect(store.getState().version).toBe(version);

    renamed = true;
    await store.relocate();
    expect(store.get('a')).toMatchObject({
      updatedAt: 100,
      items: [{ category: 'n', filename: '07. a.cho', transpose: 2 }],
    });
    expect(cloudState(store.get('a')!)).toBe('synced');
    expect(store.getState().list[1]).toBe(b);
    expect((await reopened(files)).get('a')?.items[0]).toMatchObject({
      filename: '07. a.cho',
    });
  });
});
