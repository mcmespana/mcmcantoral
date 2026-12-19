import fs from 'fs';
import path from 'path';
import {
  clearTrustedLiveKeys,
  isLiveKey,
  isNamedLiveKey,
  isSafeDbKey,
  trustLiveKey,
} from '@/utils/liveKeys';
import { parseCantoralConfig } from '@/utils/cantoralConfig';
import { liveStartErrorText } from '@/services/live/eventLead';
import { isSessionKey, keepsApuntes } from '@/services/choirSessionService';
import { isPublicKey, resolvePublicKey } from '@/services/live/publicView';

describe('claves de directo', () => {
  afterEach(() => clearTrustedLiveKeys());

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

  it('vale el guion bajo entre medias (el panel lo deja poner)', () => {
    for (const k of ['vs_26', 'ensayos_2026', 'coro_castellon-2026']) {
      expect(isLiveKey(k)).toBe(true);
      expect(keepsApuntes(k)).toBe(true);
    }
    expect(isLiveKey('_vs26')).toBe(false);
  });

  it('la clave que pone el panel en el evento vale siempre, sea como sea', () => {
    // Aunque no siga la forma de las que se escriben a mano: lo que pasó el
    // 18/12/2026 (una regla aquí y otra en el panel) no puede repetirse.
    for (const k of ['-vs26', 'vs--26', 'ab', '12345', 'a'.repeat(60)]) {
      expect(isLiveKey(k)).toBe(false);
      parseCantoralConfig({
        mode: 'navidad',
        event: { title: 'Evento', liveKey: k },
      });
      expect(isLiveKey(k)).toBe(true);
      expect(isSessionKey(k)).toBe(true);
      expect(isPublicKey(k)).toBe(true);
      expect(keepsApuntes(k)).toBe(true);
    }
  });

  it('pero nunca una clave que Realtime Database no admite', () => {
    for (const k of ['vs.26', 'vs/26', 'vs 26', 'vs#26', 'a$b', 'a[b]', '']) {
      expect(isSafeDbKey(k)).toBe(false);
      expect(trustLiveKey(k)).toBe(false);
      expect(isLiveKey(k)).toBe(false);
    }
  });

  it('un código de 4 cifras puesto como clave del evento sigue siendo código', () => {
    trustLiveKey('2026');
    expect(isLiveKey('2026')).toBe(true);
    expect(keepsApuntes('2026')).toBe(false);
  });

  it('la clave del evento de la semilla empaquetada vale para el directo', () => {
    // La semilla se rehace antes de cada build y OTA
    // (`npm run snapshot:cantoral`): si el panel pusiera una clave que la
    // app no puede abrir, se ve aquí antes de publicar.
    clearTrustedLiveKeys();
    const seed = JSON.parse(
      fs.readFileSync(
        path.join(__dirname, '..', 'assets/cantoral/semilla.json'),
        'utf8',
      ),
    );
    const key = seed?.cantoralConfig?.data?.event?.liveKey;
    expect(typeof key).toBe('string');
    expect(isSafeDbKey(key)).toBe(true);
    // Sin pasar por la configuración: la regla escrita también la acepta
    // (si no, el panel y la app no dicen lo mismo).
    expect(isLiveKey(key)).toBe(true);
  });
});

describe('al no poder abrir el directo', () => {
  it('dice por qué: internet que no contesta, la clave o la conexión', () => {
    expect(liveStartErrorText(new Error('timeout'))).toMatch(/no contesta/);
    expect(
      liveStartErrorText(new Error('Código inválido (4 cifras, …)')),
    ).toMatch(/clave/);
    expect(liveStartErrorText(new Error('otra cosa'))).toMatch(/conexión/);
  });
});
