/** Las vistas del mapeo (`services/mapeo/vistas.ts`) con Edificio Hucha. */
import { leerMapeo } from '@/services/mapeo/importar';
import { HUCHA_2026_MD } from '@/services/mapeo/hucha2026';
import {
  bancos,
  buscar,
  colaPrueba,
  dcas,
  escenario,
  pasaFiltro,
} from '@/services/mapeo/vistas';
import { seguibles, type Mapeo } from '@/services/mapeo/model';
import { enInventario } from '@/services/mapeo/material';

const hucha = (): Mapeo => ({ id: 'x', ...b, estado: {}, notas: [], hz: {} });

const b = leerMapeo(HUCHA_2026_MD);

it('Mesa: dos bancos de 24 faders en bloques de cuatro', () => {
  const bs = bancos(b);
  expect(bs.map((x) => x.sec.banco)).toEqual(['F', 'E']);
  expect(bs[0].bloques.map((bl) => bl.length)).toEqual([4, 4, 4, 4, 4, 4]);
});

it('Escenario: por caja, en orden natural; lo directo a la mesa y las salidas al final', () => {
  const g = escenario(b);
  expect(g.map((x) => `${x.k}:${x.caja}`)).toEqual([
    'entradas:Manguera',
    'entradas:QU-PAC',
    'entradas:Manguerini',
    'entradas:USB B',
    'entradas:Mesa',
    'salidas:QU-PAC',
    'salidas:Mesa',
  ]);
  expect(g[0].canales.map((c) => c.manguera)).toEqual([
    'A3',
    'A4',
    'A5',
    'A6',
    'A7',
    'A8',
    'A9',
    'A10',
    'A13',
    'A14',
    'A15',
    'A16',
  ]);
  expect(g[2].canales.map((c) => c.manguera)).toEqual(['B1', 'B4?', 'B5?']);
});

it('DCA: cada uno con su nombre, su botón y sus canales', () => {
  const d = dcas(b);
  expect(d).toHaveLength(8);
  const unisChicas = d.find((x) => x.n === 6)!;
  expect(unisChicas).toMatchObject({
    nombre: 'Unis Chicas',
    boton: '14',
    tiras: ['E6'],
  });
  expect(unisChicas.canales.map((c) => c.n)).toEqual([
    '1',
    '2',
    '3',
    '4',
    '5',
    '6',
  ]);
  expect(d.find((x) => x.n === 1)?.tiras).toEqual(['F24', 'E1', 'E17']);
});

it('Buscar: «2» encuentra D2, IP2x no; «IP22» encuentra los dos que chocan', () => {
  const dos = buscar(b, '2').map((r) => r.por);
  expect(dos).toContain('Caja D2 · Fader F2');
  expect(dos).toContain('Caja QU-PAC OUT 2 · Mesa OUT DIG 2');
  expect(buscar(b, 'ip22').map((r) => r.c.origen)).toEqual([
    'Unidireccional 2 (Chica 2)',
    'Trompeta',
  ]);
  expect(buscar(b, 'chica 3')[0].c.mesa).toBe('IP23');
  expect(buscar(b, 'sm57')[0].c.origen).toBe('Guitarra Eléctrica');
});

describe('colaPrueba', () => {
  it('va por orden de fader, sin probados, saltados ni virtuales', () => {
    const m = hucha();
    const todos = colaPrueba(m);
    expect(todos.length).toBe(seguibles(m).length);
    const primero = todos[0];
    const conOk = {
      ...m,
      estado: { [primero.id]: { s: 'ok' as const, at: 1 } },
    };
    expect(colaPrueba(conOk)[0].id).toBe(todos[1].id);
    expect(colaPrueba(m, new Set([primero.id]))[0].id).toBe(todos[1].id);
    const conFalla = {
      ...m,
      estado: { [primero.id]: { s: 'falla' as const, at: 1 } },
    };
    expect(colaPrueba(conFalla)[0].id).toBe(primero.id);
  });
});

describe('enInventario', () => {
  it('encuentra lo que se parece y suma sus unidades', () => {
    const fichas = [
      { id: 'a', name: 'Shure SM58', texto: 'Shure SM58 Shure SM58 micro' },
      {
        id: 'b',
        name: 'Caja de inyección',
        texto: 'Caja de inyección DI pasiva',
      },
      { id: 'c', name: 'Cable XLR 10 m', texto: 'Cable XLR 10 m' },
    ];
    const total = (id: string) => ({ a: 6, b: 4, c: 20 })[id] ?? 0;
    expect(enInventario({ label: 'Shure SM58' }, fichas, total)).toEqual({
      n: 6,
      fichas: [{ id: 'a', name: 'Shure SM58', n: 6 }],
    });
    expect(
      enInventario({ label: 'Cable XLR (micro → caja)' }, fichas, total)?.n,
    ).toBe(20);
    expect(
      enInventario({ label: 'Sennheiser e935' }, fichas, total),
    ).toBeNull();
  });
});

it('pasaFiltro: «Por conectar» cuenta solo lo que se conecta (ni tablas ni DCA)', () => {
  const m = hucha();
  expect(m.canales.filter((c) => pasaFiltro(m, c, 'pend'))).toHaveLength(
    seguibles(m).length,
  );
});
