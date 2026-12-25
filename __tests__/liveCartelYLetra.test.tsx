/**
 * Dos sitios que miran el directo sin estar en él (`hooks/useChoirLive`,
 * `hooks/usePublicLive`): la tarjeta «Tu coro está en directo» de Inicio y la
 * letra para el público (`/letra`, el QR del concierto). Los dos SOLO leen.
 *
 * Lo que se protege: que no se anuncie un directo que ya no está, que la gente
 * no se quede con la letra de otro, que al terminar se diga, y que al salir de
 * la pantalla no se siga escuchando.
 */
import { act, renderHook } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as database from 'firebase/database';
import { useChoirLive } from '@/hooks/useChoirLive';
import { usePublicChristmasFx, usePublicLive } from '@/hooks/usePublicLive';
import { FakeRtdb } from './helpers/rtdbFake';

const CORO = 'coro-prueba-4f2a';
const OTRO = 'otro-coro-1a2b';
const AHORA = 1_000_000_000_000;
const HORA = 3_600_000;

let mockCoro: { id: string } | null = null;
jest.mock('@/hooks/useMyChoir', () => ({
  useMyChoir: () => ({ choir: mockCoro }),
}));
const mockSongs = {
  navidad: {
    categoryTitle: 'Navidad',
    songs: ['a', 'b'].map((f) => ({
      title: `Canción ${f}`,
      filename: `${f}.cho`,
      content: `Letra de ${f}`,
    })),
  },
};
jest.mock('@/hooks/useCatalog', () => ({
  useCatalogSongs: () => ({ data: mockSongs }),
}));
let mockFx = 'on';
jest.mock('@/hooks/useCantoralConfig', () => ({
  useCantoralConfig: () => ({
    ...jest.requireActual('@/utils/cantoralConfig').DEFAULT_CANTORAL_CONFIG,
    publicFx: mockFx,
  }),
}));
jest.mock('@/utils/logger', () => ({
  logger: {
    debug: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  },
}));

let db: FakeRtdb;
beforeEach(async () => {
  jest.useFakeTimers();
  jest.setSystemTime(AHORA);
  await AsyncStorage.clear();
  mockCoro = { id: CORO };
  mockFx = 'on';
  db = new FakeRtdb();
  db.install();
});
afterEach(() => jest.useRealTimers());

const pasa = (ms = 0) =>
  act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });
const llega = (path: string, value: unknown) =>
  act(async () => {
    db.put(path, value);
    await jest.advanceTimersByTimeAsync(0);
  });
const sesion = (filename = 'a.cho', at = AHORA) => ({
  expiresAt: at + 12 * HORA,
  state: {
    sessionId: 'd1',
    seq: 1,
    at,
    index: 0,
    song: { category: 'navidad', filename, title: filename },
    repertorio: {
      id: 'r',
      name: 'Concierto',
      items: ['a.cho', 'b.cho'].map((f) => ({
        category: 'navidad',
        filename: f,
        title: f,
      })),
    },
  },
});
const anuncio = (key: string, title: string, at = AHORA) => ({
  key,
  title,
  at,
});

describe('«Tu coro está en directo»', () => {
  const abre = async (enabled = true) => {
    const h = await renderHook(
      (p: { enabled: boolean }) => useChoirLive(p.enabled),
      { initialProps: { enabled } },
    );
    await pasa();
    return h;
  };

  it('sale cuando empieza y se va cuando termina', async () => {
    const h = await abre();
    expect(h.result.current).toBeNull();
    db.put(`choirSessions/${CORO}`, sesion());
    await llega(`choirs/${CORO}/live`, anuncio(CORO, 'Ensayo'));
    expect(h.result.current).toMatchObject({ key: CORO, title: 'Ensayo' });
    await llega(`choirs/${CORO}/live`, null);
    expect(h.result.current).toBeNull();
  });

  it('un anuncio que nadie borró no invita a un directo que ya no está', async () => {
    db.put(`choirs/${CORO}/live`, anuncio(CORO, 'Ensayo'));
    const sinSesion = await abre();
    expect(sinSesion.result.current).toBeNull();
    await sinSesion.unmount();

    // Caducado, aunque el nodo siga ahí.
    db.put(`choirSessions/${CORO}`, sesion('a.cho', AHORA - 13 * HORA));
    const caducado = await abre();
    expect(caducado.result.current).toBeNull();
  });

  it('al cambiar de coro no enseña el del anterior ni lo sigue escuchando', async () => {
    db.put(`choirSessions/${CORO}`, sesion());
    db.put(`choirs/${CORO}/live`, anuncio(CORO, 'Ensayo'));
    const h = await abre();
    expect(h.result.current?.title).toBe('Ensayo');
    // Sin red: del coro nuevo no llega ni que no hay nada.
    db.offline = true;
    mockCoro = { id: OTRO };
    await h.rerender({ enabled: true });
    await pasa();
    expect(h.result.current).toBeNull();
    expect(db.listening(`choirs/${CORO}`)).toBe(0);
    expect(db.listening(`choirs/${OTRO}`)).toBe(1);
  });

  it('la respuesta tardía del coro de antes no quita la tarjeta del nuevo', async () => {
    for (const [coro, titulo] of [
      [CORO, 'Ensayo'],
      [OTRO, 'Vigilia'],
    ]) {
      db.put(`choirSessions/${coro}`, sesion());
      db.put(`choirs/${coro}/live`, anuncio(coro, titulo));
    }
    const get = database.get as unknown as jest.Mock;
    const lee = get.getMockImplementation()!;
    let suelta = () => {};
    const espera = new Promise<void>((r) => (suelta = r));
    get.mockImplementation(async (r: { path: string }) => {
      if (r.path.includes(CORO)) await espera;
      return lee(r);
    });
    const h = await abre();
    mockCoro = { id: OTRO };
    await h.rerender({ enabled: true });
    await pasa();
    expect(h.result.current?.title).toBe('Vigilia');
    await act(async () => {
      suelta();
      await jest.advanceTimersByTimeAsync(0);
    });
    expect(h.result.current?.title).toBe('Vigilia');
  });

  it('si no se puede comprobar, no se anuncia (y no revienta)', async () => {
    db.put(`choirs/${CORO}/live`, anuncio(CORO, 'Ensayo'));
    (database.get as unknown as jest.Mock).mockRejectedValue(new Error('red'));
    const h = await abre();
    expect(h.result.current).toBeNull();
  });

  it('sin coro, apagado o fuera de la pantalla no se escucha nada', async () => {
    const h = await abre(false);
    expect(db.listening()).toBe(0);
    await h.rerender({ enabled: true });
    await pasa();
    expect(db.listening()).toBe(1);
    await h.unmount();
    expect(db.listening()).toBe(0);
    mockCoro = null;
    await abre();
    expect(db.listening()).toBe(0);
    expect(db.writes).toEqual([]);
  });
});

