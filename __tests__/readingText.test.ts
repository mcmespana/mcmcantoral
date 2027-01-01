/** El texto de las lecturas, troceado para leerlo bien (`utils/readingText.ts`). */
import { readingBlocks, readingStart } from '@/utils/readingText';

describe('readingBlocks', () => {
  it('párrafos con su aire y la respuesta del salmo aparte', () => {
    expect(
      readingBlocks(
        'Aclama al Señor.\nTierra entera. R/.\n\nSabed que es Dios. R/.',
      ).paragraphs,
    ).toEqual([
      { text: 'Aclama al Señor.\nTierra entera.', response: true },
      { text: 'Sabed que es Dios.', response: true },
    ]);
  });

  it('las notas de la web salen del texto sagrado', () => {
    const { paragraphs, notes } = readingBlocks(
      'En aquel tiempo.\n\nNOTA: En este ciclo B hay otro salmo.',
    );
    expect(paragraphs).toEqual([{ text: 'En aquel tiempo.', response: false }]);
    expect(notes).toEqual(['En este ciclo B hay otro salmo.']);
  });

  it('sin texto, nada', () => {
    expect(readingBlocks(undefined)).toEqual({ paragraphs: [], notes: [] });
  });
});

it('readingStart: el arranque de corrido y con tope', () => {
  expect(readingStart('Uno\ndos.\n\nTres.')).toBe('Uno dos. Tres.');
  expect(readingStart('a'.repeat(500), 10)).toHaveLength(10);
});
