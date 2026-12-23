/** Ordenar una lista desde su pantalla (`hooks/useListEditor.ts`). */
import { movedItem, sortedByMoment } from '@/hooks/useListEditor';

it('mover: igual que se arrastra, y fuera de la lista no hace nada', () => {
  const abc = ['a', 'b', 'c'];
  expect(movedItem(abc, 0, 2)).toEqual(['b', 'c', 'a']);
  expect(movedItem(abc, 2, 0)).toEqual(['c', 'a', 'b']);
  expect(movedItem(abc, 0, -1)).toBe(abc);
  expect(movedItem(abc, 5, 0)).toBe(abc);
});

it('por momentos de la misa: por categoría, sin perder pausas ni desconocidas', () => {
  const items = [
    { category: '', filename: 'salida.cho' },
    { type: 'break' as const, title: 'Homilía' },
    { category: '', filename: 'entrada.cho' },
    { category: '', filename: 'rara.cho' },
    { category: '', filename: 'entrada2.cho' },
  ];
  const cat: Record<string, string> = {
    'salida.cho': '09. Salida',
    'entrada.cho': '01. Entrada',
    'entrada2.cho': '01. Entrada',
  };
  expect(
    sortedByMoment(items, (f) => cat[f]).map((i) =>
      'filename' in i ? i.filename : `~${i.title}`,
    ),
  ).toEqual([
    '~Homilía',
    'entrada.cho',
    'entrada2.cho',
    'salida.cho',
    'rara.cho',
  ]);
});
