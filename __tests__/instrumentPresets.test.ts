import {
  MIS_INSTRUMENTOS,
  PRESETS,
  applyPreset,
  CAPO_INSTRUMENTOS,
  canChooseCapo,
  capoLock,
  currentInstrument,
} from '@/utils/instrumentPresets';
import { resolveVoicing } from '@/utils/songVoicing';

/** SOL con cejilla en el 5 (suena DO). */
const SOL_C5 = { transpose: 0, capo: 5 };
const seen = (id: (typeof MIS_INSTRUMENTOS)[number]) => {
  const { prefs } = applyPreset(id);
  return resolveVoicing(SOL_C5, null, prefs);
};

describe('instrumentPresets', () => {
  it('el bajo no lleva el emoji de la guitarra (design.md §4)', () => {
    expect(PRESETS.bajo.mark).not.toBe(PRESETS.guitarra.mark);
  });

  it('voz y batería: sin acordes', () => {
    expect(applyPreset('voz').chordsVisible).toBe(false);
    expect(applyPreset('bateria').chordsVisible).toBe(false);
    expect(applyPreset('guitarra').chordsVisible).toBe(true);
  });

  it('guitarra y teclado ven la cejilla; bajo y violín, el tono real', () => {
    expect(seen('guitarra')).toMatchObject({ transpose: 0, capo: 5 });
    expect(seen('teclado')).toMatchObject({ transpose: 0, capo: 5 });
    expect(seen('bajo')).toMatchObject({ transpose: 5, capo: 0 });
    expect(seen('violin')).toMatchObject({ transpose: 5, capo: 0 });
  });

  it('los vientos que transportan, ya transportados y sin cejilla', () => {
    // Suena DO: la trompeta (Si♭) lee RE (+2), el saxo alto (Mi♭) LA (−3).
    expect(seen('trompeta')).toMatchObject({ transpose: -5, capo: 0 });
    expect(seen('saxoAlto')).toMatchObject({ transpose: 2, capo: 0 });
    expect(seen('flauta')).toMatchObject({ transpose: 5, capo: 0 });
  });

  it('cada instrumento cae en el de directo que toca', () => {
    expect(applyPreset('trompeta').prefs.inst).toEqual(['viento']);
    expect(applyPreset('violin').prefs.inst).toEqual(['cuerda']);
    expect(applyPreset('bateria').prefs.inst).toEqual(['percusion']);
    for (const id of MIS_INSTRUMENTOS) {
      expect(currentInstrument(applyPreset(id).prefs)).toBe(id);
    }
  });

  it('lo de antes (solo `inst`) se entiende', () => {
    expect(currentInstrument({ inst: [] })).toBeNull();
    expect(currentInstrument({ inst: ['voz', 'guitarra'] })).toBe('guitarra');
    expect(currentInstrument({ inst: ['viento'], shift: -3 })).toBe('saxoAlto');
    expect(currentInstrument({ inst: ['cuerda'] })).toBe('violin');
  });

  it('solo guitarra, teclado y bajo eligen cejilla', () => {
    const choosers = MIS_INSTRUMENTOS.filter((i) => PRESETS[i].capoChoice);
    expect(choosers).toEqual(['guitarra', 'teclado', 'bajo']);
    expect(canChooseCapo({ inst: [] })).toBe(true);
    expect(canChooseCapo(applyPreset('trompeta').prefs)).toBe(false);
  });
});

describe('capoLock: a quién no se le puede poner cejilla', () => {
  const prefs = (instrument: string, shift = 0) =>
    ({ inst: [], instrument, shift }) as unknown as Parameters<
      typeof capoLock
    >[1];

  it('la de «Todos» (las guitarras) siempre se puede cambiar', () => {
    expect(capoLock('todos', prefs('trompeta', 2))).toBeNull();
  });

  it('guitarra, teclado y bajo sí; viento, cuerda, voz y percusión no', () => {
    expect(CAPO_INSTRUMENTOS).toEqual(['guitarra', 'teclado', 'bajo']);
    expect(capoLock('guitarra', prefs('voz'))).toBeNull();
    expect(capoLock('bajo', prefs('voz'))).toBeNull();
    expect(capoLock('viento', prefs('guitarra'))).toBe(
      'El viento no lleva cejilla: se le cambia el tono.',
    );
    expect(capoLock('cuerda', prefs('guitarra'))).toMatch(
      /^La cuerda no lleva/,
    );
    expect(capoLock('voz', prefs('guitarra'))).not.toBeNull();
    expect(capoLock('percusion', prefs('guitarra'))).not.toBeNull();
  });

  it('sin «¿Para quién?», manda tu instrumento', () => {
    expect(capoLock(null, prefs('guitarra'))).toBeNull();
    expect(capoLock(null, prefs('teclado'))).toBeNull();
    expect(capoLock(null, prefs('bajo'))).toBeNull();
    expect(capoLock(null, prefs('trompeta', 2))).toBe(
      'Trompeta: sin cejilla, ves el tono real ya transportado para tu trompeta en Si♭. Si hace falta, cambia el tono.',
    );
    expect(capoLock(null, prefs('violin'))).toBe(
      'Violín: sin cejilla, ves el tono real. Si hace falta, cambia el tono.',
    );
    expect(capoLock(null, { inst: [] })).toBeNull();
  });
});
