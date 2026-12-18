import { isLiveKey, isNamedLiveKey } from '@/utils/liveKeys';
import { isSessionKey, keepsApuntes } from '@/services/choirSessionService';
import { isPublicKey, resolvePublicKey } from '@/services/live/publicView';

describe('claves de directo', () => {
  it('la clave con nombre del evento vale (vs26, 18/12/2026)', () => {
    // MCM Panel puso `event.liveKey = "vs26"`: sin guion y sin ser 4 cifras.
    // No dejaba dirigir («¿Hay conexión?») ni seguir.
    for (const k of ['vs26', 'ensayos-2026', 'VS26', 'villancicos']) {
      expect(isLiveKey(k)).toBe(true);
      expect(isSessionKey(k)).toBe(true);
      expect(isPublicKey(k)).toBe(true);
    }
  });

  it('siguen valiendo los códigos de 4 cifras y los ids de coro', () => {
    expect(isSessionKey('1234')).toBe(true);
    expect(isSessionKey('0000')).toBe(true);
    expect(isSessionKey('consolacion-castellon-4f2a')).toBe(true);
  });

  it('rechaza lo que no es clave', () => {
    for (const k of [
      '',
      'ab',
      '123',
      '12345',
      'vs 26',
      'vs.26',
      'vs/26',
      '-vs26',
      'vs26-',
      'vs--26',
      'a'.repeat(49),
    ]) {
      expect(isLiveKey(k)).toBe(false);
    }
    expect(isLiveKey(null)).toBe(false);
    expect(isLiveKey(undefined)).toBe(false);
  });

  it('las claves con nombre guardan sus apuntes; los códigos no', () => {
    expect(keepsApuntes('vs26')).toBe(true);
    expect(keepsApuntes('consolacion-castellon-4f2a')).toBe(true);
    expect(keepsApuntes('1234')).toBe(false);
    expect(isNamedLiveKey('1234')).toBe(false);
  });

  it('la letra pública sin clave sigue al evento aunque su clave no lleve guion', () => {
    expect(resolvePublicKey({}, 'vs26')).toBe('vs26');
  });
});
