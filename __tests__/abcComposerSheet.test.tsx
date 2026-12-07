/**
 * «🎼 Partitura» del editor: tocar teclas escribe la partitura y «Poner en
 * la canción» devuelve el bloque con su etiqueta. Grabar va aparte
 * (`useAbcRecorder`, mockeado: aquí no hay micrófono).
 */
import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import AbcComposerSheet, {
  type AbcComposerResult,
} from '@/components/song-editor/AbcComposerSheet';

const mockStop = jest.fn(() => [] as { time: number; midi: number | null }[]);
jest.mock('@/hooks/useAbcRecorder', () => ({
  useAbcRecorder: () => ({
    status: 'idle',
    hearing: false,
    start: jest.fn(),
    stop: mockStop,
  }),
}));

jest.mock('react-native-webview', () => ({ WebView: () => null }));
jest.mock('heroui-native', () => {
  const { View } = jest.requireActual('react-native');
  function PressableFeedback(props: Record<string, unknown>) {
    return <View {...props} />;
  }
  PressableFeedback.Highlight = function Highlight() {
    return null;
  };
  return { PressableFeedback };
});
jest.mock('@/components/ui/icons', () => ({ MaterialIcons: () => null }));
jest.mock('@/components/ui/AppPrimaryButton', () => {
  const { Text } = jest.requireActual('react-native');
  return function Btn(p: {
    label: string;
    onPress: () => void;
    disabled?: boolean;
  }) {
    return <Text onPress={p.disabled ? undefined : p.onPress}>{p.label}</Text>;
  };
});

const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

function press(tree: ReactTestRenderer, label: string) {
  const el = tree.root.find(
    (n) =>
      n.props.accessibilityLabel === label &&
      typeof n.props.onPress === 'function',
  );
  act(() => el.props.onPress());
}

function pressText(tree: ReactTestRenderer, text: string) {
  const el = tree.root.find(
    (n) =>
      typeof n.props.onPress === 'function' &&
      n.findAll((c) => c.props.children === text).length > 0,
  );
  act(() => el.props.onPress());
}

it('con el teclado escribe la partitura y la devuelve con su etiqueta', async () => {
  const done = jest.fn<void, [AbcComposerResult]>();
  let tree!: ReactTestRenderer;
  await act(async () => {
    tree = create(
      <SafeAreaProvider initialMetrics={METRICS}>
        <AbcComposerSheet
          visible
          onClose={jest.fn()}
          songKey="G"
          onDone={done}
        />
      </SafeAreaProvider>,
    );
  });
  pressText(tree, 'Violín');
  pressText(tree, 'Final');
  press(tree, 'Sol');
  press(tree, 'La');
  press(tree, 'Negra');
  press(tree, 'Si');
  press(tree, 'Fa♯');
  pressText(tree, 'Poner en la canción');
  expect(done).toHaveBeenCalledWith({
    label: 'Violín · Final',
    abc: 'X:1\nM:4/4\nL:1/8\nK:G\nGA B2 F2 |]',
    place: 'outro',
  });
});
