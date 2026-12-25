/**
 * Fallos del mapeo de direcciones encontrados en el repaso del 16/12/2026
 * (`docs/planes/fork-cantoral/14-mapeo-de-direcciones.md` §9): cada uno con
 * su caso, para que no vuelva.
 */
import { memoryFiles } from '@/services/catalog/filesTypes';
import { MapeoStore, type MapeoRemote } from '@/services/mapeo/store';
import {
  cambiarCanal,
  claveFirebase,
  crearMapeo,
  huella,
  marcaDe,
  marcar,
  marcarHallazgo,
  parseMapeo,
  ponerCanal,
  ponerNota,
  reemplazarContenido,
  setIn,
  tipoDe,
  type Canal,
  type Change,
  type Hallazgo,
  type Mapeo,
} from '@/services/mapeo/model';
import { leerMapeo } from '@/services/mapeo/importar';
import { iaNuevos, pendientes, revisar } from '@/services/mapeo/revisar';
import { colaPrueba } from '@/services/mapeo/vistas';
import { HUCHA_2026_MD } from '@/services/mapeo/hucha2026';

/** Aplica los cambios de `datos` de un mapeo a un objeto (como Firebase). */
function aplicar(raw: unknown, changes: Change[], id = 'm'): unknown {
  let r = raw;
  for (const c of changes)
    if (c.scope === 'datos' && c.id === id) r = setIn(r, c.path, c.value);
  return r;
}

function hucha(): { raw: unknown; m: Mapeo } {
  const doc = leerMapeo(HUCHA_2026_MD);
  const raw = aplicar(
    {},
    crearMapeo(
      {
        id: 'm',
        title: 'Hucha',
        archived: false,
        createdAt: 0,
        updatedAt: 0,
      },
      doc,
    ),
  );
  return { raw, m: parseMapeo('m', raw) };
}

