import {
  FORMATOS,
  formatoDe,
  pegatinasHtml,
  porHoja,
  qrSvg,
} from '@/services/inventario/pegatinas';
import type { Pegatina } from '@/services/inventario';

const many = (n: number): Pegatina[] =>
  Array.from({ length: n }, (_, i) => ({
    code: `MCM-${String(i + 1).padStart(4, '0')}`,
    title: `Shure SM58 #${i + 1}`,
  }));

const count = (s: string, needle: string) => s.split(needle).length - 1;

describe('pegatinas QR', () => {
  it('una página por hoja llena y un QR por pegatina', async () => {
    const grande = formatoDe('grande');
    expect(porHoja(grande)).toBe(24);
    const html = await pegatinasHtml(many(30), 'grande');
    expect(count(html, '<svg')).toBe(30);
    expect(count(html, '<section class="page"')).toBe(2);
    expect(html).toContain('MCM-0030');
    expect(html).toContain('@page { size: A4; margin: 0; }');
  });

  it('el formato pequeño mete 65 en una hoja', async () => {
    const html = await pegatinasHtml(many(65), 'pequena');
    expect(count(html, '<section class="page"')).toBe(1);
    expect(count(html, '<svg')).toBe(65);
  });

  it('escapa el texto y pinta la cinta de la zona', async () => {
    const html = await pegatinasHtml(
      [
        {
          code: 'A<1>',
          title: '<script>alert(1)</script>',
          sub: 'Flight & case',
          color: 'rojo',
        },
      ],
      'grande',
    );
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('A&lt;1&gt;');
    expect(html).toContain('Flight &amp; case');
    expect(html).toContain('class="dot"');
  });

  it('las hojas caben en un A4', () => {
    for (const f of FORMATOS) {
      expect(f.left + (f.cols - 1) * f.pitchX + f.w).toBeLessThanOrEqual(210);
      expect(f.top + (f.rows - 1) * f.pitchY + f.h).toBeLessThanOrEqual(297);
    }
  });

  it('el QR es un SVG cuadrado con módulos', () => {
    const svg = qrSvg('MCM-0001');
    expect(svg).toMatch(/viewBox="0 0 (\d+) \1"/);
    expect(svg).toContain('h1v1h-1z');
  });
});
