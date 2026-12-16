import {
  abcBlocks,
  abcFolded,
  abcOwnScores,
  abcInstrument,
  abcInstruments,
  abcScoreKeys,
  abcViewerHtml,
  prepareAbcHtml,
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
    expect(html).toContain('window.__abcTr=2;');
    expect(html).toContain('visualTranspose:window.__abcTr');
    // Sin `shift`, sin botones de tono.
    expect(html).not.toContain('id="tdn"');
  });

  it('con shift: −½ / tono / +½ junto a ▶ y el tono con el cambio', () => {
    const html = abcViewerHtml({
      abc: 'K:G\nd|]',
      tr: 5,
      shift: 2,
      colors: { bg: '#000', text: '#fff', chord: '#fa0' },
      abcjs: '/*abcjs*/',
    });
    expect(html).toContain('id="tdn"');
    expect(html).toContain('id="tup"');
    // 5 + 2 = 7 → −5 (entre −6 y +5).
    expect(html).toContain(
      'window.__abcBase=5;window.__abcShift=2;window.__abcTr=-5;',
    );
  });
});

describe('partituras a tu gusto (10/12/2026)', () => {
  const b = abcBlocks(
    CHO + '\n{start_of_abc: Violín · Intro}\nX:1\nK:G\nB|]\n{end_of_abc}',
  );

  it('cada partitura se recuerda por su etiqueta (y la repetida, aparte)', () => {
    expect(abcScoreKeys(b)).toEqual([
      'violín · intro',
      'trompeta · puente',
      '#2',
      'violín · intro#1',
    ]);
  });

  it('lo elegido a mano manda sobre el instrumento', () => {
    // Violín: la de trompeta plegada…
    expect(abcFolded(b, ['cuerda'])).toEqual([1]);
    // …salvo que la haya desplegado; y el outro del violín, plegado a mano.
    expect(
      abcFolded(b, ['cuerda'], {
        'trompeta · puente': false,
        'violín · intro#1': true,
      }),
    ).toEqual([3]);
    // Varios instrumentos a la vez: las dos, abiertas.
    expect(abcFolded(b, ['cuerda', 'viento'])).toEqual([]);
  });

  it('las tuyas: las que de serie salen abiertas', () => {
    const b = abcBlocks(
      '{soa: Violín}\nd|]\n{eoa}\n{soa: Trompeta}\nd|]\n{eoa}\n{soa}\nd|]\n{eoa}',
    );
    expect(abcOwnScores(b, ['cuerda'])).toEqual([0, 2]);
    expect(abcOwnScores(b, [])).toEqual([2]);
  });

  it('el HTML sale ya plegado y con los botones en la cabecera', () => {
    const html =
      '<html><head><style>x</style></head><body>' +
      '<div class="abc" data-abc="a"></div><div class="abc" data-abc="b"></div>' +
      '</body></html>';
    const out = prepareAbcHtml(html, [1]);
    expect(out).toContain(
      '<div class="abc" data-abc="a"></div><div class="abc abc-folded" data-abc="b">',
    );
    const head = out.slice(0, out.indexOf('</head>'));
    expect(head).toContain('<style id="abc-fold-style">');
    expect(head).toContain('window.__abcDecorate');
    // Las tuyas, marcadas para los botones grandes.
    expect(prepareAbcHtml(html, [1], [0, 1])).toContain(
      '<div class="abc abc-own" data-abc="a"></div><div class="abc abc-folded abc-own" data-abc="b">',
    );
    // Sin partituras, tal cual.
    const plain = '<html><head></head><body>Hola</body></html>';
    expect(prepareAbcHtml(plain, [])).toBe(plain);
  });

  it('lo transportado en este aparato va sumado en su data-tr', () => {
    const html =
      '<div class="abc" data-abc="a" data-label="Trompeta" data-tr="3"></div>' +
      '<div class="abc" data-abc="b"></div>' +
      '<div class="abc" data-abc="c" data-tr="-2"></div>';
    const out = prepareAbcHtml(html, [], [], [-3, 2, 2]);
    // 3 − 3 = 0: sin data-tr, y la etiqueta dice el cambio (`data-sh`).
    expect(out).toContain(
      '<div class="abc" data-abc="a" data-label="Trompeta" data-sh="-3"></div>',
    );
    expect(out).toContain(
      '<div class="abc" data-abc="b" data-tr="2" data-sh="2">',
    );
    expect(out).toContain('<div class="abc" data-abc="c" data-sh="2">');
    // Sin cambios, el data-tr de la hoja tal cual.
    expect(prepareAbcHtml(html, [])).toContain(
      '<div class="abc" data-abc="a" data-label="Trompeta" data-tr="3">',
    );
  });

  it('el vistazo de la lupa: solo el pentagrama, sin «Escuchar»', () => {
    const base = {
      abc: 'K:G\nd|]',
      tr: 0,
      colors: { bg: '#fff', text: '#000', chord: '#c00' },
      abcjs: '',
    };
    expect(abcViewerHtml(base)).toContain('id="play"');
    const peek = abcViewerHtml({ ...base, listen: false });
    expect(peek).not.toContain('id="play"');
    expect(peek).not.toContain('Escuchar');
    expect(peek).toContain('renderAbc');
  });
});
