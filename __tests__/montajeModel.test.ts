import {
  copyTitle,
  createMontaje,
  dateLabel,
  duplicateDoc,
  initials,
  myTeams,
  nextMark,
  normalizeUrl,
  parseDayInput,
  parseIndex,
  parseMontaje,
  peopleSuggestions,
  pctLabel,
  progressOf,
  removeTeam,
  renameSite,
  moveItemsToSite,
  planDrop,
  reorderRows,
  setIn,
  siteGroups,
  sitesOf,
  doneOf,
  statsOf,
  summaryLine,
  teamStats,
  tripItems,
  unitsLabel,
  withSite,
  healthOf,
  type Change,
  type ItemMark,
  type Montaje,
} from '@/services/montaje/model';
import {
  categoryFromText,
  importChanges,
  materialToCsv,
  parseMaterialCsv,
} from '@/services/montaje/csv';

/** Aplica cambios de `datos` a un JSON, como el almacén. */
function applied(raw: unknown, changes: Change[]): unknown {
  return changes
    .filter((c) => c.scope === 'datos')
    .reduce((acc, c) => setIn(acc, c.path, c.value), raw);
}

const RAW = {
  v: 1,
  phase: 'montaje',
  items: {
    a: {
      name: 'Micro inalámbrico',
      units: 4,
      site: 'Iglesia',
      cat: 'audio',
      order: 1,
    },
    b: {
      name: 'Mesa de mezclas',
      units: 1,
      site: 'Almacén',
      cat: 'audio',
      order: 2,
    },
    c: {
      name: 'Cable XLR 10 m',
      units: 12,
      site: 'Iglesia',
      cat: 'cables',
      order: 3,
    },
    d: { name: 'Foco PAR', units: 6, site: 'Iglesia', cat: 'luces', order: 4 },
    e: {
      name: 'Tarima',
      units: 2,
      site: 'Almacén',
      cat: 'escenario',
      order: 5,
    },
    x: { units: 3 }, // sin nombre: fuera
  },
  marks: {
    ida: {
      a: { s: 'ok', n: 3, by: 'DP', at: 10 },
      b: { s: 'lost', at: 11 },
      d: { s: 'skip', at: 12 },
      e: { s: 'ok', at: 13 },
      zz: { s: 'raro' },
    },
  },
  teams: {
    t1: {
      name: 'Escenario',
      functions: 'Montar tarima',
      people: ['Ana', 'David Pérez'],
      order: 1,
    },
    t2: { name: 'FOH', people: { 0: 'Luis' }, order: 2 },
  },
  tasks: {
    k1: { team: 't1', phase: 'montaje', text: 'Montar tarima', order: 1 },
    k2: {
      team: 't1',
      phase: 'montaje',
      text: 'Conectar al rack',
      with: 't2',
      order: 2,
    },
    k3: { team: 't1', phase: 'desmontaje', text: 'Recoger tarima', order: 3 },
    k4: { team: 'nadie', phase: 'montaje', text: 'Huérfana', order: 4 },
  },
  taskMarks: { k1: { by: 'AN', at: 20 } },
  docs: {
    d1: { title: 'Rider', url: 'https://drive.example/rider', order: 1 },
  },
  notes: { n1: { text: 'El cuadro está detrás del altar', at: 5 } },
};

const m = (): Montaje => parseMontaje('vs26', RAW);

describe('parseMontaje', () => {
  it('lee sin fiarse: fuera lo que no tiene nombre, las marcas raras y las tareas sin equipo', () => {
    const x = m();
    expect(x.items.map((i) => i.id)).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect(x.marks.ida.zz).toBeUndefined();
    expect(x.marks.ida.a).toEqual({ s: 'ok', n: 3, by: 'DP', at: 10 });
    expect(x.tasks.map((t) => t.id)).toEqual(['k1', 'k2', 'k3']);
    expect(x.tasks[1].with).toBe('t2');
    // Las personas llegan como array o como objeto de RTDB.
    expect(x.teams[1].people).toEqual(['Luis']);
  });

  it('nada o basura: un montaje vacío en montaje', () => {
    expect(parseMontaje('z', null)).toMatchObject({
      phase: 'montaje',
      items: [],
      teams: [],
    });
  });
});

