/**
 * Repertorios (`services/repertorios`, `02-datos-offline.md` §5-§6): varios,
 * con pausas y notas, compatibles con lo que lee MCM App, y los bloques del
 * cantoral como repertorios de solo lectura.
 */
import {
  applySelection,
  duplicate,
  fromShared,
  isEventCopy,
  isPlaylist,
  keepPlayedVoicing,
  newRepertorio,
  parsePacks,
  repertorioFromList,
  repertorioSeconds,
  setItemPart,
  toSelection,
  toShareFields,
  type Repertorio,
  type RepertorioSongItem,
} from '@/services/repertorios/model';
import { RepertoriosStore } from '@/services/repertorios/store';
import { memoryFiles } from '@/services/catalog/filesTypes';

const rep = (): Repertorio => ({
  id: 'r1',
  name: 'Misa',
  items: [
    { category: 'entrada', filename: 'a.cho', notes: '🎺', key: 'Am' },
    { type: 'break', title: 'Homilía', minutes: 5 },
    { category: 'ofertorio', filename: 'b.cho', capo: 2 },
    { category: 'salida', filename: 'c.cho', duration: '3:00' },
  ],
  updatedAt: 1,
});

describe('selección ⇄ repertorio', () => {
  it('toSelection: solo canciones, con tono y cejilla, en orden', () => {
    expect(toSelection(rep())).toEqual([
      expect.objectContaining({ filename: 'a.cho', order: 0, transpose: 0 }),
      expect.objectContaining({
        filename: 'b.cho',
        order: 1,
        capoOverride: 2,
        categoryHint: 'ofertorio',
      }),
      expect.objectContaining({ filename: 'c.cho', order: 2 }),
    ]);
  });

  it('applySelection conserva pausas y notas al reordenar', () => {
    const sel = toSelection(rep());
    // c, a, b
    const reordered = [
      { ...sel[2], order: 0 },
      { ...sel[0], order: 1 },
      { ...sel[1], order: 2 },
    ];
    const next = applySelection(rep(), reordered, 9);
    expect(
      next.items.map((i) => (i.type === 'break' ? '|' : i.filename)),
    ).toEqual(['c.cho', 'a.cho', '|', 'b.cho']);
    expect(next.items[1]).toMatchObject({ notes: '🎺', key: 'Am' });
    expect(next.updatedAt).toBe(9);
  });

  it('applySelection: quitar una canción no se lleva su pausa; añadir va al final', () => {
    const sel = toSelection(rep()).filter((s) => s.filename !== 'b.cho');
    sel.push({
      filename: 'd.cho',
      transpose: 3,
      order: 9,
      addedAt: 0,
      categoryHint: 'comunion',
    });
    const next = applySelection(rep(), sel, 2);
    expect(
      next.items.map((i) => (i.type === 'break' ? '|' : i.filename)),
    ).toEqual(['a.cho', 'c.cho', 'd.cho', '|']);
    expect(next.items[2]).toMatchObject({ category: 'comunion', transpose: 3 });
  });

  it('quitar la cejilla en la selección la quita del repertorio', () => {
    const sel = toSelection(rep()).map((s) => ({ ...s, capoOverride: null }));
    const next = applySelection(rep(), sel, 2);
    expect(
      next.items.find((i) => i.type !== 'break' && i.filename === 'b.cho'),
    ).not.toHaveProperty('capo');
  });
});

it('«sin cejilla» llega también a quien recibe la lista', () => {
  // La canción lleva cejilla 2 en el cantoral y aquí se toca sin ella.
  const mine = rep();
  mine.items = [{ category: 'n', filename: 'b.cho', capo: 0 }];
  const theirs = fromShared(JSON.parse(JSON.stringify(toShareFields(mine))), {
    id: 'r2',
    now: 1,
    source: undefined,
  });
  expect(toSelection(theirs!)[0].capoOverride).toBe(0);
});

