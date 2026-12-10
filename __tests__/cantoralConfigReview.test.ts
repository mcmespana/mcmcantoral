/**
 * Modo revisión de tiendas: `songs/cantoralConfig/data.review` (MCM Panel).
 * Solo cuenta si viene `enabled: true` con una etiqueta; todo lo demás es
 * «apagado» (se ve el cantoral entero).
 */
import { effectiveMode, parseCantoralConfig } from '@/utils/cantoralConfig';

describe('parseCantoralConfig · review', () => {
  it('apagado por defecto', () => {
    expect(parseCantoralConfig({}).reviewTag).toBeUndefined();
  });

  it('encendido con etiqueta → slug', () => {
    expect(
      parseCantoralConfig({ review: { enabled: true, tag: 'Consolación' } })
        .reviewTag,
    ).toBe('consolacion');
  });

  it('enabled false, sin etiqueta o forma rara → apagado', () => {
    for (const review of [
      { enabled: false, tag: 'consolacion' },
      { enabled: true },
      { enabled: 'true', tag: 'consolacion' },
      'consolacion',
      true,
    ]) {
      expect(parseCantoralConfig({ review }).reviewTag).toBeUndefined();
    }
  });
});

describe('effectiveMode · review', () => {
  it('la revisión apaga el modo Navidad', () => {
    const config = parseCantoralConfig({
      mode: 'navidad',
      review: { enabled: true, tag: 'consolacion' },
    });
    expect(effectiveMode(config, '2026-12-19')).toBe('normal');
    expect(
      effectiveMode(parseCantoralConfig({ mode: 'navidad' }), '2026-12-19'),
    ).toBe('navidad');
  });
});