describe('claves que Firebase no acepta', () => {
  it('una columna «Obs.» o «Pie/Soporte» se guarda con una clave válida', () => {
    const md = `| # | Origen | Destino | Canal Mesa | Obs. | Pie/Soporte |
| - | - | - | - | - | - |
| 1 | Voz 1 | Mesa | IP1 | ojo | pie alto |`;
    const doc = leerMapeo(md);
    const c = doc.canales[0];
    expect(c.extra).toEqual({ Obs: 'ojo', 'Pie-Soporte': 'pie alto' });
    expect(claveFirebase('a.b#c$d[e]f/g')).toBe('abcdef-g');
    expect(claveFirebase('...')).toBe('Columna');
  });

  it('lo que ya estaba en la cola con una clave mala también se manda', async () => {
    let connCb: ((v: boolean) => void) | null = null;
    const writes: Record<string, unknown>[] = [];
    const remote: MapeoRemote = {
      watchIndex: (cb) => (cb(null), () => {}),
      watchDoc: (_id, cb) => (cb(null), () => {}),
      watchConnected: (cb) => ((connCb = cb), cb(false), () => {}),
      async write(updates) {
        const malas = JSON.stringify(updates).match(/"[^"]*[.#$[\]][^"]*":/);
        if (malas) throw new Error(`invalid key ${malas[0]}`);
        writes.push(updates);
      },
    };
    const files = memoryFiles();
    // Una cola de antes del arreglo, con la clave tal cual.
    await files.write(
      'cola.json',
      JSON.stringify([
        {
          scope: 'datos',
          id: 'm',
          path: ['can', 's1c1'],
          value: { s: 's1', o: 1, b: 0, origen: 'Voz', extra: { 'Obs.': 'x' } },
          op: 'a-1',
          at: 1,
        },
      ]),
    );
    const store = new MapeoStore({ files, remote, retryMs: 1 });
    await store.init();
    expect(store.getState().pending).toBe(1);
    connCb!(true);
    await new Promise((r) => setTimeout(r, 0));
    expect(store.getState().pending).toBe(0);
    expect(writes[0]['datos/m/can/s1c1']).toMatchObject({
      extra: { Obs: 'x' },
    });
  });

  it('sin el mapeo abierto no se escribe un progreso a ceros', async () => {
    let connCb: ((v: boolean) => void) | null = null;
    const writes: Record<string, unknown>[] = [];
    const remote: MapeoRemote = {
      watchIndex: (cb) => (cb(null), () => {}),
      watchDoc: (_id, cb) => (cb(null), () => {}),
      watchConnected: (cb) => ((connCb = cb), cb(false), () => {}),
      async write(updates) {
        writes.push(updates);
      },
    };
    const store = new MapeoStore({ files: memoryFiles(), remote });
    await store.init();
    store.apply([marcar('m', 's1c1', 'con', 5, 'DP')]);
    connCb!(true);
    await new Promise((r) => setTimeout(r, 0));
    expect(Object.keys(writes[0])).not.toContain('lista/m/pct');
  });
});

describe('volver a importar', () => {
  it('las notas, las marcas y lo de la IA siguen a su canal (o se van)', () => {
    const { raw, m } = hucha();
    const bajo = m.canales.find((c) => c.origen === 'Bajo')!;
    expect(bajo.id).toBe('s1c19');
    let r = aplicar(raw, [
      ponerNota('m', { id: 'n1', at: 1, txt: 'zumba', k: 'nota', c: bajo.id }),
      marcarHallazgo('m', `hash:${bajo.id}`, 'ignorado', 1, 'DP', 'x'),
      marcar('m', bajo.id, 'ok', 1, 'DP'),
    ]);
    r = setIn(r, ['ia'], {
      estado: 'listo',
      pedido: 1,
      items: [{ id: 'ia-1', nivel: 'aviso', txt: 'x', canales: [bajo.id] }],
    });
    const antes = parseMapeo('m', r);
    // Una fila nueva arriba: todo baja un puesto.
    const md = HUCHA_2026_MD.replace(
      '| 1 | Unidireccional 1 (Jesús)',
      '| 0 | Nueva |  |  | IP40 | SM58 |  |\n| 1 | Unidireccional 1 (Jesús)',
    );
    const despues = parseMapeo(
      'm',
      aplicar(r, reemplazarContenido('m', antes, leerMapeo(md))),
    );
    const bajo2 = despues.canales.find((c) => c.origen === 'Bajo')!;
    expect(bajo2.id).toBe('s1c20');
    expect(despues.estado[bajo2.id]?.s).toBe('ok');
    expect(despues.notas.find((n) => n.id === 'n1')?.c).toBe(bajo2.id);
    expect(Object.keys(despues.hz)).toEqual([`hash:${bajo2.id}`]);
    expect(despues.ia).toBeUndefined();
  });
});

describe('volver a importar con nombres repetidos', () => {
  const doc = (filas: string) =>
    leerMapeo(`| # | Origen | Destino | Canal Mesa | Medio |
| - | - | - | - | - |
${filas}`);
  const crear = (filas: string) => {
    const meta = { id: 'm', title: 'M', archived: false };
    const cambios = crearMapeo(
      { ...meta, createdAt: 0, updatedAt: 0 },
      doc(filas),
    );
    return aplicar({}, cambios);
  };
  const estados = (raw: unknown, filas: string) => {
    const r = aplicar(
      raw,
      reemplazarContenido('m', parseMapeo('m', raw), doc(filas)),
    );
    const m = parseMapeo('m', r);
    return m.canales.map((c) => m.estado[c.id]?.s);
  };

  it('dos canales que se llaman igual no se quedan los dos con lo del último', () => {
    const filas = `| 1 | Coro | QU-PAC | IP1 | SM58 |
| 2 | Coro | QU-PAC | IP2 | SM58 |`;
    let raw = crear(filas);
    raw = aplicar(raw, [
      marcar('m', 's1c1', 'falla', 1, 'DP'),
      marcar('m', 's1c2', 'ok', 1, 'DP'),
    ]);
    expect(estados(raw, filas)).toEqual(['falla', 'ok']);
    // Si una fila nueva se mete en medio, el nuevo entra sin marca.
    expect(
      estados(
        raw,
        `| 1 | Coro | QU-PAC | IP1 | SM58 |
| 2 | Coro | QU-PAC | IP9 | SM58 |
| 3 | Coro | QU-PAC | IP2 | SM58 |`,
      ),
    ).toEqual(['falla', undefined, 'ok']);
  });
});

describe('lo que no cuadra', () => {
  const h = (p: Partial<Hallazgo>): Hallazgo => ({
    id: 'x',
    nivel: 'duda',
    txt: 'a',
    canales: ['c1'],
    ...p,
  });

  it('una marca vale para lo que se marcó, no para otra cosa en el mismo sitio', () => {
    const m = { hz: { x: { s: 'ignorado' as const, at: 1, f: huella('a') } } };
    expect(marcaDe(m, h({ txt: 'a' }))?.s).toBe('ignorado');
    expect(marcaDe(m, h({ txt: 'otra cosa' }))).toBeUndefined();
    // Las de antes (sin huella), siempre.
    expect(
      marcaDe({ hz: { x: { s: 'ignorado', at: 1 } } }, h({})),
    ).toBeTruthy();
  });

  it('de la IA solo se quita lo que trae el mismo arreglo que la app', () => {
    const { m } = hucha();
    const app = revisar(m);
    const conFix = app.find((x) => x.fix)!;
    const sinFix = app.find((x) => !x.fix && x.canales.length === 1)!;
    const ia: Hallazgo[] = [
      { ...conFix, id: 'ia-a', txt: 'lo mismo', src: 'ia' },
      { id: 'ia-b', nivel: 'error', txt: 'otra cosa', canales: sinFix.canales },
    ];
    const conIa: Mapeo = {
      ...m,
      ia: { estado: 'listo', pedido: 1, items: ia },
    };
    expect(iaNuevos(conIa, app).map((x) => x.id)).toEqual(['ia-b']);
    expect(pendientes(conIa, app).some((x) => x.id === 'ia-b')).toBe(true);
  });
});

describe('tipo de canal', () => {
  it('«Unidireccional 10 (Piano)» es una voz; «Pianos», un instrumento', () => {
    const c = (origen: string): Canal => ({
      id: 'c',
      s: 's',
      o: 1,
      b: 0,
      origen,
      mesa: 'IP1',
    });
    expect(tipoDe(c('Unidireccional 10 (Piano)'))).toBe('voz');
    expect(tipoDe(c('Pianos'))).toBe('instrumento');
    expect(tipoDe(c('Guit Acus #2 (INAL3)'))).toBe('instrumento');
    expect(tipoDe(c('Equipo (Guitarra)'))).toBe('instrumento');
  });
});

describe('importar HTML', () => {
  it('una celda combinada hacia abajo no corre las columnas', () => {
    const html = `<table>
<tr><td>#</td><td>Origen</td><td>Canal Mesa</td><td>Medio</td><td>DCA</td></tr>
<tr><td>15</td><td>OH L</td><td>IP6</td><td rowspan="2"><p>2 x</p><p>Rhode</p></td><td>1</td></tr>
<tr><td>16</td><td>OH R</td><td>IP7</td><td>1</td></tr>
</table>`;
    const [a, b] = leerMapeo(html).canales;
    expect(a.medio).toBe('2 x Rhode');
    expect(b.medio).toBeUndefined();
    expect(b.dca).toBe('1');
  });
});

describe('cambiar un canal', () => {
  it('va campo a campo: dos cambios a la vez en campos distintos no se pisan', () => {
    const a: Canal = { id: 'c', s: 's', o: 1, b: 0, origen: 'Voz', dca: '5' };
    const ch = cambiarCanal('m', a, {
      ...a,
      medio: 'SM58',
      extra: { Pie: 'x' },
    });
    expect(ch.map((c) => c.path.join('/'))).toEqual([
      'can/c/medio',
      'can/c/extra/Pie',
    ]);
    const raw = aplicar(
      aplicar({ sec: { s: { t: 'E', k: 'entradas', o: 1 } } }, [
        ponerCanal('m', a),
      ]),
      [...ch, ...cambiarCanal('m', a, { ...a, dca: '6' })],
    );
    expect(parseMapeo('m', raw).canales[0]).toMatchObject({
      medio: 'SM58',
      dca: '6',
    });
  });
});

describe('prueba de línea', () => {
  it('lo que falla vuelve a la cola, pero se puede saltar', () => {
    const { raw } = hucha();
    const m = parseMapeo('m', aplicar(raw, [marcar('m', 's1c1', 'falla', 1)]));
    expect(colaPrueba(m)[0].id).toBe('s1c1');
    expect(colaPrueba(m, new Set(['s1c1']))[0].id).not.toBe('s1c1');
  });
});
