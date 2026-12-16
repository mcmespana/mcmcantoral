/**
 * La cejilla en la hoja de Tono y cejilla según tu instrumento (usuario,
 * 16/12/2026: «la trompeta no puede tener cejillas»): con la trompeta sale
 * tachada, no se puede tocar y dice por qué; con la guitarra, como siempre.
 */
import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { Text } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { HeroUINativeProvider } from 'heroui-native';

import TransposeBottomSheet from '@/components/TransposeBottomSheet';

jest.mock('@expo/vector-icons', () => ({ MaterialIcons: () => null }));

let mockPrefs: Record<string, unknown> = {};
jest.mock('@/contexts/LiveContext', () => ({
  useLive: () => ({ prefs: mockPrefs }),
}));

const INITIAL_METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

function render() {
  const onSetCapoOverride = jest.fn();
  let tree!: ReactTestRenderer;
  act(() => {
    tree = create(
      <SafeAreaProvider initialMetrics={INITIAL_METRICS}>
        <HeroUINativeProvider>
          <TransposeBottomSheet
            visible
            onClose={() => {}}
            currentTranspose={0}
            onSetTranspose={() => {}}
            songKey="G"
            originalCapo={3}
            currentCapoOverride={null}
            onSetCapoOverride={onSetCapoOverride}
          />
        </HeroUINativeProvider>
      </SafeAreaProvider>,
    );
  });
  return { tree, onSetCapoOverride };
}

const texts = (tree: ReactTestRenderer) =>
  tree.root
    .findAllByType(Text)
    .map((t) => [t.props.children].flat().join(''))
    .filter(Boolean);

const press = (tree: ReactTestRenderer, label: RegExp) => {
  const b = tree.root
    .findAll(
      (n) =>
        typeof n.props.onPressIn === 'function' &&
        label.test(String(n.props.accessibilityLabel ?? '')),
    )
    .at(0);
  if (!b) throw new Error(`No hay botón ${label}`);
  act(() => b.props.onPressIn());
  act(() => b.props.onPressOut?.());
};

describe('cejilla según el instrumento', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => {
    jest.clearAllTimers();
    jest.useRealTimers();
  });

  it('trompeta: tachada, sin cambiar y diciendo por qué', () => {
    mockPrefs = { inst: ['viento'], instrument: 'trompeta', shift: 2 };
    const { tree, onSetCapoOverride } = render();
    const t = texts(tree);
    expect(t).toContain('Cejilla · no la lleva');
    expect(t.some((x) => x.startsWith('Trompeta: sin cejilla'))).toBe(true);
    press(tree, /^Subir la cejilla/);
    press(tree, /^Bajar la cejilla/);
    expect(onSetCapoOverride).not.toHaveBeenCalled();
  });

  it('guitarra: la cejilla de siempre', () => {
    mockPrefs = { inst: ['guitarra'], instrument: 'guitarra' };
    const { tree, onSetCapoOverride } = render();
    expect(texts(tree)).toContain('Cejilla');
    press(tree, /^Subir la cejilla/);
    expect(onSetCapoOverride).toHaveBeenCalledWith(4);
  });
});
