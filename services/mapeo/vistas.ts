/**
 * Las vistas del mapeo (`14-mapeo-de-direcciones.md` §6), en lógica pura:
 *
 * - **Mesa**: cada banco con sus bloques de faders (de cuatro en cuatro, como
 *   en la mesa de verdad), los huecos libres incluidos; los DCA con los
 *   canales que llevan dentro; las tablas de la mesa.
 * - **Escenario**: por caja (QU-PAC, Manguera, Manguerini…) y por su canal
 *   (D2, A13…), en orden natural; lo que va directo a la mesa
 *   (inalámbricos, ordenador) aparte; y las salidas, por dónde salen.
 * - **Buscar**: «¿dónde está el cable 2?» — por número de canal (D2, IP2,
 *   F2…), por nombre, por micro…
 *
 * `__tests__/mapeoVistas.test.ts`.
 */
import {
  dcaMaster,
  dcasDe,
  enDuda,
  esLibre,
  esVirtual,
  estadoDe,
  faderLabel,
  fold,
  natural,
  partes,
  puntoDe,
  seccionesPorId,
  sinDuda,
  type Canal,
  type Estado,
  type Mapeo,
  type Seccion,
} from './model';

type Contenido = Pick<Mapeo, 'secciones' | 'canales'>;

export interface Banco {
  sec: Seccion;
  bloques: Canal[][];
}

/** Las secciones de un tipo con sus canales en bloques. */
export function bancos(m: Contenido, k: Seccion['k'] = 'entradas'): Banco[] {
  return m.secciones
    .filter((s) => s.k === k)
    .map((sec) => {
      const bloques: Canal[][] = [];
      for (const c of m.canales.filter((x) => x.s === sec.id)) {
        (bloques[c.b] ??= []).push(c);
      }
      return { sec, bloques: bloques.filter(Boolean) };
    });
}

export interface GrupoEscenario {
  key: string;
  caja: string;
  directo: boolean;
  /** Salidas (altavoces, monitores) o entradas. */
  k: 'entradas' | 'salidas';
  canales: Canal[];
}

/** Por caja y canal, para quien monta en el escenario. */
export function escenario(m: Contenido): GrupoEscenario[] {
  const sec = seccionesPorId(m);
  const grupos = new Map<string, GrupoEscenario>();
  for (const c of m.canales) {
    const s = sec.get(c.s);
    if (!s || s.k === 'tabla' || esVirtual(c, s.k)) continue;
    const p = puntoDe(c, s.k);
    const k = s.k === 'salidas' ? 'salidas' : 'entradas';
    const key = `${k}|${p?.key ?? 'sin'}`;
    const g = grupos.get(key) ?? {
      key,
      caja: p?.caja ?? 'Sin conexión',
      directo: p?.directo ?? false,
      k,
      canales: [],
    };
    g.canales.push(c);
    grupos.set(key, g);
  }
  const canalDe = (c: Canal) => {
    const s = sec.get(c.s);
    return puntoDe(c, s?.k)?.canal ?? '';
  };
  for (const g of grupos.values()) {
    g.canales.sort(
      (a, b) =>
        natural(canalDe(a) || '~', canalDe(b) || '~') ||
        natural(sinDuda(a.mesa), sinDuda(b.mesa)),
    );
  }
  return [...grupos.values()].sort(
    (a, b) =>
      Number(a.k === 'salidas') - Number(b.k === 'salidas') ||
      Number(a.directo) - Number(b.directo) ||
      b.canales.length - a.canales.length ||
      a.caja.localeCompare(b.caja, 'es'),
  );
}

export interface DcaInfo {
  n: number;
  /** El nombre de la tabla de DCA («Unis Chicas»). */
  nombre?: string;
  /** El botón de la mesa donde está, si la tabla lo dice. */
  boton?: string;
  /** Los canales que van a este DCA. */
  canales: Canal[];
  /** Dónde está su tira (E1…). */
  tiras: string[];
}

