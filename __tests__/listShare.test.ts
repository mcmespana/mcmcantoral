/**
 * Lo que sale de la app (`utils/listShare.ts`): el mensaje, el archivo y el
 * enlace sin conexión, y que lo que se manda se pueda volver a abrir.
 */
import type { Repertorio } from '@/services/repertorios';
import { decodeOfflinePlaylist } from '@/utils/offlinePlaylist';
import {
  listFileContent,
  listMessage,
  offlineListUrl,
  offlineResolver,
  parseListFile,
  safeFileName,
  sharedSongs,
} from '@/utils/listShare';

const rep: Repertorio = {
  id: 'r1',
  name: 'Misa del 27',
  updatedAt: 1,
  items: [
    { category: 'entrada', filename: 'noche.cho', transpose: 2, capo: 1 },
    { type: 'break', title: 'Homilía', minutes: 5 },
    { category: 'paz', filename: 'no-esta.cho', title: 'La de fuera' },
  ],
};
const data = {
  entrada: {
    categoryTitle: 'A. Entrada',
    songs: [{ filename: 'noche.cho', title: '12. Noche de paz', key: 'C' }],
  },
};
const find = (it: { filename: string }) =>
  data.entrada.songs.find((s) => s.filename === it.filename) as never;

it('el mensaje lleva títulos, tono y código; nunca archivos', () => {
  const text = listMessage(rep.name, sharedSongs(rep, find), {
    notation: 'ES',
    code: '1234',
  });
  expect(text).toContain('*MISA DEL 27 🎶*');
  expect(text).toContain('1. *Noche de paz*');
  expect(text).toContain('DO→RE');
  expect(text).toContain('2. *La de fuera*');
  expect(text).toContain('/playlist?p=1234');
  expect(text).not.toContain('.cho');
});

it('el archivo se vuelve a abrir igual, con pausas y nombre', () => {
  const read = parseListFile(listFileContent(rep, 5), { now: 9, name: 'x' });
  expect(read?.rep.name).toBe('Misa del 27');
  expect(read?.rep.items).toMatchObject(
    rep.items.map((it) =>
      'filename' in it ? { filename: it.filename } : { title: it.title },
    ),
  );
  // Aparte: con su propio id, y sin enlace a la nube de nadie.
  expect(read?.rep.id).not.toBe('r1');
  expect(read?.rep.link).toBeFalsy();
});

it('entiende los archivos de antes y rechaza lo que no es una lista', () => {
  const opts = { now: 9, name: 'Vieja' };
  expect(
    parseListFile('["a.cho","b.cho"]', opts)?.rep.items.map(
      (i) => 'filename' in i && i.filename,
    ),
  ).toEqual(['a.cho', 'b.cho']);
  expect(parseListFile('no es json', opts)).toBeNull();
  expect(parseListFile('{"version":2,"songs":[]}', opts)).toBeNull();
});

it('el enlace sin conexión se resuelve en otro aparato', () => {
  const url = offlineListUrl(rep, data as never)!;
  const payload = decodeURIComponent(url.split('?d=')[1]);
  const { songs } = decodeOfflinePlaylist(
    payload,
    offlineResolver(data as never),
  );
  expect(songs[0]).toMatchObject({ filename: 'noche.cho', transpose: 2 });
});

it('el nombre del archivo vale en cualquier sitio', () => {
  expect(safeFileName('Misa · 27/12: niños')).toBe('Misa  2712 niños');
  expect(safeFileName('///')).toBe('Playlist');
});

it('el enlace sin conexión no cambia una canción por otra con su mismo número', () => {
  const songs = [
    { filename: 'firmes.cho', title: '20. Firmes en la fe' },
    { filename: 'voz.cho', title: '20. Voz de consuelo' },
  ];
  const himnos = { himnos: { categoryTitle: 'H. Himnos', songs } } as never;
  const mine: Repertorio = {
    ...rep,
    items: [{ category: 'himnos', filename: 'voz.cho' }],
  };
  const payload = decodeURIComponent(
    offlineListUrl(mine, himnos)!.split('?d=')[1],
  );
  const read = decodeOfflinePlaylist(payload, offlineResolver(himnos));
  expect(read.songs.map((s) => s.filename)).toEqual(['voz.cho']);
});
