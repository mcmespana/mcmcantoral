import { act, renderHook, waitFor } from '@testing-library/react-native';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  LOCAL_NETWORK_PRIMER_KEY,
  __resetLocalNetworkPrimer,
  localNetworkPrimerDue,
  useLocalNetworkPrimer,
} from '@/hooks/useLocalNetworkPrimer';

const realOS = Platform.OS;
const setOS = (os: string) =>
  Object.defineProperty(Platform, 'OS', { value: os, configurable: true });

beforeEach(async () => {
  __resetLocalNetworkPrimer();
  await AsyncStorage.clear();
});
afterAll(() => setOS(realOS));

describe('localNetworkPrimerDue', () => {
  it('solo en iOS y solo hasta que se acepta', () => {
    expect(localNetworkPrimerDue('ios', null)).toBe(true);
    expect(localNetworkPrimerDue('ios', '1')).toBe(false);
    expect(localNetworkPrimerDue('android', null)).toBe(false);
    expect(localNetworkPrimerDue('web', null)).toBe(false);
  });
});

describe('useLocalNetworkPrimer', () => {
  it('en iOS no deja buscar por la wifi hasta «Continuar», y lo recuerda', async () => {
    setOS('ios');
    const a = await renderHook(() => useLocalNetworkPrimer());
    const b = await renderHook(() => useLocalNetworkPrimer());
    await waitFor(() => expect(a.result.current.due).toBe(true));
    expect(a.result.current.ready).toBe(false);
    await act(async () => a.result.current.accept());
    // Todas las hojas montadas se enteran a la vez.
    expect(a.result.current.ready).toBe(true);
    expect(b.result.current.ready).toBe(true);
    expect(await AsyncStorage.getItem(LOCAL_NETWORK_PRIMER_KEY)).toBe('1');
    await a.unmount();
    await b.unmount();

    __resetLocalNetworkPrimer();
    const again = await renderHook(() => useLocalNetworkPrimer());
    await waitFor(() => expect(again.result.current.ready).toBe(true));
    expect(again.result.current.due).toBe(false);
    await again.unmount();
  });

  it('en Android no hay nota: lista desde el principio', async () => {
    setOS('android');
    const { result, unmount } = await renderHook(() => useLocalNetworkPrimer());
    expect(result.current.ready).toBe(true);
    expect(result.current.due).toBe(false);
    await unmount();
  });
});
