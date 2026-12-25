/**
 * Lo que en un directo se llevaba por delante apuntes buenos: quitar una
 * canción de la lista, y publicar antes de saber qué había en el nodo del
 * coro. Con los proveedores de verdad, como `liveApuntesAparato.test.tsx`.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { apuntesStore, type Apunte } from '@/services/apuntes';
import { MAX_APUNTES } from '@/services/live/protocol';
import { planApuntesPublish } from '@/services/live/apuntesSync';
import {
  KEY,
  abre,
  aparato,
  apagaTodos,
  cancion,
  pasa,
  type Aparato,
} from './helpers/liveDevice';
import { FakeRtdb } from './helpers/rtdbFake';

jest.mock('@/services/catalog/files', () => {
  const { memoryFiles } = jest.requireActual('@/services/catalog/filesTypes');
  return { makeFiles: () => memoryFiles(), catalogFiles: memoryFiles() };
});

const NODO = `choirSessions/${KEY}`;
const AHORA = 1_000_000_000_000;
let db: FakeRtdb;
let n = 0;
const file = (x: string) => `${x}-${n}.cho`;

beforeEach(async () => {
  jest.useFakeTimers();
  jest.setSystemTime(AHORA);
  await AsyncStorage.clear();
  db = new FakeRtdb();
  db.install();
  n++;
});
afterEach(async () => {
  await apagaTodos();
  jest.useRealTimers();
});

const song = (x: string) => ({ category: 'navidad', filename: file(x) });
const apunte = (
  id: string,
  cancionDe: string,
  over: Partial<Apunte> = {},
): Apunte => ({
  id: `${id}-${n}`,
  song: song(cancionDe),
  line: 1,
  lineHash: 'h',
  lineText: 'x',
  layer: 'todos',
  kind: 'texto',
  text: id,
  updatedAt: 10,
  ...over,
});
const mios = (x: string) => apuntesStore.get(song(x)).map((a) => a.text);
const nodo = () =>
  Object.values(
    (db.value(`${NODO}/apuntes`) ?? {}) as Record<string, { apunte: Apunte }>,
  )
    .map((e) => e.apunte.text)
    .sort();
const lista = (yo: Aparato, ...cs: string[]) =>
  yo.haz(({ live }) =>
    live.setRepertorio({
      id: 'rep-1',
      name: 'Ensayo',
      items: cs.map((c) => cancion(file(c))),
    }),
  );
describe('quitar una canción de la lista en pleno directo', () => {
  async function dirige() {
    apuntesStore.upsert(apunte('respirad', 'b'));
    const yo = await aparato('m', { nombre: 'Quien dirige' });
    await abre(yo, [file('a'), file('b'), file('c')]);
    await pasa(1000);
    expect(nodo()).toEqual(['respirad']);
    return yo;
  }

  it('no borra sus apuntes, ni del aparato ni del coro', async () => {
    const yo = await dirige();
    await lista(yo, 'a');
    await pasa(1000);
    expect(nodo()).toEqual(['respirad']);
    expect(mios('b')).toEqual(['respirad']);
    expect(await apuntesStore.loadDeleted()).not.toHaveProperty([
      apunte('respirad', 'b').id,
    ]);
    // Se vuelve a poner, y se cierra: siguen.
    await lista(yo, 'a', 'b');
    await pasa(1000);
    await yo.haz(({ live }) => live.end());
    await pasa(1000);
    expect(nodo()).toEqual(['respirad']);
    expect(mios('b')).toEqual(['respirad']);
  });

  it('lo que borra o pasa a «Solo yo» sí sale del coro, aunque ya no esté en la lista', async () => {
    apuntesStore.upsert(apunte('mio', 'b'));
    const yo = await aparato('m', { nombre: 'Quien dirige' });
    apuntesStore.upsert(apunte('fuera', 'b'));
    await abre(yo, [file('a'), file('b')]);
    await pasa(1000);
    expect(nodo()).toEqual(['fuera', 'mio']);
    await lista(yo, 'a');
    await yo.haz(() => apuntesStore.remove(song('b'), apunte('fuera', 'b').id));
    await yo.haz(() =>
      apuntesStore.upsert(apunte('mio', 'b', { layer: 'yo', updatedAt: 20 })),
    );
    await pasa(1000);
    expect(nodo()).toEqual([]);
    expect(mios('b')).toEqual(['mio']);
  });
});

it('con más apuntes de los que caben, el que no cabe no es una baja', () => {
  const muchos = Array.from({ length: MAX_APUNTES }, (_, i) =>
    apunte(`x${i}`, 'b'),
  );
  const primero = planApuntesPublish({}, muchos);
  const luego = planApuntesPublish(primero.next, [
    apunte('nuevo', 'a'),
    ...muchos,
  ]);
  expect(luego.deletes).toEqual([]);
});
