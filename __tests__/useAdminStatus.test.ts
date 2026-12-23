/**
 * Admin por código (`06-administracion.md`): sin código nadie es admin; la
 * marca `users/<uid>/isAdmin` del `uid` anónimo es lo único que cuenta, y el
 * código lo comprueba el servidor (`claimCantoralAdmin`), nunca la app.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { renderHook } from '@testing-library/react-native';
import { onAuthStateChanged, signInAnonymously } from 'firebase/auth';
import { onValue } from 'firebase/database';
import { httpsCallable } from 'firebase/functions';
import { useAdminStatus } from '@/hooks/useAdminStatus';
import { AdminStore, claimErrorReason } from '@/services/adminService';

const mockOnAuth = onAuthStateChanged as unknown as jest.Mock;
const mockOnValue = onValue as unknown as jest.Mock;
const mockCallable = (httpsCallable as unknown as jest.Mock)();

describe('useAdminStatus', () => {
  const prev = process.env.EXPO_PUBLIC_FIREBASE_FIXTURES;
  afterEach(() => {
    process.env.EXPO_PUBLIC_FIREBASE_FIXTURES = prev;
  });

  it('nadie es admin por defecto', async () => {
    delete process.env.EXPO_PUBLIC_FIREBASE_FIXTURES;
    const { result } = await renderHook(() => useAdminStatus());
    expect(result.current.isAdmin).toBe(false);
  });

  it('con datos de ejemplo de desarrollo, sí', async () => {
    process.env.EXPO_PUBLIC_FIREBASE_FIXTURES = '1';
    const { result } = await renderHook(() => useAdminStatus());
    expect(result.current.isAdmin).toBe(true);
  });
});

describe('AdminStore', () => {
  beforeEach(() => {
    mockOnAuth.mockClear();
    mockOnValue.mockClear();
    (signInAnonymously as jest.Mock).mockClear();
  });

  it('entra en silencio con un usuario anónimo y lee SU marca', () => {
    const store = new AdminStore();
    store.start();
    expect(signInAnonymously).toHaveBeenCalledTimes(1);
    const onUser = mockOnAuth.mock.calls[0][1];
    onUser({ uid: 'u1' });
    expect(mockOnValue.mock.calls[0][0]).toEqual(
      expect.objectContaining({ path: 'users/u1/isAdmin' }),
    );
    const onSnap = mockOnValue.mock.calls[0][1];
    onSnap({ val: () => 'true' }); // un texto no vale
    expect(store.getState().isAdmin).toBe(false);
    onSnap({ val: () => true });
    expect(store.getState()).toEqual({
      uid: 'u1',
      isAdmin: true,
      lapsed: false,
      loading: false,
    });
  });

  // 22/12/2026: «Editar canción» desapareció a mitad del concierto.
  describe('lo recuerda en el aparato', () => {
    beforeEach(() => AsyncStorage.clear());
    const open = async () => {
      mockOnAuth.mockClear();
      mockOnValue.mockClear();
      const store = new AdminStore();
      store.start();
      await Promise.resolve();
      await Promise.resolve();
      mockOnAuth.mock.calls[0][1]({ uid: 'u1' });
      const [, onSnap, onError] = mockOnValue.mock.calls[0];
      return { store, onSnap, onError };
    };

    it('sin red (o si falla la lectura) sigue siendo admin', async () => {
      const first = await open();
      first.onSnap({ val: () => true });
      const again = await open();
      expect(again.store.getState().isAdmin).toBe(true);
      again.onError(new Error('permission_denied'));
      expect(again.store.getState()).toMatchObject({
        isAdmin: true,
        lapsed: false,
        loading: false,
      });
    });

    it('si el servidor dice que ya no, queda «caducado» (se pide el código)', async () => {
      const first = await open();
      first.onSnap({ val: () => true });
      first.onSnap({ val: () => null });
      expect(first.store.getState()).toMatchObject({
        isAdmin: false,
        lapsed: true,
      });
      const again = await open();
      expect(again.store.getState()).toMatchObject({
        isAdmin: false,
        lapsed: true,
      });
    });

    it('quien nunca lo ha sido no ve nada', async () => {
      const { store, onSnap } = await open();
      onSnap({ val: () => null });
      expect(store.getState()).toMatchObject({ isAdmin: false, lapsed: false });
      expect(await AsyncStorage.getItem('@cantoral_admin_v1')).toBeNull();
    });
  });

  it('el código lo decide el servidor', async () => {
    const store = new AdminStore();
    mockCallable.mockResolvedValueOnce({ data: { ok: true } });
    await expect(store.claim(' 1234 ')).resolves.toEqual({ ok: true });
    expect(mockCallable).toHaveBeenLastCalledWith({ code: '1234' });

    mockCallable.mockResolvedValueOnce({ data: { ok: false } });
    await expect(store.claim('9')).resolves.toEqual({
      ok: false,
      reason: 'bad-code',
    });

    mockCallable.mockRejectedValueOnce({
      code: 'functions/resource-exhausted',
    });
    await expect(store.claim('9')).resolves.toEqual({
      ok: false,
      reason: 'too-many',
    });

    await expect(store.claim('   ')).resolves.toEqual({
      ok: false,
      reason: 'bad-code',
    });
  });
});

describe('claimErrorReason', () => {
  it('explica el servidor sin montar en vez de un error genérico', () => {
    // Función sin desplegar o inicio anónimo sin activar en la consola.
    expect(claimErrorReason({ code: 'functions/not-found' })).toBe('not-ready');
    expect(claimErrorReason({ code: 'functions/unauthenticated' })).toBe(
      'not-ready',
    );
    expect(claimErrorReason({ code: 'auth/operation-not-allowed' })).toBe(
      'not-ready',
    );
    expect(claimErrorReason({ code: 'auth/admin-restricted-operation' })).toBe(
      'not-ready',
    );
    expect(claimErrorReason({ code: 'auth/network-request-failed' })).toBe(
      'offline',
    );
    expect(claimErrorReason({ code: 'functions/unavailable' })).toBe('offline');
    expect(claimErrorReason({ code: 'functions/internal' })).toBe('error');
  });
});
