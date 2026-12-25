/**
 * El Atril de verdad con la misma canción dos veces en la lista (la que abre
 * y la que cierra un bloque). Saltar de una a otra desde la Lista no recarga
 * la hoja, así que nadie avisa de que «ya está lista»: la letra se apagaba y
 * no volvía.
 */
/* eslint-disable @typescript-eslint/no-require-imports, import/first -- los jest.mock van antes de los import (como en screenSmoke.test.tsx) */
import React from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import AppProviders from '@/components/AppProviders';
import SongDetailScreen from '@/screens/SongDetailScreen';
import { putSongNavList } from '@/utils/songNavList';

jest.mock('@expo/vector-icons', () => {
  const Local = require('react');
  const stub = (name: string) => {
    const C = (props: Record<string, unknown>) =>
      Local.createElement(name, props);
    C.displayName = name;
    return C;
  };
  return {
    MaterialIcons: stub('MaterialIcons'),
    Ionicons: stub('Ionicons'),
    MaterialCommunityIcons: stub('MaterialCommunityIcons'),
    FontAwesome: stub('FontAwesome'),
    Feather: stub('Feather'),
  };
});
jest.mock('@expo/vector-icons/MaterialIcons', () => {
  const Local = require('react');
  const C = (props: Record<string, unknown>) =>
    Local.createElement('MaterialIcons', props);
  C.displayName = 'MaterialIcons';
  return { __esModule: true, default: C };
});

jest.mock('react-native-webview', () => {
  const Local = require('react');
  return {
    WebView: (props: Record<string, unknown>) =>
      Local.createElement('WebView', props),
  };
});

let mockParams: Record<string, string | undefined> = {};
let mockRender = () => {};
jest.mock('expo-router', () => ({
  router: {},
  useLocalSearchParams: () => mockParams,
  useFocusEffect: () => {},
  usePathname: () => '/',
  useSegments: () => [],
  useRouter: () => ({}),
  Stack: { Screen: () => null },
}));
jest.mock('expo-router/react-navigation', () => ({
  HeaderHeightContext: require('react').createContext(96),
  useHeaderHeight: () => 96,
  useIsFocused: () => true,
  useFocusEffect: () => {},
  useNavigation: () => ({
    setOptions: () => {},
    canGoBack: () => false,
    setParams: (p: object) => {
      mockParams = { ...mockParams, ...p };
      mockRender();
    },
  }),
}));
type AtrilInput = {
  onOpen: (p: { filename: string; currentIndex: string }, dir: string) => void;
};
let mockAtril: AtrilInput;
jest.mock('@/components/song-detail/useAtril', () => {
  const real = jest.requireActual('@/components/song-detail/useAtril');
  return {
    ...real,
    useAtril: (o: AtrilInput) => {
      mockAtril = o;
      return real.useAtril(o);
    },
  };
});
jest.mock('@/components/SongDisplay', () => ({
  __esModule: true,
  default: () => null,
}));
import SongDisplay from '@/components/SongDisplay';

const cancion = (filename: string) => ({
  filename,
  title: filename,
  key: 'D',
  content: `{title: ${filename}}\n[D]La letra`,
});
const metrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};
const app = () => (
  <GestureHandlerRootView>
    <SafeAreaProvider initialMetrics={metrics}>
      <AppProviders>
        <SongDetailScreen key="s" {...({ n: Math.random() } as object)} />
      </AppProviders>
    </SafeAreaProvider>
  </GestureHandlerRootView>
);

let tree: ReactTestRenderer;
afterEach(() => act(async () => tree.unmount()));

/** Lo que se ve de la hoja: la opacidad de lo que la envuelve. */
function opacity(): number {
  let node = tree.root.findByType(SongDisplay).parent;
  while (node) {
    const o = node.props.jestAnimatedStyle?.value?.opacity;
    if (typeof o === 'number') return o;
    node = node.parent;
  }
  throw new Error('sin opacidad');
}
const espera = (ms: number) =>
  act(async () => void (await new Promise((r) => setTimeout(r, ms))));

it('de la que abre a la que cierra, la letra sigue a la vista', async () => {
  mockParams = {
    filename: 'a.cho',
    list: putSongNavList(['a.cho', 'b.cho', 'a.cho'].map(cancion)),
    currentIndex: '0',
    source: 'selection',
  };
  await act(async () => {
    tree = create(app());
  });
  mockRender = () => tree.update(app());
  await espera(50);
  expect(opacity()).toBe(1);
  await act(async () =>
    mockAtril.onOpen({ filename: 'a.cho', currentIndex: '2' }, 'next'),
  );
  await espera(200);
  expect(mockParams.currentIndex).toBe('2');
  expect(opacity()).toBe(1);
  // Otra canción sí se apaga hasta que su hoja avisa.
  await act(async () =>
    mockAtril.onOpen({ filename: 'b.cho', currentIndex: '1' }, 'prev'),
  );
  await espera(200);
  expect(opacity()).toBe(0);
  await act(async () =>
    tree.root.findByType(SongDisplay).props.onMessage({ type: 'sheet-ready' }),
  );
  await espera(300);
  expect(opacity()).toBe(1);
});