describe('una canción que suena dos veces (abre y cierra el bloque)', () => {
  const twice = (): Repertorio => ({
    ...rep(),
    items: [
      { type: 'break', title: 'Saludo' },
      { category: 'n', filename: 'x.cho', title: 'X' },
      { category: 'n', filename: 'b.cho' },
      { type: 'break', title: 'Despedida' },
      { category: 'n', filename: 'x.cho', title: 'X fin', key: 'Bm', capo: 1 },
    ],
  });

  it('cambiar el tono de otra no le pone a la primera lo de la última', () => {
    const sel = toSelection(twice()).map((s) =>
      s.filename === 'b.cho' ? { ...s, transpose: 2 } : s,
    );
    const { items } = applySelection(twice(), sel, 2);
    const [hello, first, b, bye, last] = twice().items;
    expect(items).toEqual([hello, first, { ...b, transpose: 2 }, bye, last]);
  });

  it('al guardarla desde el Atril, cada una con lo suyo', () => {
    const base = twice();
    const songs = base.items
      .filter((i) => i.type !== 'break')
      .map((i) => ({ filename: (i as RepertorioSongItem).filename }));
    const out = repertorioFromList(base, songs, { name: 'Copia', now: 5 });
    expect(out.items).toEqual(base.items);
  });

  it('volver a abrir el bloque conserva el tono tocado en la primera', () => {
    const fresh = twice().items;
    const copy = fresh.map((it, i) => (i === 1 ? { ...it, transpose: 3 } : it));
    expect(keepPlayedVoicing(copy, fresh)).toEqual(copy);
  });
});

describe('bloques del cantoral (songs/packs)', () => {
  const PACKS = {
    'hucha-2026-manana-1': {
      title: 'Mañana 1',
      event: 'Villancicos Solidarios 2026',
      date: '2026-12-19',
      targetMinutes: 60,
      items: [
        {
          category: 'navidad',
          filename: 'himno.cho',
          title: 'Himno',
          key: 'Am',
          capo: 1,
          notes: '🎺',
          duration: '3:20',
        },
        { type: 'break', title: 'Presentación de la hucha', minutes: 3 },
        { filename: '' },
        'basura',
      ],
    },
  };

  it('son repertorios de solo lectura con su evento y fecha', () => {
    const [pack] = parsePacks(PACKS);
    expect(pack).toMatchObject({
      id: 'pack:hucha-2026-manana-1',
      name: 'Mañana 1',
      event: 'Villancicos Solidarios 2026',
      date: '2026-12-19',
      readOnly: true,
      source: { kind: 'pack', ref: 'hucha-2026-manana-1' },
    });
    expect(pack.items).toHaveLength(2);
    expect(repertorioSeconds(pack)).toEqual({
      seconds: 200 + 180,
      unknownSongs: 0,
    });
  });

  it('duplicar un bloque da una copia editable', () => {
    const [pack] = parsePacks(PACKS);
    const copy = duplicate(pack, 5, 'x');
    expect(copy).toMatchObject({
      id: 'x',
      readOnly: undefined,
      name: 'Mañana 1',
    });
    expect(copy.items).toEqual(pack.items);
    expect(copy.items[0]).not.toBe(pack.items[0]);
  });
});

