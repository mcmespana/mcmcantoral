/** Lo que sale al deslizar una canción se tiene que leer (WCAG AA). */
import { SelectedTick, SwipeColors } from '@/constants/colors';
import { Palette } from '@/constants/theme';

const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: string, b: string) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

it('letra blanca sobre «Añadir» y «Quitar»: 4,5:1', () => {
  expect(ratio('#FFFFFF', SwipeColors.add)).toBeGreaterThanOrEqual(4.5);
  expect(ratio('#FFFFFF', SwipeColors.remove)).toBeGreaterThanOrEqual(4.5);
});

it('el ✓ de «ya está», sobre la tarjeta de cada tema: 3:1', () => {
  expect(ratio(SelectedTick.light, Palette.light.card)).toBeGreaterThan(3);
  expect(ratio(SelectedTick.dark, Palette.dark.card)).toBeGreaterThan(3);
});
