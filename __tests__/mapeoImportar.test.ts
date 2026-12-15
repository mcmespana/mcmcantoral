/**
 * Importar el mapeo de direcciones (`services/mapeo/importar.ts`) con el
 * documento de verdad: «2026 - Mapeo Edificio Hucha» en Markdown.
 */
import {
  campoDeCabecera,
  formatoDe,
  idGoogleDoc,
  leerMapeo,
  limpiarCelda,
  tituloDeFichero,
} from '@/services/mapeo/importar';
import { HUCHA_2026_MD } from '@/services/mapeo/hucha2026';

describe('el mapeo de Edificio Hucha 2026 (Markdown de Google Docs)', () => {
  const b = leerMapeo(HUCHA_2026_MD);
  const porSec = (t: string) => {
    const s = b.secciones.find((x) => x.t.includes(t));
    return b.canales.filter((c) => c.s === s?.id);
  };

  it('saca las siete secciones con su tipo y su banco', () => {
    expect(b.avisos).toEqual([]);
    expect(b.secciones.map((s) => [s.t, s.k, s.banco ?? ''])).toEqual([
      ['Entradas → Banco F', 'entradas', 'F'],
      ['DCA', 'tabla', ''],
      ['Mute Groups', 'tabla', ''],
      ['Assign', 'tabla', ''],
      ['Assign Encoders', 'tabla', ''],
      ['Entradas/Faders/Strip Assign → Banco E', 'entradas', 'E'],
      ['Salidas/Envíos', 'salidas', ''],
    ]);
  });

  it('lee cada canal en su campo, sin escapes de Markdown', () => {
    const f = porSec('Banco F');
    expect(f).toHaveLength(24);
    expect(f[1]).toMatchObject({
      n: '2',
      origen: 'Unidireccional 2 (Chica 2)',
      destino: 'QU-PAC',
      manguera: 'D2',
      mesa: 'IP22',
      medio: 'Shure Beta',
      dca: '5 y 6',
    });
    // «Mesa \#1» y «\-»: sin barras, y el guion es «no aplica».
    expect(f[0].destino).toBe('Mesa #1');
    expect(f[0].manguera).toBeUndefined();
    expect(f[16].medio).toBe('Jack + Caja Inyección (latiguillo) o Inal 4');
  });

  it('las filas en blanco separan bloques y las vacías quedan libres', () => {
    const f = porSec('Banco F');
    expect(f.map((c) => c.b)).toEqual([
      0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5,
    ]);
    expect(f[10]).toMatchObject({ n: '11', origen: '' });
  });

  it('las tablas de la mesa se guardan tal cual, con su cabecera', () => {
    const dca = b.secciones.find((s) => s.t === 'DCA');
    expect(dca?.cols).toEqual(['DCA', 'Nº', 'Boton']);
    expect(porSec('DCA')[4].vals).toEqual(['Unis', '5', '13']);
    expect(porSec('Assign').map((c) => c.origen)).toEqual([
      'Rec Ready',
      'Rec Play',
      'Rec Stop',
      'Clear PAFL',
    ]);
  });

  it('las salidas: el canal de mesa y el de la caja en su sitio', () => {
    const s = porSec('Salidas');
    expect(s).toHaveLength(11);
    expect(s[0]).toMatchObject({
      origen: 'MTX1 L',
      destino: 'Altavoces YMH',
      mesa: 'OUT DIG 3',
      manguera: 'QU-PAC OUT 3',
      medio: 'Canon',
    });
  });
});

describe('otros formatos', () => {
  it('texto copiado de una tabla de Docs (tabuladores), con título y bloques', () => {
    const b = leerMapeo(
      [
        'Entradas → Banco A',
        '#\tOrigen\tDestino\tCanal Manguera\tCanal Mesa\tMedio\tDCA\tPie',
        '1\tVoz 1 (Ana)\tStagebox\tS1\tIP1\tSM58\t5\tJirafa',
        '2\tVoz 2\tStagebox\tS2\tIP2\tSM58\t5\t',
        '',
        '3\tPiano\tMesa\t\tIP3\tDI\t3\t',
      ].join('\n'),
    );
    expect(b.secciones[0]).toMatchObject({ k: 'entradas', banco: 'A' });
    expect(b.canales.map((c) => c.b)).toEqual([0, 0, 1]);
    // La columna nueva («Pie») no se pierde.
    expect(b.canales[0].extra).toEqual({ Pie: 'Jirafa' });
  });

  it('CSV con punto y coma', () => {
    const b = leerMapeo('Origen;Destino;Canal Mesa;Medio\nVoz;Mesa;IP1;SM58');
    expect(formatoDe('a;b')).toBe('csv');
    expect(b.secciones[0].k).toBe('salidas');
    expect(b.canales[0]).toMatchObject({ origen: 'Voz', mesa: 'IP1' });
  });

  it('HTML exportado de Google Docs', () => {
    const b = leerMapeo(
      '<h1>Mapeo Prueba</h1><p>Entradas → Banco F</p><table><tr><td>#</td><td>Origen</td><td>Canal Mesa</td></tr><tr><td>1</td><td><b>Voz</b></td><td>IP1</td></tr></table>',
    );
    expect(b.titulo).toBe('Mapeo Prueba');
    expect(b.secciones[0]).toMatchObject({
      t: 'Entradas → Banco F',
      k: 'entradas',
      banco: 'F',
    });
    expect(b.canales[0]).toMatchObject({ n: '1', origen: 'Voz', mesa: 'IP1' });
  });

  it('sin tablas, lo dice', () => {
    expect(leerMapeo('hola').avisos[0]).toMatch(/ninguna tabla/);
  });
});

describe('piezas', () => {
  it('cabeceras conocidas', () => {
    expect(campoDeCabecera('\\#')).toBe(null);
    expect(campoDeCabecera('#')).toBe('n');
    expect(campoDeCabecera('Canal Manguera')).toBe('manguera');
    expect(campoDeCabecera('Canal Mesa')).toBe('mesa');
    expect(campoDeCabecera('Descripción')).toBe(null);
    expect(campoDeCabecera('Nº')).toBe('n');
  });
  it('celdas', () => {
    expect(limpiarCelda(' **Mesa \\#1** ')).toBe('Mesa #1');
    expect(limpiarCelda('\\-')).toBe('');
    expect(limpiarCelda('Jack \\+ Caja')).toBe('Jack + Caja');
  });
  it('títulos de fichero y enlaces de Docs', () => {
    expect(tituloDeFichero('2026 - Mapeo Edificio Hucha.md')).toBe(
      'Mapeo Edificio Hucha 2026',
    );
    expect(
      idGoogleDoc(
        'https://docs.google.com/document/d/1xdPxJlfMaKuTRuzuydN6JY2hU1pIbZEQNUdmIe1XDi0/edit?tab=t.0',
      ),
    ).toBe('1xdPxJlfMaKuTRuzuydN6JY2hU1pIbZEQNUdmIe1XDi0');
    expect(idGoogleDoc('https://example.com')).toBeUndefined();
  });
});