describe('compartir sin romper MCM App', () => {
  it('lleva el songs v2 de siempre y además items', () => {
    const shared = toShareFields(rep());
    expect(shared.songs.map((s) => s.filename)).toEqual([
      'a.cho',
      'b.cho',
      'c.cho',
    ]);
    expect(shared.items).toHaveLength(4);
  });

  it('lee items si vienen y songs si no (lo que sube MCM App)', () => {
    const fromCantoral = fromShared(toShareFields(rep()), {
      id: 'n',
      now: 1,
      source: undefined,
    });
    expect(fromCantoral?.items).toHaveLength(4);
    const fromApp = fromShared(
      {
        name: 'Misa del domingo',
        songs: [
          { filename: 'b.cho', order: 1, transpose: 2, categoryHint: 'x' },
          { filename: 'a.cho', order: 0, transpose: 0, capoOverride: 3 },
          { filename: 'a.cho', order: 2, transpose: 0 },
        ],
      },
      { id: 'n', now: 1, source: { kind: 'cloud', ref: '1234' } },
    );
    expect(fromApp?.name).toBe('Misa del domingo');
    expect(fromApp?.items).toEqual([
      { category: '', filename: 'a.cho', capo: 3 },
      { category: 'x', filename: 'b.cho', transpose: 2 },
    ]);
    expect(fromShared(null, { id: 'n', now: 1, source: undefined })).toBeNull();
  });
});

describe('RepertoriosStore', () => {
  it('la primera vez migra lo de MCM App y lo deja activo', async () => {
    const legacy = {
      ...newRepertorio('Mi repertorio', 1, 'old'),
      items: [{ category: 'a', filename: 'x.cho' }],
    };
    const store = new RepertoriosStore({
      files: memoryFiles(),
      legacy: async () => legacy,
      now: () => 5,
    });
    await store.init();
    expect(store.getState().activeId).toBe('old');
    expect(store.getActive()?.items).toHaveLength(1);
  });

  it('crear, renombrar, activar, borrar; siempre queda uno', async () => {
    const files = memoryFiles();
    const store = new RepertoriosStore({ files, now: () => 5 });
    await store.init();
    const a = store.create('Ensayo');
    expect(store.getState().activeId).toBe(a.id);
    store.rename(a.id, '  Ensayo jueves ');
    expect(store.get(a.id)?.name).toBe('Ensayo jueves');
    for (const r of [...store.getState().list]) store.remove(r.id);
    expect(store.getState().list).toHaveLength(1);
    await store.flush();
    // Lo que queda está en el disco con su índice.
    const index = JSON.parse(files.files.get('indice.json')!);
    expect(index.ids).toEqual([store.getState().list[0].id]);
  });

  it('un bloque no se edita: se duplica', async () => {
    const store = new RepertoriosStore({ files: memoryFiles(), now: () => 5 });
    await store.init();
    const [pack] = parsePacks({ p: { title: 'Mañana 1', items: [] } });
    const copy = store.duplicate(pack);
    expect(copy.readOnly).toBeUndefined();
    expect(store.getState().activeId).toBe(copy.id);
  });

  it('lo guardado se vuelve a leer igual', async () => {
    const files = memoryFiles();
    const a = new RepertoriosStore({ files, now: () => 5 });
    await a.init();
    const r = a.create('Vigilia');
    a.update(r.id, (x) => ({
      ...x,
      items: [{ type: 'break', title: 'Silencio' }],
    }));
    await a.flush();
    const b = new RepertoriosStore({ files, now: () => 6 });
    await b.init();
    expect(b.getState().activeId).toBe(r.id);
    expect(b.getActive()?.items).toEqual([
      { type: 'break', title: 'Silencio' },
    ]);
  });
});

