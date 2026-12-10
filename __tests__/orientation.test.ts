/**
 * El giro (`utils/orientation.ts`, usuario 09/12/2026): en el móvil la app va
 * en vertical menos dentro de una canción y en el modo mando; la tableta gira
 * siempre. Un binario sin el módulo nativo no rompe.
 */
import fs from 'fs';
import path from 'path';
import {
  allowRotation,
  initOrientation,
  isPhoneForm,
  resetOrientationForTests,
} from '@/utils/orientation';

const root = path.join(__dirname, '..');
const read = (f: string) => fs.readFileSync(path.join(root, f), 'utf8');

function fakeModule() {
  return {
    unlockAsync: jest.fn(() => Promise.resolve()),
    lockAsync: jest.fn(() => Promise.resolve()),
    OrientationLock: { PORTRAIT_UP: 1 },
  };
}

describe('isPhoneForm', () => {
  it('iPhone sí, iPad no', () => {
    expect(isPhoneForm('ios', false, 390, 844)).toBe(true);
    expect(isPhoneForm('ios', true, 810, 1080)).toBe(false);
  });
  it('Android por el lado corto', () => {
    expect(isPhoneForm('android', false, 412, 915)).toBe(true);
    expect(isPhoneForm('android', false, 800, 1280)).toBe(false);
  });
  it('la web nunca se bloquea', () => {
    expect(isPhoneForm('web', false, 390, 844)).toBe(false);
  });
});

describe('allowRotation (móvil)', () => {
  afterEach(() => resetOrientationForTests(undefined));

  it('gira mientras quede alguna pantalla que lo pida, y vuelve a vertical', () => {
    const so = fakeModule();
    resetOrientationForTests(so as never);
    const song = allowRotation();
    expect(so.unlockAsync).toHaveBeenCalledTimes(1);
    const mando = allowRotation();
    mando();
    // La canción sigue delante: nada de volver a vertical.
    expect(so.lockAsync).not.toHaveBeenCalled();
    song();
    expect(so.lockAsync).toHaveBeenCalledWith(1);
    // Soltar dos veces no descuadra la cuenta.
    song();
    expect(so.lockAsync).toHaveBeenCalledTimes(1);
  });

  it('al arrancar, el móvil se queda en vertical', () => {
    const so = fakeModule();
    resetOrientationForTests(so as never);
    initOrientation();
    expect(so.lockAsync).toHaveBeenCalledWith(1);
  });

  it('sin el módulo nativo (OTA sobre una build vieja) no hace nada', () => {
    resetOrientationForTests(null);
    expect(() => {
      initOrientation();
      allowRotation()();
    }).not.toThrow();
  });
});

describe('configuración del giro', () => {
  const app = JSON.parse(read('app.json')).expo;

  it('app.json deja girar y el plugin arranca en vertical', () => {
    expect(app.orientation).toBe('default');
    const plugin = app.plugins.find(
      (p: unknown) => Array.isArray(p) && p[0] === 'expo-screen-orientation',
    );
    expect(plugin?.[1]).toEqual({ initialOrientation: 'PORTRAIT_UP' });
  });

  it('la canción, su pantalla completa y el mando piden girar', () => {
    expect(read('screens/SongDetailScreen.tsx')).toMatch(
      /useAllowRotation\(\)/,
    );
    expect(read('app/cancionero/pantalla-completa.tsx')).toMatch(
      /useAllowRotation\(\)/,
    );
    expect(read('components/live/LiveMando.tsx')).toMatch(/allowRotation\(\)/);
    expect(read('app/_layout.tsx')).toMatch(/initOrientation\(\)/);
  });
});
