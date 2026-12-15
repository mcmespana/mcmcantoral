/**
 * La revisión del mapeo con IA (`functions/mapeoIa.js`): lo que conteste la
 * IA solo entra si apunta a canales que existen y, si propone un arreglo,
 * sobre un campo que la app sabe editar. Los ids son estables para que lo
 * que dijo el equipo («lo miro yo», «da igual») siga en la siguiente.
 */
import * as mod from '../functions/mapeoIa';
import { CAMPOS } from '@/services/mapeo';

interface Item {
  id: string;
  nivel: string;
  txt: string;
  canales: string[];
  fix?: { c: string; campo: string; valor: string };
}
const ia = mod as unknown as {
  CAMPOS: string[];
  NIVELES: string[];
  SCHEMA: {
    properties: {
      items: {
        items: {
          properties: {
            nivel: { enum: string[] };
            fix: { anyOf: { properties?: { campo: { enum: string[] } } }[] };
          };
        };
      };
    };
  };
  leerPeticion: (d: unknown) => { id: string; canales: string[] };
  validar: (
    raw: unknown,
    canales: string[],
  ) => { items: Item[]; resumen: string };
  hid: (h: { nivel: string; txt: string; canales: string[] }) => string;
  textoDe: (c: unknown) => string;
};

const canales = ['s1c1', 's1c2', 's1c3'];

it('los campos que puede arreglar son los que la app edita', () => {
  expect(ia.CAMPOS).toEqual(CAMPOS.map((c) => c.id));
  const it = ia.SCHEMA.properties.items.items.properties;
  expect(it.nivel.enum).toEqual(['error', 'aviso', 'duda', 'mejora']);
  expect(it.fix.anyOf[1].properties?.campo.enum).toEqual(ia.CAMPOS);
});

it('tira canales que no existen y arreglos que no valen', () => {
  const { items } = ia.validar(
    {
      resumen: 'Dos cosas.',
      items: [
        {
          nivel: 'error',
          txt: 'Chica 2 y Trompeta llegan las dos por IP22.',
          canales: ['s1c2', 'zz9'],
          fix: { c: 's1c3', campo: 'mesa', valor: 'IP23' },
        },
        {
          nivel: 'grave',
          txt: '  Falta   el DCA  ',
          canales: ['s1c1'],
          fix: { c: 'nope', campo: 'mesa', valor: 'IP1' },
        },
        {
          nivel: 'duda',
          txt: 'Campo raro',
          canales: [],
          fix: { c: 's1c1', campo: 'color', valor: 'rojo' },
        },
        { nivel: 'aviso', canales: ['s1c1'] },
      ],
    },
    canales,
  );
  expect(items).toHaveLength(3);
  expect(items[0].canales).toEqual(['s1c3', 's1c2']);
  expect(items[0].fix).toEqual({ c: 's1c3', campo: 'mesa', valor: 'IP23' });
  expect(items[1]).toMatchObject({ nivel: 'aviso', txt: 'Falta el DCA' });
  expect(items[1].fix).toBeUndefined();
  expect(items[2].fix).toBeUndefined();
  expect(items.every((h) => h.id.startsWith('ia-'))).toBe(true);
});

it('los ids no cambian de una revisión a otra y no hay repetidos', () => {
  const raw = {
    resumen: '',
    items: [
      { nivel: 'aviso', txt: 'Sin DCA', canales: ['s1c2', 's1c1'], fix: null },
      { nivel: 'aviso', txt: 'sin  dca', canales: ['s1c1', 's1c2'], fix: null },
    ],
  };
  const a = ia.validar(raw, canales);
  const b = ia.validar(raw, canales);
  expect(a.items).toHaveLength(1);
  expect(a.items[0].id).toBe(b.items[0].id);
  expect(a.resumen).toBe('1 cosas que mirar.');
  expect(ia.validar({ items: [] }, canales).resumen).toMatch(/nada/);
});

it('no deja pasar más de 40', () => {
  const items = Array.from({ length: 60 }, (_, i) => ({
    nivel: 'duda',
    txt: `cosa ${i}`,
    canales: [],
    fix: null,
  }));
  expect(ia.validar({ items }, canales).items).toHaveLength(40);
});

it('las ideas de mejora pasan, pero como mucho 8', () => {
  const items = Array.from({ length: 12 }, (_, i) => ({
    nivel: 'mejora',
    txt: `idea ${i}`,
    canales: ['s1c1'],
    fix: null,
  }));
  items.push({ nivel: 'error', txt: 'grave', canales: [], fix: null });
  const r = ia.validar({ items }, canales);
  expect(r.items.filter((x) => x.nivel === 'mejora')).toHaveLength(8);
  expect(r.items.some((x) => x.nivel === 'error')).toBe(true);
});

it('comprueba la petición', () => {
  const ok = { id: 'hucha-2026', texto: 'x', canales };
  expect(ia.leerPeticion(ok).id).toBe('hucha-2026');
  expect(() => ia.leerPeticion({ ...ok, id: '../x' })).toThrow();
  expect(() => ia.leerPeticion({ ...ok, texto: '' })).toThrow();
  expect(() => ia.leerPeticion({ ...ok, texto: 'x'.repeat(70_000) })).toThrow();
  expect(() => ia.leerPeticion({ ...ok, canales: [] })).toThrow();
});

it('junta solo los bloques de texto', () => {
  expect(
    ia.textoDe([
      { type: 'thinking', thinking: '' },
      { type: 'text', text: '{"a":' },
      { type: 'text', text: '1}' },
    ]),
  ).toBe('{"a":1}');
});
