/**
 * Compartir una playlist en un archivo o en un enlace sin conexión y abrirla
 * en otro aparato, pasando por la elección de archivo y por `useImportList`.
 *
 * Si esto se rompe: a quien se la mandan por WhatsApp no le llega, le llega
 * sin pausas o sin tonos, o un archivo estropeado le toca las que ya tenía.
 */
import { Platform } from 'react-native';
import { renderHook } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { explainImportError, useImportList } from '@/hooks/useImportList';
import {
  repertoriosStore,
  type Repertorio,
  type RepertorioItem,
} from '@/services/repertorios';
import { memoryFiles } from '@/services/catalog/filesTypes';
import type { SongsData } from '@/utils/filterSongsData';
import { pickListFile, saveListFile } from '@/utils/listFiles';
import { listFileContent, offlineListUrl } from '@/utils/listShare';
import { FakeRtdb } from './helpers/rtdbFake';

const mockDisk = new Map<string, string>();
jest.mock('expo-file-system/legacy', () => ({
  cacheDirectory: 'file:///cache/',
  documentDirectory: 'file:///docs/',
  EncodingType: { UTF8: 'utf8' },
  makeDirectoryAsync: jest.fn(async () => undefined),
  getInfoAsync: jest.fn(async (p: string) => ({ exists: mockDisk.has(p) })),
  deleteAsync: jest.fn(async (p: string) => void mockDisk.delete(p)),
  moveAsync: jest.fn(async ({ from, to }: { from: string; to: string }) => {
    mockDisk.set(to, mockDisk.get(from)!);
    mockDisk.delete(from);
  }),
  writeAsStringAsync: jest.fn(
    async (p: string, text: string) => void mockDisk.set(p, text),
  ),
  readAsStringAsync: jest.fn(async (p: string) => {
    if (!mockDisk.has(p)) throw new Error('no existe');
    return mockDisk.get(p);
  }),
}));
jest.mock('expo-sharing', () => ({ shareAsync: jest.fn(async () => {}) }));
jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));
jest.mock('@/utils/analytics', () => ({ trackEvent: jest.fn() }));
jest.mock('@/utils/logger', () => ({
  logger: {
    debug: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  },
}));
const mockWho = { deviceId: 'yo' };
jest.mock('@/hooks/useListSync', () => ({ useWho: () => mockWho }));
jest.mock('@/hooks/useListVocab', () => {
  const { listVocab } = jest.requireActual('@/utils/vocab');
  const vocab = listVocab('normal');
  return { useListVocab: () => vocab };
});
/** El cantoral de quien la recibe. */
const mockCatalog = {
  entrada: {
    categoryTitle: 'Entrada',
    songs: [
      { title: '05. Vienen con alegría', filename: 'vienen.cho' },
      { title: '12. Juntos', filename: 'juntos.cho' },
    ],
  },
  navidad: {
    categoryTitle: 'Navidad',
    songs: [{ title: 'Noche de paz', filename: 'noche.cho' }],
  },
};
jest.mock('@/hooks/useCatalog', () => ({
  useCatalogSongs: () => ({ data: mockCatalog }),
}));

const catalogo = mockCatalog as unknown as SongsData;
const ITEMS: RepertorioItem[] = [
  { category: 'entrada', filename: 'juntos.cho', title: 'Juntos', capo: 2 },
  { type: 'break', title: 'Homilía', minutes: 10 },
  {
    category: 'navidad',
    filename: 'noche.cho',
    title: 'Noche de paz',
    transpose: -3,
    notes: 'bajito',
  },
];
const lista = (over: Partial<Repertorio> = {}): Repertorio => ({
  id: 'mia',
  name: 'Misa del gallo',
  date: '2026-12-24',
  items: ITEMS,
  updatedAt: 1,
  ...over,
});
/** Lo que elige la persona en el selector de archivos. */
const elige = (name: string, uri: string) =>
  (DocumentPicker.getDocumentAsync as jest.Mock).mockResolvedValue({
    canceled: false,
    assets: [{ name, uri }],
  });

const traer = async () => (await renderHook(() => useImportList())).result;

beforeEach(async () => {
  mockDisk.clear();
  jest.clearAllMocks();
  await AsyncStorage.clear();
  repertoriosStore.__reset(memoryFiles());
  await repertoriosStore.init();
});

