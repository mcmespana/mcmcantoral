/**
 * El conmutador (Tema, «Por dónde va», Afinador/Metrónomo…) en iOS y Android.
 *
 * La pista llevaba `flex: 1`. Dentro de una COLUMNA —la hoja de Ajustes, la de
 * «Dirigir», un bloque con su etiqueta encima— eso es `flexBasis: 0`, y en el
 * iPhone la pista se aplastaba a alto 0: quedaba una raya, la píldora activa
 * caía encima del texto de debajo y no se veía ninguna etiqueta (03/12/2026).
 * En web no pasaba. Android usa el mismo Yoga, así que le habría pasado igual.
 *
 * Reglas que vigila:
 * 1. La pista no lleva `flex`/`flexBasis`/`flexGrow` propios: ocupa el ancho
 *    con `alignSelf: 'stretch'` y el alto se lo dan sus segmentos.
 * 2. Cada segmento tiene alto mínimo propio (que nunca dependa del padre).
 * 3. Ninguna pantalla mete el conmutador como hijo único de una fila sin darle
 *    `flex` (se quedaría del ancho de su texto).
 */
import fs from 'fs';
import path from 'path';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import SegmentedControl from '@/components/ui/SegmentedControl';

jest.mock('heroui-native', () => {
  const { View: RNView } = jest.requireActual('react-native');
  function PressableFeedback({
    children,
    style,
    ...rest
  }: {
    children: React.ReactNode;
    style?: unknown;
  }) {
    return (
      <RNView testID="segment" style={style} {...rest}>
        {children}
      </RNView>
    );
  }
  PressableFeedback.Highlight = function Highlight() {
    return null;
  };
  return { PressableFeedback };
});
jest.mock('@/components/ui/icons', () => ({ MaterialIcons: () => null }));

function render(compact = false) {
  let tree!: ReactTestRenderer;
  act(() => {
    tree = create(
      <SegmentedControl
        options={[
          { value: 'dark', label: 'Oscuro', icon: 'dark-mode' },
          { value: 'light', label: 'Claro' },
          { value: 'system', label: 'Sistema' },
        ]}
        value="dark"
        onChange={() => {}}
        compact={compact}
        accessibilityLabel="Tema"
      />,
    );
  });
  return tree;
}

describe('SegmentedControl: no se aplasta en una columna', () => {
  it.each([false, true])('pista sin flex propio (compact=%s)', (compact) => {
    const tree = render(compact);
    const track = tree.root.findAll(
      (n) => n.type === View && n.props.accessibilityRole === 'tablist',
    )[0];
    const style = StyleSheet.flatten(track.props.style);
    expect(style.flex).toBeUndefined();
    expect(style.flexBasis).toBeUndefined();
    expect(style.flexGrow).toBeUndefined();
    expect(style.alignSelf).toBe('stretch');
    expect(style.height).toBeUndefined();
  });

  it.each([false, true])(
    'cada segmento tiene alto mínimo (compact=%s)',
    (compact) => {
      const tree = render(compact);
      const segments = tree.root.findAll(
        (n) => n.type === View && n.props.testID === 'segment',
      );
      expect(segments).toHaveLength(3);
      for (const s of segments) {
        const style = StyleSheet.flatten(s.props.style);
        expect(style.minHeight).toBeGreaterThanOrEqual(compact ? 32 : 40);
      }
    },
  );

  it('ninguna pantalla lo envuelve en una fila que lo encoja', () => {
    // Las pantallas que lo ponían en un `<View style={styles.x}>` con
    // `flexDirection: 'row'` necesitaban el `flex: 1` de la pista. Ahora no lo
    // hay: si alguien vuelve a meterlo en una fila, que le pase `flex`.
    const root = path.join(__dirname, '..');
    const files = ['screens/TunerScreen.tsx', 'screens/SongEditorScreen.tsx'];
    for (const rel of files) {
      const src = fs.readFileSync(path.join(root, rel), 'utf8');
      const m = src.match(/<View style=\{styles\.(\w+)\}>\s*<SegmentedControl/);
      expect(m).not.toBeNull();
      const block = src.match(new RegExp(`\\n  ${m![1]}: \\{([^}]*)\\}`));
      expect(block).not.toBeNull();
      expect(block![1]).not.toMatch(/flexDirection:\s*'row'/);
    }
  });
});
