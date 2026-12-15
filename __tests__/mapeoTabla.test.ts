/** La vista de tabla (`services/mapeo/tabla.ts`): como el documento. */
import { leerMapeo } from '@/services/mapeo/importar';
import { HUCHA_2026_MD } from '@/services/mapeo/hucha2026';
import { celda, columnas, conCelda } from '@/services/mapeo/tabla';
import { filaNueva, type Seccion } from '@/services/mapeo/model';

const b = leerMapeo(HUCHA_2026_MD);
const entradas = b.secciones.find((s) => s.k === 'entradas') as Seccion;

it('las columnas son las del documento, en su orden y con su nombre', () => {
  expect(entradas.cols?.length).toBeGreaterThan(3);
  const cols = columnas(entradas, b.canales);
  expect(cols.map((c) => c.label)).toEqual(
    entradas.cols?.filter((h, i, a) => {
      // Dos cabeceras que van al mismo campo salen una vez.
      return a.indexOf(h) === i;
    }),
  );
  const f2 = b.canales.find((c) => c.s === entradas.id && c.n === '2');
  expect(f2).toBeDefined();
  const colMesa = cols.find((c) => c.campo === 'mesa');
  expect(colMesa && f2 && celda(f2, colMesa)).toBe('IP22');
});

it('sin cabecera guardada: las conocidas que se usan y luego las nuevas', () => {
  const s: Seccion = { ...entradas, cols: undefined };
  const c0 = b.canales.find((c) => c.s === s.id) ?? b.canales[0];
  const conExtra = [{ ...c0, extra: { Color: 'rojo' } }];
  const cols = columnas(s, conExtra);
  expect(cols[0].campo).toBe('n');
  expect(cols.at(-1)).toMatchObject({ label: 'Color', extra: 'Color' });
});

it('cambiar una celda: campo, columna nueva y tabla suelta', () => {
  const c = { id: 'a', s: 's1', o: 1, b: 0, origen: 'Bajo', mesa: '#21' };
  const mesa = { key: 'mesa', label: 'Canal mesa', campo: 'mesa' as const };
  expect(conCelda(c, mesa, ' IP21 ').mesa).toBe('IP21');
  expect(conCelda(c, mesa, '').mesa).toBeUndefined();
  const x = { key: 'x:Color', label: 'Color', extra: 'Color' };
  const con = conCelda(c, x, 'azul');
  expect(con.extra).toEqual({ Color: 'azul' });
  expect(conCelda(con, x, '').extra).toBeUndefined();
  const t = { id: 't', s: 's9', o: 1, b: 0, origen: 'DCA 1', vals: ['DCA 1'] };
  const v2 = conCelda(t, { key: 'v2', label: 'Botón', idx: 2 }, '5');
  expect(v2.vals).toEqual(['DCA 1', '', '5']);
  expect(conCelda(t, { key: 'v0', label: 'DCA', idx: 0 }, 'DCA 2').origen).toBe(
    'DCA 2',
  );
});

it('una fila nueva va al final de su sección, en su último bloque', () => {
  const nueva = filaNueva(b, entradas.id, 1000);
  const de = b.canales.filter((c) => c.s === entradas.id);
  expect(nueva.o).toBe(Math.max(...de.map((c) => c.o)) + 1);
  expect(nueva.b).toBe(de.at(-1)?.b);
  expect(nueva.s).toBe(entradas.id);
});
