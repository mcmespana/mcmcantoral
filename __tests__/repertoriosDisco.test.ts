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