describe('playlists y repertorios de evento (D-24, 12-playlists-y-eventos)', () => {
  /** La copia de trabajo de un bloque, como la deja `useRepertorios.activate`. */
  const workingCopy = (ref: string): Repertorio => ({
    ...newRepertorio('Mañana 1', 7, `b${ref}`),
    source: { kind: 'pack', ref },
    event: 'Villancicos Solidarios 2026',
  });

  it('tocar un bloque NO cambia la playlist adonde va el «+»', async () => {
    const store = new RepertoriosStore({ files: memoryFiles(), now: () => 5 });
    await store.init();
    const misa = store.create('Misa');
    expect(store.getState().playlistId).toBe(misa.id);
    const copy = store.create(workingCopy('manana-1'));
    expect(isEventCopy(copy)).toBe(true);
    expect(store.getState().activeId).toBe(copy.id);
    expect(store.getState().playlistId).toBe(misa.id);
    expect(store.ensurePlaylist().id).toBe(misa.id);
  });

  it('sin ninguna playlist, ensurePlaylist crea una sin tocar lo activo', async () => {
    const files = memoryFiles();
    const store = new RepertoriosStore({ files, now: () => 5 });
    await store.init();
    const first = store.getState().list[0];
    const copy = store.create(workingCopy('manana-1'));
    store.remove(first.id);
    // Borrar la última playlist deja otra vacía, y lo activo sigue siendo el bloque.
    expect(store.getState().activeId).toBe(copy.id);
    const target = store.ensurePlaylist();
    expect(isPlaylist(target)).toBe(true);
    expect(target.name).toBe('Mi playlist');
    expect(store.getState().activeId).toBe(copy.id);
    expect(store.getState().playlistId).toBe(target.id);
    await store.flush();
    expect(JSON.parse(files.files.get('indice.json')!).playlistId).toBe(
      target.id,
    );
  });

  it('activar una playlist la vuelve destino; activar un bloque no', async () => {
    const store = new RepertoriosStore({ files: memoryFiles(), now: () => 5 });
    await store.init();
    const a = store.create('Misa');
    const b = store.create('Ensayo');
    const copy = store.create(workingCopy('tarde-1'));
    store.setActive(a.id);
    expect(store.getState().playlistId).toBe(a.id);
    store.setActive(copy.id);
    expect(store.getState().playlistId).toBe(a.id);
    store.setPlaylist(b.id);
    expect(store.getState().activeId).toBe(copy.id);
    expect(store.getState().playlistId).toBe(b.id);
    // Una copia de trabajo nunca es destino.
    store.setPlaylist(copy.id);
    expect(store.getState().playlistId).toBe(b.id);
  });

  it('duplicar un repertorio de evento da una PLAYLIST (sin el pack de origen)', async () => {
    const store = new RepertoriosStore({ files: memoryFiles(), now: () => 5 });
    await store.init();
    const [pack] = parsePacks({ p: { title: 'Mañana 1', items: [] } });
    const copy = store.duplicate(pack);
    expect(copy.source).toBeUndefined();
    expect(isPlaylist(copy)).toBe(true);
    expect(store.getState().playlistId).toBe(copy.id);
  });

  it('las copias guardadas de antes se sueltan del bloque al cargar', async () => {
    const files = memoryFiles();
    const a = new RepertoriosStore({ files, now: () => 5 });
    await a.init();
    const saved = a.create({
      ...newRepertorio('Copia de Mañana 1', 5, 'mabc123'),
      source: { kind: 'pack', ref: 'manana-1' },
    });
    const copy = a.create(workingCopy('manana-1'));
    await a.flush();
    const b = new RepertoriosStore({ files, now: () => 6 });
    await b.init();
    expect(b.get(saved.id)?.source).toBeUndefined();
    expect(isPlaylist(b.get(saved.id)!)).toBe(true);
    // La copia de trabajo (id `b…`) sigue siendo del bloque.
    expect(b.get(copy.id)?.source).toEqual({ kind: 'pack', ref: 'manana-1' });
    expect(isEventCopy(b.get(copy.id)!)).toBe(true);
  });
});

