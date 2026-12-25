/**
 * Los dos discos del catálogo y de las listas: ficheros en el móvil y el
 * almacén del navegador en la web. Las pruebas del catálogo usan uno en
 * memoria; esto comprueba que los de verdad cumplen lo mismo. Si no, el
 * cantoral y las playlists se guardan «bien» y al volver a abrir no están.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { makeFiles as nativeFiles } from '@/services/catalog/files';
import { makeFiles as webFiles } from '@/services/catalog/files.web';
import { memoryFiles, type CatalogFiles } from '@/services/catalog/filesTypes';

const mockDisk = { files: new Map<string, string>(), dirs: new Set<string>() };

// Un sistema de ficheros quisquilloso como el del iPhone: no crea carpetas al
// escribir, no lee lo que no existe y no mueve encima de otro fichero.
jest.mock('expo-file-system/legacy', () => {
  const inDir = (path: string) =>
    [...mockDisk.dirs].some((d) => path.startsWith(d));
  return {
    documentDirectory: 'file:///docs/',
    makeDirectoryAsync: jest.fn(async (dir: string) => {
      if (mockDisk.dirs.has(dir)) throw new Error('ya existe');
      mockDisk.dirs.add(dir);
    }),
    getInfoAsync: jest.fn(async (path: string) => ({
      exists: mockDisk.files.has(path),
    })),
    readAsStringAsync: jest.fn(async (path: string) => {
      if (!mockDisk.files.has(path)) throw new Error('no existe');
      return mockDisk.files.get(path);
    }),
    writeAsStringAsync: jest.fn(async (path: string, text: string) => {
      if (!inDir(path)) throw new Error('no hay carpeta');
      mockDisk.files.set(path, text);
    }),
    moveAsync: jest.fn(async ({ from, to }: { from: string; to: string }) => {
      if (!mockDisk.files.has(from)) throw new Error('no existe');
      if (mockDisk.files.has(to)) throw new Error('ya hay uno');
      mockDisk.files.set(to, mockDisk.files.get(from)!);
      mockDisk.files.delete(from);
    }),
    deleteAsync: jest.fn(
      async (path: string, opts?: { idempotent?: boolean }) => {
        if (!mockDisk.files.delete(path) && !opts?.idempotent)
          throw new Error('no existe');
      },
    ),
  };
});

beforeEach(async () => {
  mockDisk.files.clear();
  mockDisk.dirs.clear();
  await AsyncStorage.clear();
});

const DISKS: [string, (dir: string) => CatalogFiles][] = [
  ['móvil', nativeFiles],
  ['web', webFiles],
  ['pruebas', () => memoryFiles()],
];

describe.each(DISKS)('disco: %s', (_name, make) => {
  it('lo que no existe es null, no un error', async () => {
    await expect(make('catalogo').read('nada.json')).resolves.toBeNull();
  });

  it('lo escrito se vuelve a leer igual, con acentos y acordes', async () => {
    const files = make('catalogo');
    await files.write('a.json', '{"t":"[SOL]Señor 🎵"}');
    await files.write('a.json', '{"t":"[LA]Señor 🎶"}');
    await expect(files.read('a.json')).resolves.toBe('{"t":"[LA]Señor 🎶"}');
  });

  it('mover pisa el que hubiera y el de origen desaparece', async () => {
    const files = make('catalogo');
    await files.write('a.json', 'viejo');
    await files.write('a.json.tmp', 'nuevo');
    await files.move('a.json.tmp', 'a.json');
    await expect(files.read('a.json')).resolves.toBe('nuevo');
    await expect(files.read('a.json.tmp')).resolves.toBeNull();
  });

  it('borrar quita solo ese, y borrar dos veces no falla', async () => {
    const files = make('catalogo');
    await files.write('a.json', '1');
    await files.write('b.json', '2');
    await files.remove('a.json');
    await files.remove('a.json');
    await expect(files.read('a.json')).resolves.toBeNull();
    await expect(files.read('b.json')).resolves.toBe('2');
  });
});

it.each([
  ['móvil', nativeFiles],
  ['web', webFiles],
] as const)(
  'en %s, el cantoral y las listas no se pisan, y siguen ahí al reabrir',
  async (_name, make) => {
    await make('catalogo').write('indice.json', 'cantoral');
    await make('repertorios').write('indice.json', 'listas');
    // Reabrir: se vuelve a crear sobre la misma carpeta, que ya existe.
    await expect(make('catalogo').read('indice.json')).resolves.toBe(
      'cantoral',
    );
    await expect(make('repertorios').read('indice.json')).resolves.toBe(
      'listas',
    );
  },
);

it('en la web, mover uno que no está no borra el que hay', async () => {
  const files = webFiles('catalogo');
  await files.write('actual.json', 'bueno');
  await files.move('nuevo.json.tmp', 'actual.json');
  await expect(files.read('actual.json')).resolves.toBe('bueno');
});