describe('material', () => {
  it('a la vuelta solo entra lo que se llevó, con las unidades cogidas', () => {
    const x = m();
    expect(tripItems(x, 'vuelta').map((i) => i.id)).toEqual(['a', 'c', 'e']);
    const g = siteGroups(x, 'vuelta');
    const micro = g[0].rows.find((r) => r.item.id === 'a');
    expect(micro?.expected).toBe(3);
  });

  it('cuenta lo hecho sobre lo que hay que llevar', () => {
    const s = statsOf(m(), 'ida');
    expect(s).toMatchObject({
      total: 5,
      ok: 2,
      lost: 1,
      skip: 1,
      pending: 1,
      partial: 1,
    });
    // El micro va a medias («3 de 4»): cuenta como cogido, no como hecho.
    expect(s.pct).toBeCloseTo(1 / 4);
    expect(summaryLine(s, 'ida')).toBe(
      'Falta 1 · 1 no encontrado · 1 no se lleva',
    );
  });

  it('«Todo cogido» cuando no falta nada', () => {
    expect(
      summaryLine(
        { total: 3, ok: 2, skip: 1, lost: 0, pending: 0, partial: 0, pct: 1 },
        'ida',
      ),
    ).toBe('Todo cogido · 1 no se lleva');
    expect(
      summaryLine(
        { total: 2, ok: 1, skip: 0, lost: 1, pending: 0, partial: 0, pct: 0.5 },
        'vuelta',
      ),
    ).toBe('1 sin volver');
  });

  it('con algo a medias («3 de 4») no dice «Todo cogido»', () => {
    const x = parseMontaje('x', {
      items: { a: { name: 'Micro', units: 4 }, b: { name: 'Pie' } },
      marks: { ida: { a: { s: 'ok', n: 3, at: 1 }, b: { s: 'ok', at: 1 } } },
    });
    const s = statsOf(x, 'ida');
    expect(s).toMatchObject({ pending: 0, lost: 0, partial: 1 });
    expect(summaryLine(s, 'ida')).toBe('1 a medias');
    expect(s.pct).toBe(0.5);
    expect(progressOf(x).mat).toBe(0.5);
    expect(doneOf(s)).toBe(1);
  });

  it('por sitio, con lo que no aparece arriba, lo cogido a medias aparte y lo cogido al final', () => {
    const g = siteGroups(m(), 'ida');
    expect(g.map((x) => x.site)).toEqual(['Iglesia', 'Almacén']);
    // «a» lleva 3 de 4: no baja con lo cogido, va arriba (aún falta una).
    expect(g[0].rows.map((r) => r.item.id)).toEqual(['a', 'c', 'd']);
    expect(g[0].rows.map((r) => r.partial)).toEqual([true, false, false]);
    expect(g[1].rows.map((r) => r.state)).toEqual(['lost', 'ok']);
    expect(unitsLabel(g[0].rows[0])).toBe('3 de 4');
    expect(unitsLabel(g[0].rows[1])).toBe('×12');
  });

  it('«solo lo que falta» deja lo pendiente, lo no encontrado y lo cogido a medias', () => {
    const g = siteGroups(m(), 'ida', { onlyMissing: true });
    expect(g.map((x) => x.rows.map((r) => r.item.id))).toEqual([
      ['a', 'c'],
      ['b'],
    ]);
  });
});

