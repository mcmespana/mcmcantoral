import {
  activeBlock,
  lyricBlocks,
  lyricSlides,
  type LyricBlock,
} from '@/utils/publicLyrics';
import { garland, snowflakes } from '@/utils/publicFx';
import { sectionsForCue } from '@/utils/liveSections';

const CHO = `{title: Feliz Navidad}
{key: G}

{c: Intro}
[G] [C] [D]

[G]Feliz Navi[C]dad, próspero [D]año y felici[G]dad
Rock & [C]roll <i>segunda</i> voz

{soc}
I wanna [G]wish you a merry [C]Christmas
from the [D]bottom of my [G]heart
{eoc}

{start_of_abc: Trompeta}
X:1
K:G
GABc|
{end_of_abc}

[G]Otra es[C]trofa
`;

describe('lyricBlocks: la letra para el público', () => {
  const blocks = lyricBlocks(CHO);

  it('quita acordes, marcado y escapes y deja solo la letra', () => {
    const all = blocks.flatMap((b) => b.lines);
    expect(all).toContain('Feliz Navidad, próspero año y felicidad');
    expect(all).toContain('Rock & roll segunda voz');
    expect(all.join(' ')).not.toMatch(/\[|\]|<|&amp;|X:1|GABc/);
  });

  it('no saca las secciones sin letra (intro, partituras)', () => {
    expect(blocks.some((b) => b.lines.join('').trim() === '')).toBe(false);
    expect(blocks.map((b) => b.lines.join(' ')).join(' ')).not.toMatch(
      /Trompeta/,
    );
  });

  it('marca el estribillo y usa los índices de buildSheet (los del maestro)', () => {
    const chorus = blocks.find((b) => b.kind === 'chorus');
    expect(chorus?.label).toBe('Estribillo');
    const cue = sectionsForCue(CHO).find((c) => c.label === 'Estribillo');
    expect(cue).toBeDefined();
    expect(activeBlock(blocks, cue!.index)).toBe(blocks.indexOf(chorus!));
  });

  it('sin sección marcada (o una sin letra), no resalta nada', () => {
    expect(activeBlock(blocks, null)).toBe(-1);
    expect(activeBlock(blocks, -1)).toBe(-1);
    expect(activeBlock(blocks, 999)).toBe(-1);
  });

  it('no revienta sin letra o con ChordPro roto', () => {
    expect(lyricBlocks(null)).toEqual([]);
    expect(lyricBlocks('   ')).toEqual([]);
    expect(() => lyricBlocks('{title: x\n[G')).not.toThrow();
  });
});

describe('lyricSlides: diapositivas para el futuro 16:9', () => {
  const block = (n: number): LyricBlock => ({
    index: 3,
    kind: 'verse',
    label: 'Estrofa 1',
    lines: Array.from({ length: n }, (_, i) => `línea ${i + 1}`),
  });

  it('reparte a partes iguales: 5 con máximo 4 → 3 + 2', () => {
    const s = lyricSlides([block(5)], 4);
    expect(s.map((x) => x.lines.length)).toEqual([3, 2]);
    expect(s.map((x) => `${x.part}/${x.parts}`)).toEqual(['1/2', '2/2']);
    expect(s.every((x) => x.section === 3)).toBe(true);
  });

  it('un bloque que cabe es una sola diapositiva y no pierde líneas', () => {
    expect(lyricSlides([block(4)], 4)).toHaveLength(1);
    const s = lyricSlides([block(9), block(2)], 4);
    expect(s.flatMap((x) => x.lines)).toHaveLength(11);
  });
});

describe('nieve y guirnalda', () => {
  it('son deterministas (el HTML exportado y la app coinciden)', () => {
    expect(snowflakes(10)).toEqual(snowflakes(10));
    expect(garland(800, 5)).toEqual(garland(800, 5));
  });

  it('los copos caen dentro de la pantalla y ya están nevando al abrir', () => {
    for (const f of snowflakes(60)) {
      expect(f.left).toBeGreaterThanOrEqual(0);
      expect(f.left).toBeLessThanOrEqual(100);
      expect(f.delay).toBeLessThanOrEqual(0);
      expect(f.fall).toBeGreaterThan(0);
    }
  });

  it('más ancho, más bombillas, siempre dentro y con colores de la paleta', () => {
    const small = garland(320, 5).bulbs;
    const big = garland(1600, 5).bulbs;
    expect(big.length).toBeGreaterThan(small.length);
    for (const b of big) {
      expect(b.x).toBeGreaterThan(0);
      expect(b.x).toBeLessThan(100);
      expect(b.color).toBeLessThan(5);
      expect(b.sag).toBeGreaterThanOrEqual(0);
      expect(b.sag).toBeLessThanOrEqual(1);
    }
  });
});
