/**
 * Las hojas de los apuntes en el Atril: escribir un apunte siguiendo un
 * directo mientras quien dirige pasa de canción, dos apuntes en la misma
 * línea y cambiar el texto de uno que ya no encuentra su línea.
 */
import { act, renderHook } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { create, type ReactTestRenderer } from 'react-test-renderer';
import { useSongApuntes } from '@/components/apuntes/useSongApuntes';
import { apuntesStore } from '@/services/apuntes';

jest.mock('@/components/BottomSheet', () => ({
  __esModule: true,
  default: ({ visible, children }: { visible: boolean; children: unknown }) =>
    visible ? children : null,
}));
jest.mock('@/components/sheet/sheetScroll', () => ({
  __esModule: true,
  default: ({ children }: { children: unknown }) => children,
}));
jest.mock('@/components/ui/SegmentedControl', () => () => null);
jest.mock('@/components/ui/icons', () => ({ MaterialIcons: () => null }));
jest.mock('@/components/apuntes/ApuntesSheet', () => () => null);
jest.mock('@/components/ReportBugsModal', () => () => null);
jest.mock('heroui-native', () => {
  const { Pressable: P } = jest.requireActual('react-native');
  const { createElement } = jest.requireActual('react');
  const Feedback = ({ isDisabled: _, ...props }: { isDisabled?: boolean }) =>
    createElement(P, props);
  return {
    PressableFeedback: Object.assign(Feedback, { Highlight: () => null }),
  };
});
jest.mock('@/hooks/useListVocab', () => ({
  useListVocab: () => ({ thisOne: 'esta', theOne: 'la' }),
}));
jest.mock('@/contexts/LiveContext', () => ({
  useLive: () => ({ role: 'follower' }),
}));
jest.mock('@/contexts/AppSettingsContext', () => ({
  useAppSettings: () => ({ settings: { choirName: '' } }),
}));
jest.mock('@/contexts/ChoirSessionContext', () => ({
  useChoirSession: () => ({ deviceId: 'yo' }),
}));
jest.mock('@/hooks/useTheme', () => ({ useTheme: () => ({}) }));

const letra = (l: string[]) => l.join('\n');
const A = letra(['Hoy nace el sol', 'y canta la tierra', 'gloria en el cielo']);
const B = letra(['Noche de paz', 'noche de amor', 'todo duerme alrededor']);
const song = (filename: string) => ({ category: 'n', filename });
const load = async (f: string) => apuntesStore.load(song(f));

let tree: ReactTestRenderer | null = null;
async function atril(file: string, content: string) {
  const hook = await renderHook(
    (p: { file: string; content: string }) =>
      useSongApuntes({
        song: song(p.file),
        content: p.content,
        isAdmin: false,
        onArrangement: () => {},
      }),
    { initialProps: { file, content } },
  );
  const paint = () =>
    act(async () => {
      const el = hook.result.current.sheets as ReactElement;
      if (tree) tree.update(el);
      else tree = create(el);
    });
  const input = () => tree!.root.findAll((x) => x.props?.onChangeText)[0];
  return {
    send: async (msg: object) => {
      await act(async () => void hook.result.current.onMessage(msg));
      await paint();
    },
    go: async (f: string, c: string) => {
      await hook.rerender({ file: f, content: c });
      await paint();
    },
    text: () => input().props.value,
    write: (t: string) => act(async () => input().props.onChangeText(t)),
    save: async () => {
      await act(async () =>
        tree!.root
          .findAll((x) => x.props?.accessibilityLabel === 'Guardar apunte')[0]
          .props.onPress(),
      );
      await paint();
    },
  };
}
afterEach(async () => {
  await act(async () => tree?.unmount());
  tree = null;
});

it('si quien dirige pasa de canción mientras escribes, el apunte es de la que tocaste', async () => {
  const at = await atril('a1.cho', A);
  await at.send({ type: 'line-longpress', line: 1 });
  await at.write('respira');
  await at.go('b1.cho', B);
  expect(at.text()).toBe('respira');
  await at.save();
  expect(await load('b1.cho')).toEqual([]);
  expect(await load('a1.cho')).toMatchObject([
    { text: 'respira', line: 1, lineText: 'y canta la tierra' },
  ]);
});

it('otro apunte en la misma línea empieza en blanco', async () => {
  const at = await atril('a2.cho', A);
  await at.send({ type: 'line-longpress', line: 1 });
  await at.write('respira');
  await at.save();
  await at.send({ type: 'line-longpress', line: 1 });
  expect(at.text()).toBe('');
});

it('cambiar el texto de uno perdido no lo cuelga de una línea cualquiera', async () => {
  await apuntesStore.upsert({
    id: 'x',
    song: song('a3.cho'),
    line: 1,
    lineHash: 'otra',
    lineText: 'una frase que ya no existe',
    layer: 'yo',
    kind: 'texto',
    text: 'respira',
    updatedAt: 1,
  });
  const at = await atril('a3.cho', A);
  await at.send({ type: 'apunte-tap', id: 'x' });
  await at.write('respira aquí');
  await at.save();
  expect(await load('a3.cho')).toMatchObject([
    {
      text: 'respira aquí',
      orphan: true,
      lineText: 'una frase que ya no existe',
    },
  ]);
});