describe('mover material de sitio', () => {
  const ids = (x: Montaje) =>
    reorderRows(x).map((r) => (r.k === 'site' ? `#${r.site}` : r.item.id));
  const after = (cs: Change[]) =>
    parseMontaje('vs26', applied(RAW, cs) as typeof RAW);

  it('la lista para ordenar: por sitio y por orden', () => {
    expect(ids(m())).toEqual(['#Iglesia', 'a', 'c', 'd', '#Almacén', 'b', 'e']);
  });

  it('«Mover a…»: al final del otro sitio, en su orden', () => {
    const x = after(moveItemsToSite('vs26', m(), ['a', 'c', 'b'], 'Almacén'));
    expect(ids(x)).toEqual(['#Iglesia', 'd', '#Almacén', 'b', 'e', 'a', 'c']);
    expect(moveItemsToSite('vs26', m(), ['b'], 'Almacén')).toEqual([]);
    // A un sitio nuevo, también.
    const y = after(moveItemsToSite('vs26', m(), ['d'], 'Furgo'));
    expect(ids(y)).toEqual([
      '#Iglesia',
      'a',
      'c',
      '#Almacén',
      'b',
      'e',
      '#Furgo',
      'd',
    ]);
  });

  it('arrastrar a otro sitio: entre sus vecinas, sin mover los sitios', () => {
    const rows = reorderRows(m());
    // «c» (2) entre «b» y «e»: en la lista sin «c», «e» está en el 5.
    const x = after(planDrop('vs26', m(), rows, 2, 5));
    expect(ids(x)).toEqual(['#Iglesia', 'a', 'd', '#Almacén', 'b', 'c', 'e']);
    // «e» (6) arriba del todo de Iglesia: sigue siendo el primer sitio.
    const y = after(planDrop('vs26', m(), rows, 6, 1));
    expect(ids(y)).toEqual(['#Iglesia', 'e', 'a', 'c', 'd', '#Almacén', 'b']);
    // «b» (5) encima de la cabecera de Almacén: pasa al final de Iglesia, y
    // Almacén sigue después aunque se haya ido su primera cosa.
    const z = after(planDrop('vs26', m(), rows, 5, 4));
    expect(ids(z)).toEqual(['#Iglesia', 'a', 'c', 'd', 'b', '#Almacén', 'e']);
    // Una cabecera no se arrastra.
    expect(planDrop('vs26', m(), rows, 0, 3)).toEqual([]);
  });
});

describe('equipos', () => {
  it('cuenta las tareas de cada fase', () => {
    expect(teamStats(m(), 't1', 'montaje')).toEqual({
      total: 2,
      done: 1,
      pct: 0.5,
    });
    expect(teamStats(m(), 't1', 'desmontaje').done).toBe(0);
  });

  it('va bien / justo / le falta mucho', () => {
    expect(healthOf(0.85)).toBe('bien');
    expect(healthOf(0.5)).toBe('justo');
    expect(healthOf(0.1)).toBe('falta');
  });

  it('tu equipo por tu nombre del coro (sin tildes; vale el nombre de pila)', () => {
    expect(myTeams(m(), 'david pérez').map((t) => t.id)).toEqual(['t1']);
    expect(myTeams(m(), 'David').map((t) => t.id)).toEqual(['t1']);
    expect(myTeams(m(), 'luis garcía').map((t) => t.id)).toEqual(['t2']);
    expect(myTeams(m(), '')).toEqual([]);
  });

  it('quitar un equipo quita sus tareas y sus marcas', () => {
    const raw = applied(RAW, removeTeam('vs26', m(), 't1'));
    const x = parseMontaje('vs26', raw);
    expect(x.teams.map((t) => t.id)).toEqual(['t2']);
    expect(x.tasks).toEqual([]);
    expect(x.taskMarks.k1).toBeUndefined();
  });

  it('autocompleta personas desde dos letras', () => {
    const pool = ['Ana Ruiz', 'Andrés', 'David Pérez', 'Pere'];
    expect(peopleSuggestions(pool, 'a')).toEqual([]);
    expect(peopleSuggestions(pool, 'an')).toEqual(['Ana Ruiz', 'Andrés']);
    expect(peopleSuggestions(pool, 'pe')).toEqual(['David Pérez', 'Pere']);
    expect(peopleSuggestions(pool, 'an', ['ana ruiz'])).toEqual(['Andrés']);
  });

  it('iniciales', () => {
    expect(initials('David Pérez Gil')).toBe('DP');
    expect(initials('ana')).toBe('A');
    expect(initials('  ')).toBeUndefined();
  });
});

