/**
 * El Atril según el ancho (`utils/songWorkspace.ts`): qué paneles salen de
 * serie, cuándo se acoplan y que la letra nunca se quede sin sitio.
 */
import {
  DOCK_MIN_WIDTH,
  MIN_SHEET_WIDTH,
  setlistFor,
  songWorkspace,
  togglePanel,
  type WorkspaceInput,
} from '@/utils/songWorkspace';

const base: WorkspaceInput = {
  width: 1180,
  hasList: true,
  isMaster: false,
  listPref: null,
  consolePref: null,
  readerMode: false,
};

describe('songWorkspace', () => {
  it('móvil y iPad en vertical: los paneles flotan y empiezan cerrados', () => {
    for (const width of [390, 744, 834, DOCK_MIN_WIDTH - 1]) {
      const ws = songWorkspace({ ...base, width, isMaster: true });
      expect(ws.docked).toBe(false);
      expect(ws.listOpen).toBe(false);
      expect(ws.consoleOpen).toBe(false);
      // Flotando, el panel nunca es más ancho que la pantalla.
      expect(ws.listWidth).toBeLessThan(width);
      expect(ws.consoleWidth).toBeLessThan(width);
    }
  });

  it('iPad en horizontal: la lista sale abierta si hay por dónde pasar', () => {
    const ws = songWorkspace(base);
    expect(ws.docked).toBe(true);
    expect(ws.listOpen).toBe(true);
    expect(ws.consoleOpen).toBe(false);
    expect(songWorkspace({ ...base, hasList: false }).listOpen).toBe(false);
  });

  it('quien dirige tiene la consola abierta; la lista, si cabe holgada', () => {
    const ipad = songWorkspace({ ...base, isMaster: true });
    expect(ipad.consoleOpen).toBe(true);
    expect(ipad.listOpen).toBe(false);
    const pro = songWorkspace({ ...base, width: 1366, isMaster: true });
    expect(pro.consoleOpen).toBe(true);
    expect(pro.listOpen).toBe(true);
  });

  it('la consola solo es de quien dirige', () => {
    expect(songWorkspace({ ...base, consolePref: true }).consoleOpen).toBe(
      false,
    );
  });

  it('«Solo la letra» lo cierra todo', () => {
    const ws = songWorkspace({
      ...base,
      width: 1366,
      isMaster: true,
      readerMode: true,
    });
    expect(ws.listOpen).toBe(false);
    expect(ws.consoleOpen).toBe(false);
  });

  it('con los dos abiertos, la letra no baja del mínimo', () => {
    for (const width of [1000, 1024, 1133, 1180, 1194, 1366, 1440]) {
      const ws = songWorkspace({
        ...base,
        width,
        isMaster: true,
        listPref: true,
        consolePref: true,
      });
      const used =
        (ws.listOpen ? ws.listWidth : 0) +
        (ws.consoleOpen ? ws.consoleWidth : 0);
      expect(width - used).toBeGreaterThanOrEqual(MIN_SHEET_WIDTH);
    }
  });

  it('abrir uno cuando no caben los dos cierra el otro', () => {
    const ws = songWorkspace({ ...base, width: 1024, isMaster: true });
    expect(ws.consoleOpen).toBe(true);
    expect(togglePanel('list', ws, 1024)).toEqual({
      listPanel: true,
      consolePanel: false,
    });
    // Con sitio para los dos, solo cambia el que se toca.
    const pro = songWorkspace({
      ...base,
      width: 1366,
      isMaster: true,
      listPref: false,
    });
    expect(togglePanel('list', pro, 1366)).toEqual({ listPanel: true });
    expect(togglePanel('console', pro, 1366)).toEqual({ consolePanel: false });
  });
});

describe('setlistFor: qué enseña la Lista', () => {
  const nav = [
    { filename: 'a.cho', title: '1. Ande', key: 'Sol', capo: 3 },
    { filename: 'b.cho', title: '2. Noche de paz', key: 'Re' },
  ];
  const base = { selectionName: 'Repertorio', fromSelection: false };

  it('una sola canción: no hay lista', () => {
    expect(setlistFor({ ...base, navigationList: [nav[0]] })).toBeNull();
  });

  it('la lista con la que se abrió, sin el número delante', () => {
    const l = setlistFor({ ...base, navigationList: nav, currentIndex: 1 })!;
    expect(l.title).toBe('Lista');
    expect(l.current).toBe(1);
    expect(l.selectable).toBe(true);
    expect(l.rows[0]).toEqual({
      key: 'a.cho',
      title: 'Ande',
      sub: 'Sol · cejilla 3',
    });
    expect(l.caption).toBeUndefined();
  });

  it('las marcas de empieza / solo de cada canción, en su fila (también siguiendo)', () => {
    const leadsFor = (f: string) =>
      f === 'a.cho'
        ? { intro: ['viento' as const], solo: ['guitarra' as const] }
        : undefined;
    const l = setlistFor({ ...base, navigationList: nav, leadsFor })!;
    expect(l.rows[0]).toMatchObject({
      intro: '🎺',
      solo: '🎸',
      leadsLabel: 'empieza viento; solo de guitarras',
    });
    expect(l.rows[1].intro).toBeUndefined();
    const f = setlistFor({
      ...base,
      leadsFor,
      followed: {
        name: 'Directo',
        items: [
          { category: 'n', filename: 'a.cho' },
          { category: 'n', filename: 'b.cho' },
        ],
      },
    })!;
    expect(f.selectable).toBe(false);
    expect(f.rows[0].intro).toBe('🎺');
  });

  it('desde la selección lleva su nombre; dirigiendo, el del repertorio', () => {
    expect(
      setlistFor({ ...base, fromSelection: true, navigationList: nav })!.title,
    ).toBe('Repertorio');
    const m = setlistFor({
      ...base,
      navigationList: nav,
      masterRepertorioName: 'Mañana 1',
    })!;
    expect(m.title).toBe('Mañana 1');
    expect(m.caption).toBe('Tocar una la manda a todos');
  });

  it('siguiendo: el repertorio de quien dirige, solo para mirar', () => {
    const l = setlistFor({
      ...base,
      navigationList: [nav[0]],
      followed: {
        name: 'Tarde',
        items: [
          { category: 'n', filename: 'a.cho', title: 'A', transpose: 2 },
          { category: 'n', filename: 'b.cho', title: 'B', capo: 1 },
        ],
      },
      followedIndex: 0,
    })!;
    expect(l.title).toBe('Tarde');
    expect(l.selectable).toBe(false);
    expect(l.rows.map((r) => r.sub)).toEqual([expect.any(String), 'cejilla 1']);
  });

  it('una suelta: la lista se queda, con su sitio y la suelta arriba', () => {
    const l = setlistFor({
      ...base,
      navigationList: nav,
      anchor: 0,
      looseTitle: '7. Adeste fideles',
    })!;
    expect(l.current).toBe(-1);
    expect(l.anchor).toBe(0);
    expect(l.loose).toBe('Adeste fideles');
  });

  it('siguiendo: si suena una fuera del repertorio, se dice', () => {
    const l = setlistFor({
      ...base,
      followed: {
        name: 'Tarde',
        items: [
          { category: 'n', filename: 'a.cho', title: 'A' },
          { category: 'n', filename: 'b.cho', title: 'B' },
        ],
      },
      followedIndex: -1,
      followedSongTitle: 'Adeste',
    })!;
    expect(l.loose).toBe('Adeste');
  });
});