/** Cada DCA con sus canales: lo que hay que meter en cada uno al hacer la escena. */
export function dcas(m: Contenido): DcaInfo[] {
  const sec = seccionesPorId(m);
  const out = new Map<number, DcaInfo>();
  const get = (n: number) => {
    const cur = out.get(n) ?? { n, canales: [], tiras: [] };
    out.set(n, cur);
    return cur;
  };
  const tabla = m.secciones.find(
    (s) => s.k === 'tabla' && /^dca/i.test(s.cols?.[0] ?? s.t),
  );
  if (tabla) {
    const cols = tabla.cols ?? [];
    const iN = cols.findIndex((h) => /^n[ºo°]?\.?$/i.test(h.trim()));
    const iB = cols.findIndex((h) => /bot/i.test(h));
    for (const c of m.canales.filter((x) => x.s === tabla.id)) {
      const n = Number(c.vals?.[iN >= 0 ? iN : 1]);
      if (!Number.isFinite(n) || n <= 0) continue;
      const d = get(n);
      d.nombre = c.vals?.[0] || undefined;
      const b = iB >= 0 ? c.vals?.[iB] : undefined;
      if (b) d.boton = b;
    }
  }
  for (const c of m.canales) {
    const s = sec.get(c.s);
    if (s?.k !== 'entradas') continue;
    const master = dcaMaster(c);
    if (master !== undefined) {
      const d = get(master);
      const f = faderLabel(c, s);
      if (f && !d.tiras.includes(f)) d.tiras.push(f);
      if (!d.nombre) d.nombre = c.origen.replace(/^dca\s*/i, '') || undefined;
      continue;
    }
    if (esVirtual(c, s.k)) continue;
    for (const n of dcasDe(c)) {
      const d = get(n);
      if (!d.canales.some((x) => x.id === c.id)) d.canales.push(c);
    }
  }
  return [...out.values()].sort((a, b) => a.n - b.n);
}

export interface Resultado {
  c: Canal;
  /** Por qué sale: «Caja D2», «Mesa IP22», «Fader F2», «Nombre»… */
  por: string;
  /** Coincidencia exacta de un canal (va primero). */
  exacto: boolean;
}

/**
 * «¿Dónde está el cable 2?». Un número suelto busca en todos los canales
 * (D2, A2, IP2, F2, OUT 2…); un código («D2», «IP22») busca ese; lo demás,
 * en el nombre, la persona y el micro.
 */
export function buscar(m: Contenido, q: string): Resultado[] {
  const query = fold(q).replace(/\s+/g, ' ').trim();
  if (!query) return [];
  const sec = seccionesPorId(m);
  const soloNum = /^\d+$/.test(query);
  const code = query.replace(/\s+/g, '');
  const out: Resultado[] = [];
  const norm = (v?: string) => fold(sinDuda(v)).replace(/\s+/g, '');
  const numDe = (v?: string) => /(\d+)\D*$/.exec(sinDuda(v))?.[1];
  for (const c of m.canales) {
    const s = sec.get(c.s);
    if (!s || s.k === 'tabla') continue;
    const f = faderLabel(c, s);
    const campos: [string, string | undefined][] = [
      ['Caja', c.manguera],
      ['Mesa', c.mesa],
      ['Fader', f],
    ];
    let hit: Resultado | null = null;
    const pors = campos
      .filter(
        ([, v]) => !!v && (soloNum ? numDe(v) === query : norm(v) === code),
      )
      .map(([por, v]) => `${por} ${v}`);
    if (pors.length) hit = { c, por: pors.join(' · '), exacto: true };
    if (!hit && soloNum && c.n === query && !f) {
      hit = { c, por: `Nº ${c.n}`, exacto: true };
    }
    if (!hit && !soloNum) {
      const texto = fold(
        [c.origen, c.medio, c.destino, c.manguera, c.mesa, f].join(' '),
      );
      if (query.split(' ').every((w) => texto.includes(w))) {
        hit = { c, por: partes(c.origen).nombre || 'Coincide', exacto: false };
      }
    }
    if (hit && !esVirtual(c, s.k)) out.push(hit);
    else if (hit && hit.exacto) out.push(hit);
  }
  return out.sort((a, b) => Number(b.exacto) - Number(a.exacto));
}

export type Filtro = 'todo' | Estado;

/** ¿Se ve con este filtro? (los libres y los DCA, solo en «todo»). */
export function pasaFiltro(m: Mapeo, c: Canal, f: Filtro): boolean {
  if (f === 'todo') return true;
  const s = m.secciones.find((x) => x.id === c.s);
  if (!s || s.k === 'tabla' || esVirtual(c, s.k)) return false;
  return estadoDe(m, c.id) === f;
}

/**
 * La prueba de línea: los canales que hay que probar, por orden de fader
 * (las entradas, banco a banco; después las salidas), sin los ya probados
 * ni los que se han saltado ahora. Los que fallan vuelven a la cola.
 */
export function colaPrueba(
  m: Mapeo,
  saltados: ReadonlySet<string> = new Set(),
): Canal[] {
  const out: Canal[] = [];
  for (const k of ['entradas', 'salidas'] as const) {
    for (const s of m.secciones.filter((x) => x.k === k)) {
      for (const c of m.canales.filter((x) => x.s === s.id)) {
        if (esVirtual(c, k) || saltados.has(c.id)) continue;
        if (estadoDe(m, c.id) === 'ok') continue;
        out.push(c);
      }
    }
  }
  return out;
}

// ─── Lo que dice una tarjeta ─────────────────────────────────────────────────