describe('duplicar', () => {
  it('se lleva material, equipos sin personas, tareas, enlaces y notas; sin marcas', () => {
    const x = parseMontaje('vs27', duplicateDoc(m()));
    expect(x.items).toHaveLength(5);
    expect(x.marks.ida).toEqual({});
    expect(x.teams[0]).toMatchObject({
      name: 'Escenario',
      functions: 'Montar tarima',
      people: [],
    });
    expect(x.tasks).toHaveLength(3);
    expect(x.taskMarks).toEqual({});
    expect(x.docs).toHaveLength(1);
    expect(x.notes).toHaveLength(1);
    expect(x.phase).toBe('montaje');
  });

  it('lo añadido sobre la marcha pasa a la lista', () => {
    const raw = setIn(RAW, ['items', 'a', 'extra'], true);
    expect(parseMontaje('v', raw).items[0].extra).toBe(true);
    const copy = parseMontaje('w', duplicateDoc(parseMontaje('v', raw)));
    expect(copy.items[0].extra).toBeUndefined();
  });

  it('crear: índice y datos', () => {
    const c = createMontaje({
      id: 'n',
      title: 'Villancicos 2027',
      archived: false,
      createdAt: 1,
      updatedAt: 1,
    });
    expect(c.map((x) => [x.scope, x.path])).toEqual([
      ['lista', []],
      ['datos', []],
    ]);
    expect(c[0].value).toEqual({
      title: 'Villancicos 2027',
      createdAt: 1,
      updatedAt: 1,
    });
  });
});

describe('índice', () => {
  it('vigentes por fecha y archivados aparte', () => {
    const { active, archived } = parseIndex({
      a: { title: 'Sin fecha', updatedAt: 3 },
      b: { title: 'Navidad', date: '2026-12-19' },
      c: { title: 'Pascua', date: '2026-04-05', archived: true },
      d: { title: 'Samuel', date: '2026-12-08' },
      e: { nada: 1 },
    });
    expect(active.map((x) => x.id)).toEqual(['d', 'b', 'a']);
    expect(archived.map((x) => x.id)).toEqual(['c']);
  });

  it('lo hecho para pintar la lista', () => {
    expect(progressOf(m())).toEqual({ mat: 0.25, tasks: 0.5 });
    expect(pctLabel(0.996)).toBe('99 %');
    expect(pctLabel(1)).toBe('100 %');
  });
});

describe('fechas', () => {
  const now = new Date(2026, 11, 5);
  it('lee lo que se teclea', () => {
    expect(parseDayInput('19/12/2026', now)).toBe('2026-12-19');
    expect(parseDayInput('19-12-26', now)).toBe('2026-12-19');
    expect(parseDayInput('19/12', now)).toBe('2026-12-19');
    // Sin año y ya pasado: el que viene.
    expect(parseDayInput('6/1', now)).toBe('2027-01-06');
    expect(parseDayInput('31/2/2026', now)).toBeNull();
    expect(parseDayInput('mañana', now)).toBeNull();
  });
  it('la pinta corta', () => {
    expect(dateLabel('2026-12-19')).toBe('19 dic 2026');
    expect(dateLabel('19/12')).toBeUndefined();
  });
});

