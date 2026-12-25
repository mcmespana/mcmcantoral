/**
 * «Avisar de un error» en una canción cuyo título lleva puntos: Firebase los
 * rechaza en la ruta y el aviso no salía.
 */
import { act, render, screen } from '@testing-library/react-native';
import ReportBugsModal from '@/components/ReportBugsModal';

let mockFalla = false;
const mockSent: { path: string; data: { songTitle: string } }[] = [];
jest.mock('@/services/firebaseWrites', () => ({
  pushWithRetry: async (path: string, data: never) => {
    if (mockFalla) throw new Error('Network request failed');
    mockSent.push({ path, data });
  },
}));
jest.mock('@/components/BottomSheet', () => ({
  __esModule: true,
  default: ({ children }: { children: unknown }) => children,
}));
jest.mock('@/components/sheet/sheetScroll', () => ({
  __esModule: true,
  default: ({ children }: { children: unknown }) => children,
}));
jest.mock('@/components/ui/icons', () => ({ MaterialIcons: () => null }));
jest.mock('@/components/ui/SegmentedControl', () => () => null);
jest.mock('@/components/ui/AppTextField', () => () => null);
let mockPress: () => Promise<void>;
jest.mock('@/components/ui/AppPrimaryButton', () => (p: never) => {
  mockPress = (p as { onPress: typeof mockPress }).onPress;
  return null;
});
jest.mock('@/contexts/AppSettingsContext', () => ({
  useAppSettings: () => ({ settings: { choirName: '' } }),
}));

it.each([
  ['12. Quien llega a probar...', 'Quien llega a probar'],
  ['Ven / Señor', 'Ven   Señor'],
  ['...', 'Sin título'],
])('«%s» se manda, con su título entero', async (title, key) => {
  await render(
    <ReportBugsModal
      visible
      onClose={() => {}}
      songTitle={title}
      line={{ index: 1, text: 'la' }}
    />,
  );
  await act(async () => mockPress());
  const last = mockSent.at(-1)!;
  expect(last.path).toBe(`songs/fallitos/catZotros/${key}`);
  expect(last.data.songTitle).toBe(title);
});

it('si no se puede mandar, se dice y no se cierra', async () => {
  mockFalla = true;
  const onClose = jest.fn();
  await render(
    <ReportBugsModal
      visible
      onClose={onClose}
      line={{ index: 1, text: 'a' }}
    />,
  );
  await act(async () => mockPress());
  mockFalla = false;
  expect(screen.getByText(/No se pudo enviar/)).toBeTruthy();
  expect(onClose).not.toHaveBeenCalled();
});
