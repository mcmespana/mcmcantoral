/**
 * Los repertorios de evento publicados desde la app (`services/eventPacks`):
 * lo que se ve sin red, lo que se queda en la cola y al cambiar de coro.
 *
 * Si esto se rompe: sin cobertura el día del concierto no sale el repertorio,
 * se ven los de otro coro o se dice «publicado» a lo que no ha salido.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import type * as EventPacks from '@/services/eventPacks';
import { FakeRtdb } from './helpers/rtdbFake';

jest.mock('@/utils/logger', () => ({
  logger: {
    debug: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  },
}));

const CORO = 'coro-uno';
const OTRO = 'coro-dos';
const nodo = (choir: string, id = '') =>
  `choirs/${choir}/repertorios${id ? `/${id}` : ''}`;
const pack = (title: string) => ({ title, items: [{ filename: 'a.cho' }] });

let db: FakeRtdb;
let ev: typeof EventPacks;
const respira = async () => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
};
/** La app recién abierta: el módulo guarda el coro que escucha. */
const abreApp = () => {
  jest.isolateModules(() => {
    ev = jest.requireActual('@/services/eventPacks');
  });
};
/** Cierra y abre: lo guardado en el móvil se queda. */
const reabre = (red: boolean) => {
  const guardado = db.value('choirs');
  db = new FakeRtdb();
  db.put('choirs', guardado);
  db.offline = !red;
  abreApp();
  db.install();
};

jest.mock('firebase/database', () => {
  // Una sola instancia aunque se vuelva a cargar el módulo que se prueba.
  const g = globalThis as { __fakeDb?: unknown };
  g.__fakeDb ??= jest.requireActual('firebase/database');
  return g.__fakeDb;
});
jest.mock('@react-native-async-storage/async-storage', () => {
  const g = globalThis as { __fakeAs?: unknown };
  g.__fakeAs ??= jest.requireActual(
    '@react-native-async-storage/async-storage',
  );
  return g.__fakeAs;
});

beforeEach(async () => {
  jest.useFakeTimers();
  await AsyncStorage.clear();
  db = new FakeRtdb();
  db.install();
  abreApp();
});
afterEach(() => {
  jest.useRealTimers();
});

const titulos = () =>
  Object.values(ev.eventPacksStore.getState().packs).map(
    (p) => (p as { title: string }).title,
  );

describe('lo que se ve', () => {
  it('lo que publica otra persona llega solo, y lo que quita se va', async () => {
    const avisos = jest.fn();
    ev.eventPacksStore.subscribe(avisos);
    ev.eventPacksStore.watch(CORO);
    await respira();
    expect(titulos()).toEqual([]);
    db.put(nodo(CORO, 'm1'), pack('Mañana 1'));
    expect(titulos()).toEqual(['Mañana 1']);
    expect(avisos).toHaveBeenCalled();
    db.put(nodo(CORO, 'm1'), null);
    expect(titulos()).toEqual([]);
  });

  it('sin red se ve lo de la última vez', async () => {
    db.put(nodo(CORO, 'm1'), pack('Mañana 1'));
    ev.eventPacksStore.watch(CORO);
    await respira();
    reabre(false);
    ev.eventPacksStore.watch(CORO);
    await respira();
    expect(titulos()).toEqual(['Mañana 1']);
    // Y solo los de ese coro.
    ev.eventPacksStore.watch(OTRO);
    await respira();
    expect(titulos()).toEqual([]);
  });

  it('con red manda la nube, aunque lo guardado se lea después', async () => {
    db.put(nodo(CORO, 'm1'), pack('Viejo'));
    ev.eventPacksStore.watch(CORO);
    await respira();
    db.put(nodo(CORO, 'm1'), pack('Nuevo'));
    // Alguien lo cambió con esta app cerrada, y el móvil lee despacio.
    await AsyncStorage.setItem(
      `@event_packs_v1:${CORO}`,
      JSON.stringify({ m1: pack('Viejo') }),
    );
    reabre(true);
    let lee: (v: string | null) => void = () => {};
    const guardado = await AsyncStorage.getItem(`@event_packs_v1:${CORO}`);
    (AsyncStorage.getItem as jest.Mock).mockImplementationOnce(
      () => new Promise((r) => (lee = r)),
    );
    ev.eventPacksStore.watch(CORO);
    await respira();
    expect(titulos()).toEqual(['Nuevo']);
    lee(guardado);
    await respira();
    expect(titulos()).toEqual(['Nuevo']);
  });

  it('al cambiar de coro no se mezclan ni se quedan los del otro', async () => {
    db.put(nodo(CORO, 'm1'), pack('Del uno'));
    db.put(nodo(OTRO, 'm2'), pack('Del dos'));
    ev.eventPacksStore.watch(CORO);
    await respira();
    ev.eventPacksStore.watch(OTRO);
    expect(titulos()).toEqual([]);
    await respira();
    expect(titulos()).toEqual(['Del dos']);
    db.put(nodo(CORO, 'm3'), pack('Otro del uno'));
    expect(titulos()).toEqual(['Del dos']);
    expect(db.listening(nodo(CORO))).toBe(0);
  });

  it('una copia guardada estropeada no impide ver la de la nube', async () => {
    await AsyncStorage.setItem(`@event_packs_v1:${CORO}`, '{"m1":{"tit');
    db.offline = true;
    ev.eventPacksStore.watch(CORO);
    await respira();
    expect(titulos()).toEqual([]);
    reabre(true);
    db.put(nodo(CORO, 'm1'), pack('Mañana 1'));
    ev.eventPacksStore.watch(CORO);
    await respira();
    expect(titulos()).toEqual(['Mañana 1']);
  });
});

describe('publicar y quitar', () => {
  it('publicar uno no toca los demás; quitarlo, tampoco', async () => {
    db.put(nodo(CORO, 'm1'), pack('Mañana 1'));
    await expect(
      ev.publishEventPack(CORO, 'pl-1', { ...pack('Mío'), place: undefined }),
    ).resolves.toBe('saved');
    expect(db.value(nodo(CORO))).toMatchObject({
      m1: { title: 'Mañana 1' },
      'pl-1': { title: 'Mío' },
    });
    await expect(ev.removeEventPack(CORO, 'pl-1')).resolves.toBe('saved');
    expect(Object.keys(db.value(nodo(CORO)) as object)).toEqual(['m1']);
  });

  it('sin red queda en cola, y se avisa solo cuando llega de verdad', async () => {
    let llega: () => void = () => {};
    const { set } = jest.requireMock('firebase/database');
    (set as jest.Mock).mockImplementationOnce(
      () => new Promise<void>((r) => (llega = r)),
    );
    const guardado = jest.fn();
    const out = ev.publishEventPack(CORO, 'pl-1', pack('Mío'), guardado);
    await jest.advanceTimersByTimeAsync(12_000);
    await expect(out).resolves.toBe('queued');
    expect(guardado).not.toHaveBeenCalled();
    llega();
    await respira();
    expect(guardado).toHaveBeenCalledTimes(1);
  });

  it('si la nube lo rechaza, es un error y no se da por publicado', async () => {
    db.failWrite = () => new Error('PERMISSION_DENIED');
    const guardado = jest.fn();
    await expect(
      ev.publishEventPack(CORO, 'pl-1', pack('Mío'), guardado),
    ).rejects.toThrow('PERMISSION_DENIED');
    await expect(ev.removeEventPack(CORO, 'pl-1')).rejects.toThrow();
    expect(guardado).not.toHaveBeenCalled();
    expect(jest.getTimerCount()).toBe(0);
  });
});
