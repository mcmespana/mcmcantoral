import {
  DEFAULT_KEYS,
  checkKey,
  expectedHash,
  keyHash,
  normalizeKey,
} from '@/utils/accessKeys';

describe('llaves sencillas (área técnica y edición rápida)', () => {
  it('las de serie son «cocos» (técnico) y «coco» (edición)', () => {
    expect(DEFAULT_KEYS).toEqual({ tecnico: 'cocos', edicion: 'coco' });
    expect(checkKey('tecnico', 'cocos', undefined)).toBe(true);
    expect(checkKey('edicion', 'coco', undefined)).toBe(true);
  });

  it('no se cruzan: la de edición no abre el área técnica', () => {
    expect(checkKey('tecnico', 'coco', undefined)).toBe(false);
    expect(checkKey('edicion', 'cocos', undefined)).toBe(false);
    expect(keyHash('tecnico', 'x')).not.toBe(keyHash('edicion', 'x'));
  });

  it('da igual mayúsculas, tildes y espacios', () => {
    expect(normalizeKey('  Có Cos ')).toBe('cocos');
    expect(checkKey('tecnico', ' COCOS ', undefined)).toBe(true);
    expect(checkKey('edicion', 'Cóco', undefined)).toBe(true);
  });

  it('vacía nunca vale', () => {
    expect(checkKey('tecnico', '   ', undefined)).toBe(false);
  });

  it('la configuración remota cambia la llave sin publicar versión', () => {
    const nueva = keyHash('tecnico', 'tarima');
    expect(expectedHash('tecnico', nueva)).toBe(nueva);
    expect(checkKey('tecnico', 'tarima', nueva)).toBe(true);
    expect(checkKey('tecnico', 'cocos', nueva)).toBe(false);
    // Sin huella en la configuración, la de serie.
    expect(expectedHash('tecnico', '')).toBe(keyHash('tecnico', 'cocos'));
  });
});