/** Nombres que solo dicen el tipo de micro: lo que importa es de quién es. */
const GENERICO =
  /^(unidireccional|omni(direccional)?|ambiental|micro(fono)?|mic|canal|inal(ambrico)?|voz|vox|diadema|petaca)\b[\s#nº.]*\d*$/;

/**
 * El título y el subtítulo de un canal: «Unidireccional 2 (Chica 2)» se lee
 * **Chica 2**, con «Unidireccional 2» debajo (es lo que se busca con la
 * vista); «Guitarra Acus #1 (Jesús)» se queda como está, con «Jesús» debajo.
 */
export function nombresCanal(origen: string): {
  titulo: string;
  sub?: string;
} {
  const { nombre, quien } = partes(origen);
  if (quien && GENERICO.test(fold(nombre)))
    return { titulo: quien, sub: nombre };
  return { titulo: nombre || origen, sub: quien };
}

/** Un trozo de la línea del recorrido; `duda`: el documento no lo asegura. */
export interface Tramo {
  t: string;
  duda?: boolean;
}

/**
 * Lo que dice la tarjeta de un canal, en texto y sin cajitas:
 *
 * - `hero`: lo grande de la izquierda (el fader en Todo y Mesa, el canal de
 *   la caja en Escenario, la salida de la mesa en las salidas).
 * - `ruta`: el recorrido en una línea, «QU-PAC D2 → IP22», con lo dudoso
 *   marcado; `dca`: «DCA 5 y 6».
 */
export function tarjetaCanal(
  c: Canal,
  sec: Seccion | undefined,
  vista: 'todo' | 'mesa' | 'escenario',
  medio?: string,
  dcaCount?: number,
): {
  hero: string;
  heroDuda: boolean;
  titulo: string;
  sub: string;
  ruta: Tramo[];
  dca: string;
  libre: boolean;
  virtual: boolean;
} {
  const k = sec?.k === 'salidas' ? 'salidas' : 'entradas';
  const libre = esLibre(c);
  const virtual = esVirtual(c, k);
  const punto = puntoDe(c, k);
  const fader = faderLabel(c, sec);
  const mesa = c.mesa ?? '';
  const { titulo, sub } = nombresCanal(c.origen);
  const dcas = dcasDe(c);
  const dca = virtual ? '' : dcas.length ? `DCA ${dcas.join(' y ')}` : '';
  const caja = punto
    ? punto.directo
      ? punto.canal
        ? `Mesa #${punto.canal}`
        : 'Directo a la mesa'
      : `${punto.caja} ${sinDuda(punto.canal) || '—'}`
    : '';
  const flecha = (xs: (Tramo | false | '' | undefined)[]): Tramo[] => {
    const out: Tramo[] = [];
    for (const x of xs) {
      if (!x || !x.t) continue;
      if (out.length) out.push({ t: ' → ' });
      out.push(x);
    }
    return out;
  };

  let hero: string;
  let heroDuda = false;
  let ruta: Tramo[];
  if (libre) {
    hero = fader || c.n || '—';
    ruta = [];
  } else if (k === 'salidas') {
    hero = mesa || '—';
    ruta = flecha([
      punto && !punto.directo
        ? { t: `${punto.caja} ${punto.canal ?? ''}`.trim() }
        : c.manguera
          ? { t: c.manguera }
          : undefined,
      c.destino ? { t: c.destino } : undefined,
    ]);
  } else if (virtual) {
    hero = fader || c.n || '—';
    const master = dcaMaster(c);
    ruta =
      master !== undefined
        ? [
            {
              t: `DCA ${master}${dcaCount ? ` · lleva ${dcaCount} canal${dcaCount === 1 ? '' : 'es'}` : ''}`,
            },
          ]
        : [{ t: c.medio || 'Sin cable' }];
  } else if (vista === 'escenario') {
    hero = punto?.directo
      ? punto.canal
        ? `#${punto.canal}`
        : 'Mesa'
      : sinDuda(punto?.canal) || '—';
    heroDuda = enDuda(c.manguera);
    ruta = flecha([
      mesa ? { t: mesa, duda: enDuda(mesa) } : undefined,
      fader ? { t: `fader ${fader}` } : undefined,
    ]);
  } else {
    hero = fader || c.n || '—';
    ruta = flecha([
      caja ? { t: caja, duda: enDuda(c.manguera) } : undefined,
      mesa ? { t: mesa, duda: enDuda(mesa) } : undefined,
    ]);
  }
  return {
    hero,
    heroDuda,
    titulo: libre ? 'Libre' : titulo || 'Sin nombre',
    sub: libre ? '' : [sub, medio].filter(Boolean).join(' · '),
    ruta,
    dca,
    libre,
    virtual,
  };
}