describe('tono del día de los bloques', () => {
  it('semitonesBetween va por el camino corto y entiende cifrado y latino', () => {
    const { semitonesBetween, keyRoot } = jest.requireActual(
      '@/services/repertorios/model',
    );
    expect(semitonesBetween('C', 'D')).toBe(2);
    expect(semitonesBetween('G', 'Am')).toBe(2);
    expect(semitonesBetween('A', 'G')).toBe(-2);
    expect(semitonesBetween('Do', 'Sol')).toBe(-5);
    expect(semitonesBetween('Mib', 'F#m')).toBe(3);
    expect(semitonesBetween('?', 'C')).toBe(0);
    expect(keyRoot('Bb')).toBe(10);
  });

  it('materialize pone el transporte del día y respeta el que ya hubiera', () => {
    const { materialize } = jest.requireActual('@/services/repertorios/model');
    const r = materialize(
      {
        id: 'p',
        name: 'Bloque',
        items: [
          { category: 'n', filename: 'a.cho', key: 'Am' },
          { category: 'n', filename: 'b.cho', key: 'C', transpose: 1 },
          { type: 'break', title: 'Pausa' },
        ],
        updatedAt: 0,
      },
      () => 'Gm',
    );
    expect(r.items[0].transpose).toBe(2);
    expect(r.items[1].transpose).toBe(1);
  });
});

describe('guardar la lista tocada como repertorio nuevo', () => {
  it('copia del original con el orden nuevo, la canción metida y las marcas', () => {
    const base = rep();
    const copy = repertorioFromList(
      base,
      [
        { filename: 'c.cho' },
        { filename: 'a.cho' },
        { filename: 'x.cho', category: 'navidad', title: 'Nueva' },
      ],
      { name: 'Misa (copia)', now: 50, id: 'r2' },
    );
    expect(copy.id).toBe('r2');
    expect(copy.name).toBe('Misa (copia)');
    const songs = copy.items.filter((i) => i.type !== 'break');
    expect(songs.map((s) => s.filename)).toEqual(['c.cho', 'a.cho', 'x.cho']);
    // Lo del día se queda: nota y tono de «a», duración de «c».
    expect(songs[1]).toMatchObject({ notes: '🎺', key: 'Am' });
    expect(songs[0]).toMatchObject({ duration: '3:00' });
    expect(songs[2]).toMatchObject({ category: 'navidad', title: 'Nueva' });
    // El original no cambia.
    expect(
      base.items.map((i) => ('filename' in i ? i.filename : i.title)),
    ).toEqual(['a.cho', 'Homilía', 'b.cho', 'c.cho']);
  });

  it('sin repertorio de origen (una categoría), uno nuevo con ese nombre', () => {
    const r = repertorioFromList(
      null,
      [{ filename: 'a.cho', category: 'entrada' }],
      {
        name: 'Entrada',
        now: 9,
      },
    );
    expect(r.name).toBe('Entrada');
    expect(r.items).toEqual([{ category: 'entrada', filename: 'a.cho' }]);
  });
});

describe('lo de cada instrumento (parts)', () => {
  it('se guarda, se lee de lo compartido y se quita', () => {
    const rep = fromShared(
      {
        items: [
          {
            category: 'navidad',
            filename: 'a.cho',
            capo: 5,
            parts: { teclado: { transpose: 5, capo: 0 }, nada: 1 },
          },
        ],
      },
      { id: 'r', now: 1, source: undefined },
    )!;
    const song = rep.items[0] as RepertorioSongItem;
    expect(song.parts).toEqual({ teclado: { transpose: 5, capo: 0 } });
    const withViolin = setItemPart(
      rep,
      'a.cho',
      'cuerda',
      { transpose: 5, capo: 0 },
      2,
    );
    expect((withViolin.items[0] as RepertorioSongItem).parts?.cuerda).toEqual({
      transpose: 5,
      capo: 0,
    });
    const none = setItemPart(
      setItemPart(withViolin, 'a.cho', 'cuerda', null, 3),
      'a.cho',
      'teclado',
      null,
      4,
    );
    expect((none.items[0] as RepertorioSongItem).parts).toBeUndefined();
    // Se conservan al tocar la selección (tono, orden…).
    expect(
      (
        applySelection(withViolin, toSelection(withViolin), 5)
          .items[0] as RepertorioSongItem
      ).parts?.cuerda,
    ).toBeTruthy();
  });
});
