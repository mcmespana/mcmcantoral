/**
 * @jest-environment jsdom
 *
 * Los apuntes en la hoja: si llegan los mismos, no se tocan; si cambian, la
 * hoja les hace sitio con lo justo (`reflow`: en páginas, recuenta las
 * páginas con la misma letra), nunca maquetando entera (usuario,
 * 10/12/2026: «que tampoco haga recálculos locos»). Antes no avisaban y, en
 * páginas, el final de la canción podía quedar fuera de la última.
 */
import { apuntesScript, type PaintedApunte } from '@/utils/apuntesScript';

const run = (js: string) => (0, eval)(js);
const layout = { refit: jest.fn(), reflow: jest.fn() };
const note = (id: string, line: number): PaintedApunte => ({
  id,
  line,
  text: 'Entra el violín',
  label: 'Solo yo',
  kind: 'texto',
  orphan: false,
});

beforeAll(() => {
  (window as any).__SONG_LAYOUT__ = layout;
  document.body.innerHTML =
    '<div class="sheet"><div class="ln" data-line="3">Hoy</div><div class="ln" data-line="5">Es</div></div>';
});

it('pinta, le hace sitio con lo justo y no repinta lo mismo', () => {
  run(apuntesScript([note('a', 3)]));
  expect(document.querySelectorAll('.apunte')).toHaveLength(1);
  expect(layout.reflow).toHaveBeenCalledTimes(1);
  // Los mismos otra vez (la capa se vuelve a inyectar): nada.
  run(apuntesScript([note('a', 3)]));
  expect(layout.reflow).toHaveBeenCalledTimes(1);
  // Uno más: se pinta y otra vez lo justo.
  run(apuntesScript([note('a', 3), note('b', 5)]));
  expect(document.querySelectorAll('.apunte')).toHaveLength(2);
  expect(layout.reflow).toHaveBeenCalledTimes(2);
  // La hoja cambiada en su sitio (transportar) los quita: vuelven.
  document.querySelectorAll('.apunte').forEach((n) => n.remove());
  run(apuntesScript([note('a', 3), note('b', 5)]));
  expect(document.querySelectorAll('.apunte')).toHaveLength(2);
  expect(layout.refit).not.toHaveBeenCalled();
});
