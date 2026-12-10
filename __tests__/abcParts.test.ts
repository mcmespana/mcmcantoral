import {
  abcBlocks,
  abcFolded,
  abcInstrument,
  abcInstruments,
  abcViewerHtml,
} from '@/utils/abcParts';
import { leadsFromSong } from '@/utils/songLeads';

const CHO = [
  '{title: Hoy}',
  '{key: G}',
  '{start_of_abc: Violín · Intro}',
  'X:1',
  'K:G',
  'd2 dB|]',
  '{end_of_abc}',
  '[G]Hoy es Navidad',
  '{start_of_abc: Trompeta · Puente}',
  'X:1',
  'K:G',
  'gfe|]',
  '{end_of_abc}',
  '{start_of_abc}',
  'X:1',
  'K:C',
  'C|]',
  '{end_of_abc}',
].join('\n');

describe('abcParts', () => {
  it('lee los bloques en orden con su instrumento', () => {
    const b = abcBlocks(CHO);
    expect(b.map((x) => [x.label, x.inst])).toEqual([
      ['Violín · Intro', 'cuerda'],
      ['Trompeta · Puente', 'viento'],
      ['', null],
    ]);
    expect(b[0].abc).toBe('X:1\nK:G\nd2 dB|]');
    expect(abcInstruments(CHO)).toEqual(['cuerda', 'viento']);
  });

  it('reconoce instrumentos y voces en la etiqueta', () => {
    expect(abcInstrument('Piano · Final')).toBe('teclado');
    expect(abcInstrument('Voz · Toda la canción')).toBe('voz');
    expect(abcInstrument('Melodía')).toBeNull();
  });

  it('pliega las de otros instrumentos; sin instrumento dicho, las de instrumento', () => {
    const b = abcBlocks(CHO);
    // Sin elegir instrumento: plegadas las de instrumento (la voz no).
    expect(abcFolded(b, [])).toEqual([0, 1]);
    expect(abcFolded(b, ['cuerda'])).toEqual([1]);
    // Quien canta: las de los instrumentos, plegadas; la sin dueño, no.
    expect(abcFolded(b, ['voz'])).toEqual([0, 1]);
  });

  it('la etiqueta de una partitura antes de la letra es «empieza»', () => {
    expect(leadsFromSong(CHO).intro).toEqual(['cuerda']);
  });

  it('el visor lleva el ABC y el transporte', () => {
    const html = abcViewerHtml({
      abc: 'K:G\nd|]',
      tr: 2,
      colors: { bg: '#000', text: '#fff', chord: '#fa0' },
      abcjs: '/*abcjs*/',
    });
    expect(html).toContain(JSON.stringify('X:1\nK:G\nd|]'));
    expect(html).toContain('visualTranspose:2');
  });
});
