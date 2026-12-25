/**
 * Las listas del aparato, contra el disco de verdad: cortes a media
 * escritura, archivos que llegan con la app aún arrancando y dos pestañas a
 * la vez. Pase lo que pase, ninguna lista se pierde.
 */
import { RepertoriosStore, type Repertorio } from '@/services/repertorios';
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
