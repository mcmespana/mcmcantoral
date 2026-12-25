/**
 * Los apuntes del directo en el aparato de verdad (`hooks/useLiveApuntesSync`
 * dentro de los proveedores, con el almacén y una base de datos de mentira).
 * `liveApuntes.test.ts` prueba las decisiones sueltas; aquí, lo que le pasa a
 * la persona: que cerrar el directo no se lleve sus apuntes, que lo que borró
 * no vuelva, que quien sigue no toque lo de los demás y que lo de «Solo yo»
 * no salga del aparato.
 *
 * Hay UN aparato por test (el almacén es uno por app); los demás del coro son
 * escrituras directas en la base (`db.put`).
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act } from '@testing-library/react-native';
import { apuntesStore, type Apunte } from '@/services/apuntes';
import type { LiveState } from '@/services/live/protocol';
import {
  KEY,
  abre,
  aparato,
  apagaTodos,
  cancion,
  pasa,
  sigue,
  suena,
} from './helpers/liveDevice';
import { FakeRtdb } from './helpers/rtdbFake';

jest.mock('@/services/catalog/files', () => {
  const { memoryFiles } = jest.requireActual('@/services/catalog/filesTypes');
  return { makeFiles: () => memoryFiles(), catalogFiles: memoryFiles() };
});

const NODO = `choirSessions/${KEY}`;
const AHORA = 1_000_000_000_000;
let db: FakeRtdb;
/** Una canción por test: el almacén dura todo el fichero. */
let n = 0;
let file = '';

beforeEach(async () => {
  jest.useFakeTimers();
  jest.setSystemTime(AHORA);
  await AsyncStorage.clear();
  db = new FakeRtdb();
  db.install();
  file = `cancion-${++n}.cho`;
});
afterEach(async () => {
  await apagaTodos();
  jest.useRealTimers();
});

const song = () => ({ category: 'navidad', filename: file });
const apunte = (id: string, over: Partial<Apunte> = {}): Apunte => ({
  id: `${id}-${n}`,
  song: song(),
  line: 1,
  lineHash: 'h',
  lineText: 'x',
  layer: 'todos',
  kind: 'texto',
  text: id,
  updatedAt: 10,
  ...over,
});
/** Los apuntes de la canción en este aparato: su texto. */
const mios = () =>
  apuntesStore
    .get(song())
    .map((a) => a.text)
    .sort();
/** Los que hay en el nodo del coro. */
const nodo = () =>
  Object.values(
    (db.value(`${NODO}/apuntes`) ?? {}) as Record<string, { apunte: Apunte }>,
  )
    .map((e) => e.apunte.text)
    .sort();
const evento = (a: Apunte, at = AHORA) => ({
  t: 'apunte',
  id: a.id,
  apunte: a,
  from: 'quien-dirige',
  at,
});

/** Otra persona abre el directo del coro con estos apuntes. */
function otroDirige(apuntes: Apunte[], sessionId = 'd1') {
  const state: LiveState = {
    sessionId,
    seq: 1,
    repertorio: { id: 'r', name: 'Ensayo', items: [cancion(file)] },
    index: 0,
    song: { ...cancion(file), transpose: 0, capoOverride: null },
    section: null,
    countdown: null,
    by: { deviceId: 'quien-dirige' },
    catalogUpdatedAt: 0,
    transports: ['cloud'],
    at: Date.now(),
  } as LiveState;
  db.put(NODO, {
    v: 1,
    master: { deviceId: 'quien-dirige', lastSeen: Date.now() },
    startedAt: Date.now(),
    createdAt: Date.now(),
    expiresAt: Date.now() + 3_600_000,
    state,
    apuntes: Object.fromEntries(apuntes.map((a) => [a.id, evento(a)])),
  });
}
const enLaBase = (path: string, value: unknown) =>
  act(async () => {
    db.put(`${NODO}/${path}`, value);
    await jest.advanceTimersByTimeAsync(0);
  });