describe('CSV', () => {
  it('con cabecera, en cualquier orden, con ; y comillas', () => {
    const { rows, skipped } = parseMaterialCsv(
      '﻿Nombre;Unidades;Sitio;Categoría;Notas\n' +
        '"Micro ""SM58""";4;Iglesia;Sonido;con pinza\n' +
        ';2;Iglesia;Luces;\n' +
        'Regleta;x;Almacén;;\n',
    );
    expect(skipped).toBe(1);
    expect(rows).toEqual([
      {
        site: 'Iglesia',
        cat: 'audio',
        name: 'Micro "SM58"',
        units: 4,
        note: 'con pinza',
      },
      { site: 'Almacén', cat: 'cables', name: 'Regleta', units: 1 },
    ]);
  });

  it('sin cabecera: sitio, categoría, nombre, unidades, nota', () => {
    const { rows } = parseMaterialCsv(
      'Iglesia,Vídeo,Proyector,1,\r\nSala,,Atril,3,ojo',
    );
    expect(rows).toEqual([
      { site: 'Iglesia', cat: 'video', name: 'Proyector', units: 1 },
      { site: 'Sala', cat: 'escenario', name: 'Atril', units: 3, note: 'ojo' },
    ]);
  });

  it('una columna: una lista de cosas', () => {
    expect(
      parseMaterialCsv('Tarima\nFoco LED\n').rows.map((r) => [r.name, r.cat]),
    ).toEqual([
      ['Tarima', 'escenario'],
      ['Foco LED', 'luces'],
    ]);
  });

  it('ida y vuelta: exportar e importar da lo mismo', () => {
    const csv = materialToCsv(m());
    const { rows } = parseMaterialCsv(csv);
    expect(rows.map((r) => [r.site, r.cat, r.name, r.units])).toEqual(
      m().items.map((i) => [i.site, i.cat, i.name, i.units]),
    );
  });

  it('categorías de texto libre', () => {
    expect(categoryFromText('Cables XLR')).toBe('cables');
    expect(categoryFromText('Pantalla LED')).toBe('video');
    expect(categoryFromText('Guitarra')).toBe('instrumentos');
    expect(categoryFromText('Botiquín')).toBe('otros');
  });

  it('añadir actualiza lo que ya estaba; sustituir lo quita todo antes', () => {
    let n = 0;
    const makeId = () => `new${++n}`;
    const rows = [
      {
        site: 'iglesia',
        cat: 'audio' as const,
        name: 'micro inalambrico',
        units: 6,
      },
      { site: 'Sala', cat: 'otros' as const, name: 'Botiquín', units: 1 },
    ];
    const added = parseMontaje(
      'v',
      applied(RAW, importChanges('v', m(), rows, 'add', makeId)),
    );
    expect(added.items).toHaveLength(6);
    expect(added.items.find((i) => i.id === 'a')?.units).toBe(6);
    expect(added.marks.ida.a).toBeDefined();

    const replaced = parseMontaje(
      'v',
      applied(RAW, importChanges('v', m(), rows, 'replace', makeId)),
    );
    expect(replaced.items.map((i) => i.name)).toEqual([
      'micro inalambrico',
      'Botiquín',
    ]);
    expect(replaced.marks.ida).toEqual({});
  });
});

describe('copyTitle', () => {
  it('el año que viene si lo lleva; si no, «(copia)»', () => {
    expect(copyTitle('Villancicos Solidarios 2026')).toBe(
      'Villancicos Solidarios 2027',
    );
    expect(copyTitle('Encuentro 2026 · Madrid')).toBe(
      'Encuentro 2027 · Madrid',
    );
    expect(copyTitle('Samuel')).toBe('Samuel (copia)');
  });
});

describe('enlaces de la documentación', () => {
  it('añade https y rechaza lo que no se puede abrir', () => {
    expect(normalizeUrl('drive.google.com/x')).toBe(
      'https://drive.google.com/x',
    );
    expect(normalizeUrl(' https://a.es ')).toBe('https://a.es');
    expect(normalizeUrl('mailto:a@b.es')).toBe('mailto:a@b.es');
    expect(normalizeUrl('javascript:alert(1)')).toBeNull();
    expect(normalizeUrl('hola que tal')).toBeNull();
    expect(normalizeUrl('localhost')).toBeNull();
    expect(normalizeUrl('')).toBeNull();
  });
});

