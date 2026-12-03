/**
 * La barra inferior en iOS y Android.
 *
 * `GlassSurface` pinta con `absoluteFill` (nació como fondo). La barra lo usa
 * como CONTENEDOR, así que tiene que volver al flujo: sin eso, en el iPhone
 * la barra se estiraba al hueco del área segura y salía pegada abajo,
 * recortada y desde el borde izquierdo (03/12/2026). En web no se veía
 * porque solo allí se le ponía `position: 'relative'`.
 */
import React from 'react';
import { act, create } from 'react-test-renderer';
import BottomBar from '@/components/ui/BottomBar';

const mockGlass: { children: unknown }[] = [];

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 34, left: 0, right: 0 }),
}));
jest.mock('@/components/ui/GlassSurface', () => {
  const { View } = jest.requireActual('react-native');
  return {
    __esModule: true,
    default: ({ children }: { children?: unknown }) => {
      mockGlass.push({ children });
      return <View>{children as React.ReactNode}</View>;
    },
  };
});
jest.mock('heroui-native', () => {
  const { View } = jest.requireActual('react-native');
  function PressableFeedback({ children }: { children: React.ReactNode }) {
    return <View>{children}</View>;
  }
  PressableFeedback.Highlight = function Highlight() {
    return null;
  };
  return { PressableFeedback };
});
jest.mock('@/components/ui/icons', () => ({ MaterialIcons: () => null }));

describe('BottomBar', () => {
  it('el vidrio es el fondo de la cápsula, no el contenedor de los botones', () => {
    act(() => {
      create(
        <BottomBar
          items={[
            { key: 'a', icon: 'search', label: 'Buscar', onPress: () => {} },
            { key: 'b', icon: 'add', label: 'Añadir', onPress: () => {} },
          ]}
        />,
      );
    });
    expect(mockGlass).toHaveLength(1);
    // Con los botones dentro, el `absoluteFill` de `GlassSurface` estiraba la
    // barra entera al hueco del área segura.
    expect(mockGlass[0].children).toBeUndefined();
  });
});