/** Quien dirige termina: en el nodo del coro solo quedan los apuntes. */
const otroTermina = () =>
  act(async () => {
    const apuntes = db.value(`${NODO}/apuntes`);
    db.put(NODO, { apuntes });
    await jest.advanceTimersByTimeAsync(1000);
  });

describe('quien sigue', () => {
  it('se queda con los apuntes del directo cuando se cierra', async () => {
    otroDirige([apunte('respirad'), apunte('piano')]);
    const yo = await aparato('s');
    await sigue(yo);
    await pasa(1000);
    expect(mios()).toEqual(['piano', 'respirad']);
    await otroTermina();
    expect(yo.live.role).toBe('off');
    expect(mios()).toEqual(['piano', 'respirad']);
  });

  it('también si el nodo desaparece de golpe, o si sale por su cuenta', async () => {
    otroDirige([apunte('respirad')]);
    const yo = await aparato('s');
    await sigue(yo);
    await pasa(1000);
    await yo.haz(({ live }) => live.end());
    await sigue(yo);
    await pasa(1000);
    await act(async () => {
      db.put(NODO, null);
      await jest.advanceTimersByTimeAsync(1000);
    });
    expect(mios()).toEqual(['respirad']);
  });

  it('lo que quien dirige quita desaparece, y solo eso: lo suyo se queda', async () => {
    apuntesStore.upsert(apunte('mio'));
    apuntesStore.upsert(apunte('secreto', { layer: 'yo' }));
    otroDirige([apunte('respirad'), apunte('piano')]);
    const yo = await aparato('s');
    await sigue(yo);
    await pasa(1000);
    await enLaBase(`apuntes/${apunte('piano').id}`, null);
    await pasa(1000);
    expect(mios()).toEqual(['mio', 'respirad', 'secreto']);
  });

  it('un cambio de quien dirige le llega, y no se lo duplica', async () => {
    otroDirige([apunte('piano')]);
    const yo = await aparato('s');
    await sigue(yo);
    await pasa(1000);
    const nuevo = { ...apunte('piano'), text: 'forte', updatedAt: 20 };
    await enLaBase(`apuntes/${nuevo.id}`, evento(nuevo, AHORA + 1000));
    await pasa(1000);
    expect(mios()).toEqual(['forte']);
  });

  it('lo que borró de su aparato no vuelve al día siguiente, y a los demás no se lo quita', async () => {
    otroDirige([apunte('piano'), apunte('respirad')]);
    const yo = await aparato('s');
    await sigue(yo);
    await pasa(1000);
    await yo.haz(() => apuntesStore.remove(song(), apunte('piano').id));
    await otroTermina();
    await yo.apaga();
    // Otro día, con la app recién abierta.
    otroDirige([apunte('piano'), apunte('respirad')], 'd2');
    const luego = await aparato('s');
    await sigue(luego);
    await pasa(1000);
    expect(luego.live.role).toBe('follower');
    expect(mios()).toEqual(['respirad']);
    expect(nodo()).toEqual(['piano', 'respirad']);
  });

  it('nunca publica los suyos, ni al entrar ni al apuntar algo', async () => {
    apuntesStore.upsert(apunte('mio'));
    otroDirige([apunte('piano')]);
    const yo = await aparato('s');
    await sigue(yo);
    await pasa(1000);
    await yo.haz(() => apuntesStore.upsert(apunte('otro mio')));
    await yo.haz(() => apuntesStore.remove(song(), apunte('mio').id));
    await pasa(5000);
    expect(nodo()).toEqual(['piano']);
    expect(db.writes.filter((w) => w.path.includes('/apuntes'))).toEqual([]);
  });
});