describe('la letra para el público', () => {
  const abre = async (key: string | null) => {
    const h = await renderHook(
      (p: { key: string | null }) => usePublicLive(p.key),
      { initialProps: { key } },
    );
    await pasa();
    return h;
  };

  it('sigue lo que suena, y dice cuándo ha terminado', async () => {
    db.put(`choirSessions/${CORO}`, sesion());
    const h = await abre(CORO);
    expect(h.result.current).toMatchObject({
      status: 'live',
      now: { content: 'Letra de a' },
      next: { content: 'Letra de b' },
    });
    await llega(`choirSessions/${CORO}`, sesion('b.cho'));
    expect(h.result.current.now?.content).toBe('Letra de b');
    // Al cerrar en un coro solo quedan sus apuntes.
    await llega(`choirSessions/${CORO}`, { apuntes: { x: { at: 1 } } });
    expect(h.result.current).toMatchObject({ status: 'ended', now: null });
  });

  it('quien llega antes de empezar espera; no se le dice que ha terminado', async () => {
    const h = await abre(CORO);
    expect(h.result.current.status).toBe('waiting');
    await llega(`choirSessions/${CORO}`, sesion());
    expect(h.result.current.status).toBe('live');
  });

  it('si nadie lo cierra, caduca solo con la página abierta', async () => {
    const s = sesion();
    db.put(`choirSessions/${CORO}`, { ...s, expiresAt: AHORA + HORA });
    const h = await abre(CORO);
    await pasa(HORA - 60_000);
    expect(h.result.current.status).toBe('live');
    await pasa(120_000);
    expect(h.result.current.status).toBe('ended');
  });

  it('con otro enlace no se ve ni un momento la letra del anterior', async () => {
    db.put(`choirSessions/${CORO}`, sesion());
    const h = await abre(CORO);
    db.offline = true;
    await h.rerender({ key: OTRO });
    await pasa();
    expect(h.result.current).toMatchObject({ status: 'connecting', now: null });
    await h.unmount();
    db.offline = false;
  });

  it('un enlace de un coro sin directo, tras uno con él: espera', async () => {
    db.put(`choirSessions/${CORO}`, sesion());
    const h = await abre(CORO);
    await h.rerender({ key: OTRO });
    await pasa();
    // Nunca hubo directo aquí: «espera», no «ha terminado».
    expect(h.result.current).toMatchObject({ status: 'waiting', now: null });
    expect(db.listening(`choirSessions/${CORO}`)).toBe(0);
  });

  it('solo lee, y solo lo justo; al salir deja de escuchar', async () => {
    db.put(`choirSessions/${CORO}`, sesion());
    const h = await abre(CORO);
    await llega(`choirSessions/${CORO}`, sesion('b.cho'));
    // Ni la presencia del coro ni sus apuntes llegan a la calle.
    for (const nodo of ['presence', 'apuntes', 'masters', 'avisos']) {
      expect(db.listening(`choirSessions/${CORO}/${nodo}`)).toBe(0);
    }
    const rutas = (database.onValue as unknown as jest.Mock).mock.calls.map(
      ([r]) => (r as { path: string }).path,
    );
    expect(rutas).not.toContain(`choirSessions/${CORO}`);
    await h.unmount();
    expect(db.listening()).toBe(0);
    expect(db.writes).toEqual([]);
  });

  it('la nieve que quitó quien mira sigue quitada al volver', async () => {
    const h = await renderHook(() => usePublicChristmasFx());
    await pasa();
    expect(h.result.current[0]).toBe(true);
    await act(async () => h.result.current[1]());
    expect(h.result.current[0]).toBe(false);
    await h.unmount();
    const luego = await renderHook(() => usePublicChristmasFx());
    await pasa();
    expect(luego.result.current[0]).toBe(false);
  });

  it('si se apaga para todos, se apaga aunque alguien la hubiera encendido', async () => {
    await AsyncStorage.setItem('letra.navidad', 'on');
    mockFx = 'off';
    const h = await renderHook(() => usePublicChristmasFx());
    await pasa();
    expect(h.result.current[0]).toBe(false);
  });
});
