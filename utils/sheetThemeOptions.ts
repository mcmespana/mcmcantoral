import { SheetPalette } from '@/constants/theme';
import type { SheetThemeOption } from '@/components/SongFontBottomSheet';

/**
 * Los temas del Atril para «Letra y vista», con sus colores de verdad
 * («Sistema» es el claro o el oscuro de la app).
 */
export function sheetThemeOptions(isDark: boolean): SheetThemeOption[] {
  const option = (
    id: SheetThemeOption['id'],
    name: string,
    { bg, text, chord }: (typeof SheetPalette)[keyof typeof SheetPalette],
  ) => ({ id, name, bg, text, chord });
  return [
    option('auto', 'Sistema', isDark ? SheetPalette.dark : SheetPalette.light),
    option('stage', 'Escenario', SheetPalette.stage),
    option('sun', 'Sol', SheetPalette.sun),
  ];
}
