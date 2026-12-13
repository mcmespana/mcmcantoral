/**
 * «Añadir varias a la vez» (área técnica, 13/12/2026): una cosa por línea,
 * con unidades delante, para darlas de alta con el mismo origen.
 */
import { scrollDeltaForField } from '@/components/ui/KeyboardScroll';
import {
  isMe,
  mergePeople,
  myTeams,
  parseLineasMaterial,
  techMeName,
  type Montaje,
} from '@/services/montaje';

describe('parseLineasMaterial', () => {
  it('una cosa por línea, con o sin unidades delante', () => {
    expect(
      parseLineasMaterial(
        'Micro inalámbrico\n4 atriles\n3x XLR 10 m\n2 × regletas\n12 *focos',
      ),
    ).toEqual([
      { name: 'Micro inalámbrico', units: 1 },
      { name: 'atriles', units: 4 },
      { name: 'XLR 10 m', units: 3 },
      { name: 'regletas', units: 2 },
      { name: 'focos', units: 12 },
    ]);
  });

  it('salta líneas vacías y viñetas; no confunde una medida con unidades', () => {
    expect(
      parseLineasMaterial('\n  - Mesa de mezclas \r\n\n• Pie de micro\n'),
    ).toEqual([
      { name: 'Mesa de mezclas', units: 1 },
      { name: 'Pie de micro', units: 1 },
    ]);
    // «XLR10» no lleva unidades; un número pegado a la palabra es del nombre.
    expect(parseLineasMaterial('XLR10')).toEqual([{ name: 'XLR10', units: 1 }]);
  });

  it('cero unidades no vale: se queda como nombre', () => {
    expect(parseLineasMaterial('0 cosas')).toEqual([
      { name: '0 cosas', units: 1 },
    ]);
  });
});

describe('quién soy en el área técnica', () => {
  it('manda lo elegido en el área; si no, el nombre del coro', () => {
    expect(techMeName('Ana', 'Coro Ana P')).toBe('Ana');
    expect(techMeName('  ', ' Pepe ')).toBe('Pepe');
    expect(techMeName(undefined, undefined)).toBe('');
  });

  it('se reconoce por nombre completo o por el primer nombre, sin tildes', () => {
    expect(isMe('Ana García', 'ana')).toBe(true);
    expect(isMe('Ana', 'Ana García')).toBe(true);
    expect(isMe('Álvaro', 'alvaro')).toBe(true);
    expect(isMe('Ana', 'Anabel')).toBe(false);
    expect(isMe('Ana', '')).toBe(false);
  });

  it('mis equipos son aquellos donde estoy', () => {
    const m = {
      teams: [
        { id: 'a', name: 'FOH', people: ['Pepe', 'Ana García'] },
        { id: 'b', name: 'Luces', people: ['Luis'] },
      ],
    } as unknown as Montaje;
    expect(myTeams(m, 'ana').map((t) => t.id)).toEqual(['a']);
    expect(myTeams(m, '')).toEqual([]);
  });

  it('une los nombres recordados con los de los montajes, sin repetir', () => {
    expect(
      mergePeople(['pepe', 'Álvaro'], ['Pepe', 'alvaro', 'Ana', ' ']),
    ).toEqual(['Álvaro', 'Ana', 'pepe']);
  });
});

describe('campos que el teclado no tapa', () => {
  it('baja lo justo para dejar el campo por encima del teclado', () => {
    // El campo acaba en 700 y el teclado empieza en 600: hay que bajar 100 + aire.
    expect(scrollDeltaForField(700, 600, 16)).toBe(116);
    // Ya se ve: no mueve nada.
    expect(scrollDeltaForField(400, 600, 16)).toBe(0);
  });
});