describe('quien dirige', () => {
  async function dirige() {
    const yo = await aparato('m', { nombre: 'David' });
    await abre(yo, [file, 'otra.cho']);
    await yo.haz(({ live }) => live.publishSong(suena(file)));
    await pasa(1000);
    return yo;
  }

  it('reparte los de «Todos» y los de instrumento; «Solo yo» no sale del aparato', async () => {
    apuntesStore.upsert(apunte('todos'));
    apuntesStore.upsert(apunte('guitarra', { layer: 'inst:guitarra' }));
    apuntesStore.upsert(apunte('secreto', { layer: 'yo' }));
    await dirige();
    expect(nodo()).toEqual(['guitarra', 'todos']);
    expect(JSON.stringify(db.value(''))).not.toContain('secreto');
  });

  it('lo que apunta, cambia y borra en marcha le llega al coro', async () => {
    const yo = await dirige();
    await yo.haz(() => apuntesStore.upsert(apunte('piano')));
    await pasa(1000);
    expect(nodo()).toEqual(['piano']);
    await yo.haz(() =>
      apuntesStore.upsert({ ...apunte('piano'), text: 'forte', updatedAt: 20 }),
    );
    await pasa(1000);
    expect(nodo()).toEqual(['forte']);
    await yo.haz(() => apuntesStore.remove(song(), apunte('piano').id));
    await pasa(1000);
    expect(nodo()).toEqual([]);
    expect(mios()).toEqual([]);
  });

  it('pasarlo a «Solo yo» lo quita del coro, pero no de su aparato', async () => {
    apuntesStore.upsert(apunte('piano'));
    const yo = await dirige();
    await yo.haz(() =>
      apuntesStore.upsert({ ...apunte('piano'), layer: 'yo', updatedAt: 20 }),
    );
    await pasa(1000);
    expect(nodo()).toEqual([]);
    expect(mios()).toEqual(['piano']);
  });

  it('lo que borró entre un directo y otro no vuelve a su aparato', async () => {
    apuntesStore.upsert(apunte('piano'));
    apuntesStore.upsert(apunte('respirad'));
    const yo = await dirige();
    await yo.haz(({ live }) => live.end());
    expect(nodo()).toEqual(['piano', 'respirad']);
    await yo.haz(() => apuntesStore.remove(song(), apunte('piano').id));
    // Ya no dirige: borrar en casa no toca el nodo.
    await pasa(1000);
    expect(nodo()).toEqual(['piano', 'respirad']);
    await abre(yo, [file]);
    await pasa(1000);
    expect(mios()).toEqual(['respirad']);
    await yo.haz(() => apuntesStore.upsert(apunte('fuerte')));
    await pasa(1000);
    // Y en cuanto cambia algo, tampoco sigue en el del coro.
    expect(nodo()).toEqual(['fuerte', 'respirad']);
  });

  it('al terminar deja de publicar: apuntar en casa ya no escribe en el coro', async () => {
    apuntesStore.upsert(apunte('piano'));
    const yo = await dirige();
    await yo.haz(({ live }) => live.end());
    db.writes = [];
    await yo.haz(() => apuntesStore.upsert(apunte('en casa')));
    await pasa(60_000);
    expect(db.writes).toEqual([]);
    expect(mios()).toEqual(['en casa', 'piano']);
  });

  it('dirigiendo después a otro coro, lo que apunta no va también al de antes', async () => {
    const yo = await dirige();
    await yo.haz(({ live }) => live.end());
    await abre(yo, [file], { code: 'otro-coro-1a2b' });
    await yo.haz(() => apuntesStore.upsert(apunte('piano')));
    // Y uno de una canción que solo cantaba el de antes.
    const otra = { category: 'navidad', filename: 'otra.cho' };
    await yo.haz(() => apuntesStore.upsert(apunte('viejo', { song: otra })));
    await pasa(1000);
    expect(
      Object.keys(db.value('choirSessions/otro-coro-1a2b/apuntes') as object),
    ).toEqual([apunte('piano').id]);
    expect(nodo()).toEqual([]);
  });
});