describe('en un archivo .mcm', () => {
  it('se guarda, se comparte y se abre entera en otro móvil', async () => {
    await saveListFile('Misa 24/12: ¡gallo!', listFileContent(lista(), 1));
    const [uri] = (Sharing.shareAsync as jest.Mock).mock.calls[0];
    expect(uri).toBe('file:///cache/Misa 2412 gallo.mcm');

    elige('Misa 2412 gallo.mcm', uri);
    const file = await pickListFile();
    const rep = (await traer()).current.file(file!);
    expect(rep).toMatchObject({ name: 'Misa del gallo', date: '2026-12-24' });
    expect(rep.items).toEqual(ITEMS);
    // Entra aparte, queda abierta y no es la de nadie en la nube.
    expect(repertoriosStore.getState().activeId).toBe(rep.id);
    expect(rep.link).toBeUndefined();
  });

  it('las antiguas (solo nombres de archivo) toman el nombre del fichero', async () => {
    mockDisk.set('file:///x', JSON.stringify(['noche.cho', 'juntos.cho']));
    elige('Ensayo viejo.mcmsongs', 'file:///x');
    const rep = (await traer()).current.file((await pickListFile())!);
    expect(rep.name).toBe('Ensayo viejo');
    expect(rep.items.map((i) => 'filename' in i && i.filename)).toEqual([
      'noche.cho',
      'juntos.cho',
    ]);
  });

  it('otro tipo de archivo se rechaza sin leerlo; cancelar no es un error', async () => {
    elige('foto.jpg', 'file:///foto');
    await expect(pickListFile()).rejects.toThrow('Elige un archivo .mcm');
    expect(FileSystem.readAsStringAsync).not.toHaveBeenCalled();
    (DocumentPicker.getDocumentAsync as jest.Mock).mockResolvedValue({
      canceled: true,
      assets: null,
    });
    await expect(pickListFile()).resolves.toBeNull();
  });

  it.each([
    ['cortado a medias', listFileContent(lista(), 1).slice(0, 80)],
    ['vacío', ''],
    ['que no es una playlist', '{"hola":1}'],
    ['solo con pausas', '{"items":[{"type":"break","title":"Lectura"}]}'],
  ])('uno %s se dice y no toca las que tenías', async (_, text) => {
    const antes = repertoriosStore.getState();
    const bring = await traer();
    expect(() => bring.current.file({ name: 'x', text })).toThrow(
      'Ese archivo no tiene canciones',
    );
    expect(repertoriosStore.getState()).toBe(antes);
  });

  it('abrir dos veces el mismo no machaca la primera, ya cambiada', async () => {
    const bring = await traer();
    const text = listFileContent(lista(), 1);
    const una = bring.current.file({ name: 'x', text });
    repertoriosStore.rename(una.id, 'Con lo mío');
    const dos = bring.current.file({ name: 'x', text });
    expect(dos.id).not.toBe(una.id);
    expect(repertoriosStore.get(una.id)!.name).toBe('Con lo mío');
  });
});

describe('en un archivo, desde la web', () => {
  const os = Platform.OS;
  const g = globalThis as unknown as { document?: unknown };
  const antes = g.document;
  afterEach(() => {
    Platform.OS = os;
    g.document = antes;
  });

  /** El `<input type="file">` del navegador; `usa` hace de persona. */
  interface Input {
    click: () => void;
    files?: unknown[];
    onchange?: () => void;
    oncancel?: () => void;
  }
  const navegador = (usa: (input: Input) => void) => {
    Platform.OS = 'web';
    g.document = {
      createElement: () => {
        const input: Input = { click: () => usa(input) };
        return input;
      },
    };
  };

  it('lee el elegido, y cerrar la ventana no deja nada colgado', async () => {
    navegador((input) => {
      input.files = [{ name: 'Misa.MCM', text: async () => 'contenido' }];
      input.onchange!();
    });
    await expect(pickListFile()).resolves.toEqual({
      name: 'Misa',
      text: 'contenido',
    });
    navegador((input) => input.oncancel!());
    await expect(pickListFile()).resolves.toBeNull();
  });
});

describe('en un enlace sin conexión', () => {
  const carga = (url: string) => decodeURIComponent(url.split('?d=')[1]);

  it('llega con su orden, tono y cejilla, con el cantoral de quien la abre', async () => {
    const url = offlineListUrl(lista(), catalogo)!;
    const rep = (await traer()).current.offline(carga(url));
    expect(rep.items).toEqual([
      { category: 'entrada', filename: 'juntos.cho', capo: 2 },
      expect.objectContaining({ filename: 'noche.cho', transpose: -3 }),
    ]);
    expect(repertoriosStore.getState().activeId).toBe(rep.id);
  });

  it.each(['1~A999~_no-esta.cho', '1', 'cualquier cosa'])(
    'con un enlace que no dice nada aquí (%s) no crea una lista vacía',
    async (payload) => {
      const antes = repertoriosStore.getState();
      const bring = await traer();
      expect(() => bring.current.offline(payload)).toThrow(
        'No hemos encontrado sus canciones aquí',
      );
      expect(repertoriosStore.getState()).toBe(antes);
    },
  );
});

it('con un código, recién abierta la app, espera a tener lo que ya había', async () => {
  const db = new FakeRtdb();
  db.install();
  db.put('playlistShares/1234', {
    name: 'La del coro',
    updatedAt: 5,
    items: ITEMS,
  });
  const disco = memoryFiles();
  repertoriosStore.__reset(disco);
  await repertoriosStore.init();
  repertoriosStore.create(lista());
  await repertoriosStore.flush();
  // Se cierra y se abre desde el enlace.
  repertoriosStore.__reset(disco);
  const rep = await (await traer()).current.code('1234');
  await repertoriosStore.flush();
  repertoriosStore.__reset(disco);
  await repertoriosStore.init();
  expect(repertoriosStore.get(rep.id)!.items).toEqual(ITEMS);
  expect(repertoriosStore.get('mia')!.items).toEqual(ITEMS);
});

describe('lo que se dice cuando no sale', () => {
  it('sin red, que lo intente luego; lo nuestro, tal cual', () => {
    expect(explainImportError(new Error('timeout'))).toMatch(/No hay conexión/);
    expect(explainImportError(new Error('Ese coro ya no existe'))).toBe(
      'Ese coro ya no existe',
    );
  });

  it('un error técnico de Firebase no se le enseña a nadie', () => {
    const e = Object.assign(new Error('PERMISSION_DENIED: x'), {
      code: 'PERMISSION_DENIED',
    });
    expect(explainImportError(e)).toBe(
      'No se ha podido traer. Prueba otra vez.',
    );
    expect(explainImportError(undefined)).toBe(
      'No se ha podido traer. Prueba otra vez.',
    );
  });
});
