import { consoleParts, consolePartText } from '@/utils/liveConsoleParts';

describe('consoleParts', () => {
  it('sin partes ni marcas no sale nada', () => {
    expect(consoleParts({ key: 'G' })).toEqual([]);
  });

  it('cada parte con su tono, quién la sigue y el ⚠ si suena distinto', () => {
    const rows = consoleParts({
      key: 'G',
      songCapo: 5,
      // Todos: SOL con cejilla 5 → suena DO.
      parts: {
        teclado: { transpose: 5, capo: 0 }, // DO: suena igual
        viento: { transpose: 7, capo: 0 }, // RE: no cuadra
      },
      byInstrument: { teclado: 2 },
    });
    expect(rows.map((r) => [r.inst, r.voicing, r.mismatch])).toEqual([
      ['teclado', 'DO', false],
      ['viento', 'RE', true],
    ]);
    expect(rows[0].mark).toBe('🎹');
    expect(consolePartText(rows[0])).toBe('DO · 2 siguen');
  });

  it('las marcas de la canción también cuentan, en el orden de siempre', () => {
    const rows = consoleParts({
      key: 'D',
      parts: { guitarra: { transpose: -2, capo: 2 } },
      leads: { intro: ['cuerda'], solo: ['guitarra'], outro: ['cuerda'] },
      byInstrument: { cuerda: 1 },
    });
    expect(rows.map((r) => r.inst)).toEqual(['guitarra', 'cuerda']);
    expect(consolePartText(rows[0])).toBe('DO · C/2 · solo');
    expect(rows[0].mismatch).toBe(false);
    expect(consolePartText(rows[1])).toBe('empieza · cierra · 1 sigue');
  });

  it('respeta la notación y el «para todos» cambiado', () => {
    const rows = consoleParts({
      key: 'C',
      transpose: 2,
      parts: { teclado: { transpose: 2, capo: 0 } },
      notation: 'EN',
    });
    expect(rows[0].voicing).toBe('D');
    expect(rows[0].mismatch).toBe(false);
  });

  it('la partitura de un instrumento también sale', () => {
    const rows = consoleParts({ key: 'G', scores: ['cuerda'] });
    expect(rows.map((r) => [r.inst, consolePartText(r)])).toEqual([
      ['cuerda', 'partitura'],
    ]);
  });
});