describe('nota rápida del material (usuario, 06/12/2026: no se guardaba)', () => {
  const stamp = { by: 'DP', at: 50 };

  it('una cosa pendiente guarda la nota (marca `pending`) y sale en la lista', () => {
    const mark = nextMark(
      undefined,
      null,
      { note: ' Está en la furgo ' },
      stamp,
    );
    expect(mark).toEqual({
      s: 'pending',
      by: 'DP',
      at: 50,
      note: 'Está en la furgo',
    });
    const x = parseMontaje('vs26', {
      ...RAW,
      marks: { ida: { ...RAW.marks.ida, c: mark } },
    });
    expect(x.marks.ida.c?.note).toBe('Está en la furgo');
    const row = siteGroups(x, 'ida')
      .flatMap((g) => g.rows)
      .find((r) => r.item.id === 'c');
    expect(row?.state).toBe('pending');
    expect(row?.mark?.note).toBe('Está en la furgo');
    // Sigue contando como pendiente.
    expect(statsOf(x, 'ida').pending).toBe(1);
  });

  it('marcar desde el check de la fila o dejarla pendiente no se come la nota', () => {
    const prev: ItemMark = { s: 'pending', note: 'Falta una pila', at: 1 };
    expect(nextMark(prev, 'ok', {}, stamp)).toEqual({
      s: 'ok',
      by: 'DP',
      at: 50,
      note: 'Falta una pila',
    });
    const ok: ItemMark = { s: 'ok', n: 2, note: 'Falta una pila', at: 1 };
    expect(nextMark(ok, null, {}, stamp)?.s).toBe('pending');
  });

  it('borrar la nota de una cosa pendiente quita la marca; sin nota no hay marca pendiente', () => {
    const prev: ItemMark = { s: 'pending', note: 'x', at: 1 };
    expect(nextMark(prev, null, { note: '' }, stamp)).toBeNull();
    expect(
      parseMontaje('z', { marks: { ida: { a: { s: 'pending', at: 1 } } } })
        .marks.ida.a,
    ).toBeUndefined();
  });
});

describe('sitios del material (usuario, 06/12/2026: ni crear ni renombrar)', () => {
  it('renombrar reescribe el sitio en todas sus cosas y en nada más', () => {
    const x = m();
    const changes = renameSite('vs26', x, 'Iglesia', '  Templo ');
    const ids = x.items.filter((i) => i.site === 'Iglesia').map((i) => i.id);
    expect(changes).toHaveLength(ids.length);
    expect(changes.length).toBeGreaterThan(0);
    for (const c of changes) {
      expect(c.path.slice(0, 2)).toEqual(['items', c.path[1]]);
      expect(ids).toContain(c.path[1]);
      expect((c.value as { site: string }).site).toBe('Templo');
    }
    const after = parseMontaje(
      'vs26',
      changes.reduce<unknown>((raw, c) => setIn(raw, c.path, c.value), RAW),
    );
    expect(sitesOf(after)).toContain('Templo');
    expect(sitesOf(after)).not.toContain('Iglesia');
    // Las marcas no se tocan: van por id de cosa.
    expect(after.marks.ida).toEqual(x.marks.ida);
  });

  it('nombre vacío o igual: nada que escribir', () => {
    expect(renameSite('vs26', m(), 'Iglesia', '  ')).toEqual([]);
    expect(renameSite('vs26', m(), 'Iglesia', 'Iglesia')).toEqual([]);
  });

  it('un sitio recién creado sale entre los elegibles aunque no tenga cosas', () => {
    expect(withSite(['Iglesia'], 'Furgo')).toEqual(['Iglesia', 'Furgo']);
    expect(withSite(['Iglesia'], 'Iglesia')).toEqual(['Iglesia']);
    expect(withSite(['Iglesia'])).toEqual(['Iglesia']);
  });
});
