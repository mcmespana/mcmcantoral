/**
 * Hojas de controles que no cabían: en el iPad «Letra y vista» (con
 * columnas, tema, estribillo…) pasaba del alto de la pantalla y se cortaba
 * por abajo sin dejar desplazarla (usuario, 8/12/2026). Su contenido va en
 * un `SheetScroll`: un ScrollView con el alto que deja la hoja.
 */
import React from 'react';
import fs from 'fs';
import path from 'path';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import SheetScroll, {
  SHEET_CHROME,
  sheetScrollMaxHeight,
} from '@/components/ui/SheetScroll';

it('el contenido nunca pasa del alto de la pantalla menos la hoja', () => {
  // iPad en horizontal (820 de alto, 24 arriba y 20 abajo de safe area).
  expect(sheetScrollMaxHeight(820, 24, 20)).toBe(820 - 24 - 20 - SHEET_CHROME);
  // Nunca un hueco ridículo (ventana muy baja en web, Split View…).
  expect(sheetScrollMaxHeight(200, 40, 40)).toBe(160);
});

it('pinta el contenido dentro de un ScrollView acotado', () => {
  let tree!: ReactTestRenderer;
  act(() => {
    tree = create(
      <SafeAreaProvider
        initialMetrics={{
          frame: { x: 0, y: 0, width: 1180, height: 820 },
          insets: { top: 24, left: 0, right: 0, bottom: 20 },
        }}
      >
        <SheetScroll>
          <Text testID="dentro">contenido</Text>
        </SheetScroll>
      </SafeAreaProvider>,
    );
  });
  const sv = tree.root.findByType(ScrollView);
  expect(sv.findByProps({ testID: 'dentro' })).toBeTruthy();
  expect(StyleSheet.flatten(sv.props.style).maxHeight).toBeGreaterThan(0);
});

it.each([
  'components/SongFontBottomSheet.tsx',
  'components/TransposeBottomSheet.tsx',
  'components/montaje/ReportSheet.tsx',
])('%s desplaza si no cabe', (file) => {
  const src = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
  expect(src).toMatch(/<SheetScroll[\s>]/);
});
