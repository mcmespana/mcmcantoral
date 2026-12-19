/**
 * La revisión automática (`services/mapeo/revisar.ts`) con el mapeo de
 * Edificio Hucha 2026: lo que tiene que encontrar sin IA.
 */
import { leerMapeo } from '@/services/mapeo/importar';
import { HUCHA_2026_MD } from '@/services/mapeo/hucha2026';
import {
  arreglosAplicables,
  entradasMesa,
  pendientes,
  paraIa,
  revisar,
  tomaMesa,
} from '@/services/mapeo/revisar';
import { parseMapeo, type Canal } from '@/services/mapeo/model';

const b = leerMapeo(HUCHA_2026_MD);
const hs = revisar(b);
const txt = (re: RegExp) => hs.filter((h) => re.test(h.txt));

it('IP22 en dos canales distintos es un error (Chica 2 y Trompeta)', () => {
  const [h] = txt(/IP22/);
  expect(h.nivel).toBe('error');
  expect(h.canales).toEqual(['s1c2', 's1c22']);
  expect(hs[0].nivel).toBe('error');
});

it('«#23» del violín choca con IP23 (aviso: es una suposición)', () => {
  const [h] = txt(/entrada IP23/);
  expect(h.nivel).toBe('aviso');
  expect(txt(/«#21» es la toma física/)[0]).toMatchObject({
    nivel: 'duda',
    fix: { c: 's1c19', campo: 'mesa', valor: '#21 - IP21' },
  });
});

