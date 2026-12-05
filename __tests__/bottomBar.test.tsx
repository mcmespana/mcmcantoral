/**
 * La barra inferior en iOS y Android.
 *
 * `GlassSurface` pinta con `absoluteFill` (nació como fondo). La barra lo usa
 * como CONTENEDOR, así que tiene que volver al flujo: sin eso, en el iPhone
 * la barra se estiraba al hueco del área segura y salía pegada abajo,
 * recortada y desde el borde izquierdo (03/12/2026). En web no se veía
 * porque solo allí se le ponía `position: 'relative'`.
 */
import { readFileSync } from 'fs';
import { join } from 'path';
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

describe('BottomBar que se desliza (05/12/2026)', () => {
  const { barOverflows } = jest.requireActual('@/components/ui/BottomBar');

  it('solo desliza si los botones no caben', () => {
    expect(barOverflows(300, 320)).toBe(false);
    expect(barOverflows(320.4, 320)).toBe(false);
    expect(barOverflows(420, 320)).toBe(true);
    // Aún sin medir: nunca.
    expect(barOverflows(420, 0)).toBe(false);
  });

  it('sin desvanecer botones: en el iPhone se apagaban los de en medio', () => {
    const src = readFileSync(
      join(__dirname, '../components/ui/BottomBar.tsx'),
      'utf8',
    );
    expect(src).not.toMatch(/edgeOpacity|EdgeFade/);
  });

  it('el «⋯» y la consola (`pin`) no van en la tira que se desliza', () => {
    const { ScrollView } = jest.requireActual('react-native');
    let tree!: ReturnType<typeof create>;
    act(() => {
      tree = create(
        <BottomBar
          items={[
            { key: 'a', icon: 'search', label: 'Tono', onPress: () => {} },
            { key: 'b', icon: 'add', label: 'Letra', onPress: () => {} },
            {
              key: 'more',
              icon: 'more-horiz',
              label: 'Más',
              pin: true,
              onPress: () => {},
            },
          ]}
        />,
      );
    });
    const strip = tree.root.findAll(
      (n) => n.type === ScrollView || n.props?.horizontal === true,
    )[0];
    expect(strip).toBeDefined();
    const inStrip = strip
      .findAll((n) => typeof n.props?.accessibilityLabel === 'string')
      .map((n) => n.props.accessibilityLabel);
    expect(inStrip).toEqual(expect.arrayContaining(['Tono', 'Letra']));
    expect(inStrip).not.toContain('Más');
  });
});

describe('Tono en la barra: icono e insignia, sin palabras', () => {
  const { transposeBadge } = jest.requireActual('@/components/SongControls');
  it('lo cambiado de la canción, corto', () => {
    expect(transposeBadge(0, null)).toBeUndefined();
    expect(transposeBadge(5, 2)).toBe('+5');
    expect(transposeBadge(-3, null)).toBe('-3');
    expect(transposeBadge(0, 2)).toBe('C2');
    expect(transposeBadge(0, 0)).toBe('C0');
  });
});

describe('peekGap: el último botón asoma por la mitad', () => {
  const { peekGap } = jest.requireActual('@/components/ui/BottomBar');
  it('reparte el hueco para que se vean k enteros y medio más', () => {
    // 9 botones de 44 en 290 pt: 5 enteros y el 6.º por la mitad.
    const gap = peekGap(9 * 44, 9, 290);
    const visible = 5 * (44 + gap) + 22;
    expect(visible).toBeCloseTo(290, 5);
    expect(gap).toBeGreaterThanOrEqual(4);
  });
  it('si caben todos o no hay medida, el hueco de siempre', () => {
    expect(peekGap(3 * 44, 3, 290)).toBe(4);
    expect(peekGap(0, 9, 290)).toBe(4);
    expect(peekGap(9 * 44, 9, 0)).toBe(4);
  });
});

describe('nextMeasure: medir la tira no repinta en bucle', () => {
  const { nextMeasure } = jest.requireActual('@/components/ui/BottomBar');
  it('con el mismo hueco y menos de un píxel, la medida de antes', () => {
    const prev = { w: 376, gap: 9 };
    expect(nextMeasure(prev, 376.4, 9)).toBe(prev);
    expect(nextMeasure(prev, 375.2, 9)).toBe(prev);
  });
  it('si cambia el hueco o el ancho de verdad, la nueva', () => {
    const prev = { w: 376, gap: 9 };
    expect(nextMeasure(prev, 376.2, 10)).toEqual({ w: 376.2, gap: 10 });
    expect(nextMeasure(prev, 420, 9)).toEqual({ w: 420, gap: 9 });
  });
});

describe('Barra del Atril: orden y qué va en «⋯» (usuario, 05/12/2026)', () => {
  const src = readFileSync(
    join(__dirname, '../components/SongControls.tsx'),
    'utf8',
  );
  const bar = src.slice(
    src.indexOf('<BottomBar'),
    src.indexOf('<SongFontBottomSheet'),
  );
  const keys = [...bar.matchAll(/key: '([a-z]+)'/g)].map((m) => m[1]);

  it('tono y apuntes juntos; luego cómo se ve, quitar menús y el afinador', () => {
    expect(keys).toEqual([
      'transpose',
      'notes',
      'font',
      'reader',
      'tuner',
      'more',
    ]);
  });

  it('acordes y pantalla completa, en «⋯», no en la barra', () => {
    expect(keys).not.toContain('chords');
    expect(keys).not.toContain('fullscreen');
    const menu = src.slice(
      src.indexOf('menuContainer,'),
      src.indexOf('<BottomBar'),
    );
    expect(menu).toMatch(/Ocultar acordes/);
    expect(menu).toMatch(/Pantalla completa/);
    expect(menu).not.toMatch(/Solo la letra/);
  });

  it('⏮ y ⏭ con el mismo estilo, y solo en un repertorio o el directo', () => {
    const atril = readFileSync(
      join(__dirname, '../components/song-detail/useAtril.tsx'),
      'utf8',
    );
    expect(atril).not.toMatch(/icon: 'chevron-left'/);
    expect(atril).toMatch(
      /const inSetlist = fromSelection \|\| following \|\| isMaster;/,
    );
    expect(atril).toMatch(/inSetlist && !!list/);
  });
});
