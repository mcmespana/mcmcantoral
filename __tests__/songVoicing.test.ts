import {
  capoLabel,
  keyName,
  resolveVoicing,
  rowVoicing,
  semisLabel,
  usesCapo,
  voicingTokens,
  wrapSemis,
} from '@/utils/songVoicing';

const base = { transpose: 0, capo: 5 }; // SOL C/5 → suena DO

describe('resolveVoicing', () => {
  it('la guitarra (o quien no dice instrumento) ve «para todos»', () => {
    expect(resolveVoicing(base, null, { inst: ['guitarra'] })).toMatchObject({
      transpose: 0,
      capo: 5,
      source: 'todos',
      mismatch: false,
    });
    expect(resolveVoicing(base, null, { inst: [] }).source).toBe('todos');
  });

  it('quien no usa cejilla ve el tono real: SOL C/5 → DO', () => {
    const v = resolveVoicing(base, null, { inst: ['cuerda'] });
    expect(v).toMatchObject({ transpose: 5, capo: 0, source: 'real' });
    expect(keyName('G', v.transpose)).toBe('DO');
  });

  it('«La uso» y «Tono real» mandan sobre lo automático', () => {
    expect(usesCapo({ inst: ['teclado'], capoMode: 'capo' })).toBe(true);
    expect(usesCapo({ inst: ['guitarra'], capoMode: 'real' })).toBe(false);
  });

  it('un instrumento que transporta suma lo suyo (Si♭ +2)', () => {
    const v = resolveVoicing(base, null, { inst: ['viento'], shift: 2 });
    expect(v).toMatchObject({ transpose: -5, capo: 0, shift: 2 });
    expect(keyName('G', v.transpose)).toBe('RE');
  });

  it('la parte de tu instrumento manda; si suena igual, sin aviso', () => {
    const v = resolveVoicing(
      base,
      { teclado: { transpose: 5, capo: 0 } },
      { inst: ['teclado'] },
    );
    expect(v).toMatchObject({ source: 'part', inst: 'teclado', shift: 0 });
    expect(v.mismatch).toBe(false);
  });

  it('la trompeta en Si♭ suma lo suyo también encima de la parte de viento', () => {
    // La parte va en lo que suena (DO): la trompeta lee RE.
    const v = resolveVoicing(
      base,
      { viento: { transpose: 5, capo: 0 } },
      { inst: ['viento'], shift: 2 },
    );
    expect(v).toMatchObject({ source: 'part', transpose: -5, shift: 2 });
    expect(keyName('G', v.transpose)).toBe('RE');
    expect(v.mismatch).toBe(false);
  });

  it('una parte que suena en otro tono avisa (violín en RE, canción en DO)', () => {
    const v = resolveVoicing(
      base,
      { cuerda: { transpose: 7, capo: 0 } },
      { inst: ['cuerda'] },
    );
    expect(v.mismatch).toBe(true);
  });

  it('la parte de otro instrumento no te afecta', () => {
    const v = resolveVoicing(
      base,
      { teclado: { transpose: 5, capo: 0 } },
      { inst: ['guitarra'] },
    );
    expect(v.source).toBe('todos');
  });
});

describe('cómo se escribe', () => {
  it('tonos en español y en mayúsculas', () => {
    expect(keyName('G', 0)).toBe('SOL');
    expect(keyName('Am', 0)).toBe('LAm');
    expect(keyName('A', 1)).toBe('SI♭');
    expect(keyName('F', 1)).toBe('FA#');
    expect(keyName('Do', 2)).toBe('RE');
    expect(keyName('Am', 0, 'EN')).toBe('Am');
    expect(keyName('', 3)).toBe('');
  });

  it('cejilla corta y semitonos con el menos de verdad', () => {
    expect(capoLabel(3)).toBe('C/3');
    expect(capoLabel(0)).toBe('');
    expect(semisLabel(5)).toBe('+5');
    expect(semisLabel(-1)).toBe('−1');
    expect(wrapSemis(7)).toBe(-5);
    expect(wrapSemis(-7)).toBe(5);
  });
});

describe('voicingTokens', () => {
  it('lo de siempre, sin colores', () => {
    const b = { transpose: 0, capo: 3 };
    const view = resolveVoicing(b, null, { inst: [] });
    expect(voicingTokens({ key: 'G', songCapo: 3, base: b, view })).toEqual([
      { text: 'SOL', tone: 'plain' },
      { text: 'C/3', tone: 'plain' },
    ]);
  });

  it('cambiado para todos: tono y cejilla de otro color, semitonos aparte', () => {
    const b = { transpose: 2, capo: 2 };
    const view = resolveVoicing(b, null, { inst: [] });
    expect(voicingTokens({ key: 'G', songCapo: 3, base: b, view })).toEqual([
      { text: 'LA', tone: 'changed' },
      { text: 'C/2', tone: 'changed' },
      { text: '+2', tone: 'semis' },
    ]);
  });

  it('lo tuyo (tono real, parte) va marcado como tuyo, y el ⚠ al final', () => {
    const view = resolveVoicing(
      base,
      { cuerda: { transpose: 7, capo: 0 } },
      { inst: ['cuerda'] },
    );
    expect(voicingTokens({ key: 'G', songCapo: 5, base, view })).toEqual([
      { text: 'RE', tone: 'mine' },
      { text: '⚠', tone: 'warn' },
    ]);
  });
});

describe('rowVoicing', () => {
  it('la fila de un violín: el tono real, marcado como suyo', () => {
    const r = rowVoicing({
      key: 'G',
      songCapo: 5,
      prefs: { inst: ['cuerda'] },
    });
    expect(r?.tokens).toEqual([{ text: 'DO', tone: 'mine' }]);
    expect(r?.label).toMatch(/tono real/);
  });

  it('la cejilla cambiada en el ensayo (3 → 2) se ve cambiada', () => {
    const r = rowVoicing({
      key: 'G',
      songCapo: 3,
      capoOverride: 2,
      prefs: { inst: ['guitarra'] },
    });
    expect(r?.tokens).toEqual([
      { text: 'SOL', tone: 'plain' },
      { text: 'C/2', tone: 'changed' },
    ]);
  });

  it('sin tono ni cambios, nada', () => {
    expect(rowVoicing({ prefs: { inst: [] } })).toBeUndefined();
  });
});