describe('«#N» es la toma física y «IPN» el canal', () => {
  const sec = {
    id: 's1',
    t: 'Entradas → Banco F',
    k: 'entradas' as const,
    o: 1,
    banco: 'F',
  };
  const canal = (id: string, o: number, x: Partial<Canal>): Canal => ({
    id,
    s: 's1',
    o,
    b: 0,
    n: String(o),
    origen: id,
    ...x,
  });
  const de = (...canales: Canal[]) => revisar({ secciones: [sec], canales });

  it('«#12 - IP29» va al IP29 y se enchufa en la 12', () => {
    expect(entradasMesa('#12 - IP29')).toEqual({
      keys: ['IP29'],
      guess: false,
    });
    expect(entradasMesa('#23 IP19')).toEqual({ keys: ['IP19'], guess: false });
    expect(
      tomaMesa(canal('a', 1, { destino: 'Manguera', mesa: '#12 - IP29' })),
    ).toEqual({ toma: 12, guess: false });
    expect(
      tomaMesa(canal('a', 1, { destino: 'Mesa #9', mesa: 'IP9' })),
    ).toEqual({ toma: 9, guess: false });
    expect(tomaMesa(canal('a', 1, { destino: 'Mesa', mesa: 'IP12' }))).toEqual({
      toma: 12,
      guess: true,
    });
  });

  it('lo que llega por QU-PAC no ocupa tomas; las estéreo tampoco', () => {
    expect(
      tomaMesa(
        canal('a', 1, { destino: 'QU-PAC', manguera: 'D2', mesa: 'IP2' }),
      ),
    ).toBeNull();
    expect(
      tomaMesa(canal('a', 1, { destino: 'Mang Jack', mesa: 'IP39-40' })),
    ).toBeNull();
    expect(
      de(
        canal('chica', 1, {
          destino: 'QU-PAC',
          manguera: 'D2',
          mesa: 'IP2',
          medio: 'Shure Beta',
        }),
        canal('guitarra', 2, {
          destino: 'Manguerini',
          manguera: 'B3',
          mesa: '#2 - IP38',
          medio: 'DI',
        }),
      ),
    ).toEqual([]);
  });

  it('dos canales en la misma toma: error si las dos lo dicen, aviso si se supone', () => {
    const tom = canal('tom', 1, {
      destino: 'Manguera',
      manguera: 'A9',
      mesa: '#12 - IP29',
      medio: 'SM57',
    });
    const uke = canal('uke', 2, {
      destino: 'Mesa',
      mesa: 'IP12',
      medio: 'Inalámbrico',
    });
    const [h] = de(tom, uke).filter((x) => /toma física #12/.test(x.txt));
    expect(h).toMatchObject({ nivel: 'aviso', canales: ['tom', 'uke'] });
    const otra = { ...uke, mesa: '#12 - IP31' };
    expect(
      de(tom, otra).find((x) => /toma física #12/.test(x.txt))?.nivel,
    ).toBe('error');
    expect(
      de(tom, { ...uke, mesa: '#24 - IP12' }).filter((x) => /toma/.test(x.txt)),
    ).toEqual([]);
  });
});

it('«IP39-4o»: una letra o donde va un cero, con su arreglo', () => {
  expect(txt(/IP39-4o/)[0].fix?.valor).toBe('IP39-40');
  expect(entradasMesa('IP39-4o')).toEqual({
    keys: ['IP39', 'IP40'],
    guess: false,
  });
});

it('las dudas del propio documento', () => {
  const dudas = hs.filter((h) => h.nivel === 'duda').map((h) => h.txt);
  expect(dudas.join('\n')).toMatch(/«¿B2\?»/);
  expect(dudas.join('\n')).toMatch(/«B4\?»/);
  expect(dudas.join('\n')).toMatch(/Tom 1.*«\?\?»/);
  expect(dudas.join('\n')).toMatch(/Presentador.*«\.»/);
});

it('lo raro de cada fila: MTX 2 que dice MTX1, mesa con manguera, toms sin DCA', () => {
  expect(txt(/MTX 2.*MTX1/)).toHaveLength(1);
  expect(
    txt(/directo a la mesa pero tiene canal de manguera «¿B2\?»/),
  ).toHaveLength(1);
  expect(txt(/Tom 1.*Tom 2.*Tom 3.*sin DCA.*DCA 1/)).toHaveLength(1);
});

it('OH R comparte el «2 x Ambientales Rhode» de OH L: no es un canal sin micro', () => {
  expect(txt(/OH R/)).toEqual([]);
});

it('lo que da igual deja de salir; lo que alguien mira, no', () => {
  const m = parseMapeo('x', {});
  const all = pendientes(
    {
      ...m,
      ...b,
      hz: {
        [hs[0].id]: { s: 'ignorado', at: 1 },
        [hs[1].id]: { s: 'mirando', at: 1, by: 'DP' },
      },
    },
    hs,
  );
  expect(all.find((h) => h.id === hs[0].id)).toBeUndefined();
  expect(all).toHaveLength(hs.length - 1);
});

it('el texto para la IA lleva los ids de los canales y lo ya visto', () => {
  const t = paraIa(b, hs.slice(0, 1));
  expect(t).toMatch(
    /s1c2: #2; origen=Unidireccional 2 \(Chica 2\); destino=QU-PAC; manguera=D2; mesa=IP22/,
  );
  expect(t).toMatch(/Ya detectado/);
});

it('arreglos en bloque: solo los que cambian algo, uno por campo', () => {
  const c = { id: 'a', s: 's1', o: 1, b: 0, origen: 'Bajo', mesa: '#21' };
  const canales = new Map([[c.id, c]]);
  const hz = (id: string, valor: string, cid = 'a') => ({
    id,
    nivel: 'aviso' as const,
    txt: id,
    canales: [cid],
    fix: { c: cid, campo: 'mesa' as const, valor },
  });
  const r = arreglosAplicables(
    [
      hz('uno', 'IP21'),
      hz('dos', 'IP22'),
      hz('igual', '#21'),
      hz('otro', 'IP1', 'zz'),
      { id: 'sin', nivel: 'duda', txt: 'x', canales: [] },
    ],
    canales,
  );
  expect(r.map((x) => x.id)).toEqual(['uno']);
});
