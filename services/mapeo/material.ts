/**
 * Lo que hace falta para un mapeo (`14-mapeo-de-direcciones.md` §5): los
 * micros, cajas y cables que dice la columna «Medio», contados, y los cables
 * que se deducen (un XLR por cada micro que va a una caja). Se compara con
 * el inventario: «Shure SM ×4 · en el inventario: 6 (SM58)».
 *
 * No escribe en el inventario (eso, más adelante: darlo de alta en bloque).
 * Lógica PURA: `__tests__/mapeoMaterial.test.ts`.
 */
import {
  esLibre,
  esVirtual,
  fold,
  inalambrico,
  medioDe,
  partes,
  puntoDe,
  seccionesPorId,
  type Canal,
  type Mapeo,
} from './model';

export type LineaK = 'micro' | 'caja' | 'cable' | 'otro';

export interface LineaMaterial {
  key: string;
  label: string;
  n: number;
  k: LineaK;
  /** Calculado por la app (no lo pone el documento). */
  deducido?: boolean;
  /** Los canales que lo usan. */
  canales: string[];
  /** Hay otra opción («o Inal 4»). */
  alternativas?: string[];
}

/** Lo del inventario que se parece (lo pasa quien llama: puro). */
export interface EnInventario {
  n: number;
  fichas: { id: string; name: string; n: number }[];
}

const SIN_MATERIAL =
  /^(dca|\?+|ipad|revisar\b.*|mtx\d? linkada.*|linkada.*|-)$/;

const K_DE: [RegExp, LineaK][] = [
  [/caja( de)? inyec|\bdi\b|inyeccion/, 'caja'],
  [/canon|xlr|jack|cable|usb|latiguillo|speakon|minijack|rca/, 'cable'],
  [
    /shure|sennheiser|\bsm\s?\d*|beta|micro|ambiental|dpa|carini|rode|rhode|akg|audio.?technica|unidirec|condensador|inal/,
    'micro',
  ],
];

function kDe(label: string): LineaK {
  const f = fold(label);
  return K_DE.find(([re]) => re.test(f))?.[1] ?? 'otro';
}

/** «Caja inyección (latiguillo)» → «Caja inyección»; mayúscula al principio. */
function limpiar(label: string): string {
  const s = label
    .replace(/\([^)]*\)/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return s ? s[0].toUpperCase() + s.slice(1) : s;
}

/** «2 x Ambientales Rhode» → 2 y «Ambientales Rhode». */
function cantidad(parte: string): { n: number; label: string } {
  const m = /^(\d+)\s*[x×]\s*(.+)$/i.exec(parte.trim());
  return m ? { n: Number(m[1]), label: m[2] } : { n: 1, label: parte };
}

/**
 * Las piezas de un «Medio»: «Jack + Caja Inyección (latiguillo) o Inal 4» →
 * Jack, Caja inyección (y la alternativa «Inal 4»).
 */
export function piezasDeMedio(medio: string): {
  piezas: { n: number; label: string }[];
  alternativas: string[];
} {
  const [main, ...alts] = medio.split(/\s+(?:o|\/\/|\/)\s+/i);
  const piezas = main
    .split(/\s*\+\s*/)
    .map((p) => cantidad(p))
    .map((p) => ({ n: p.n, label: limpiar(p.label) }))
    .filter((p) => p.label && !SIN_MATERIAL.test(fold(p.label)));
  return { piezas, alternativas: alts.map((a) => limpiar(a)).filter(Boolean) };
}

const keyDe = (label: string) =>
  fold(label)
    .replace(/[^a-z0-9 ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

export function material(
  m: Pick<Mapeo, 'secciones' | 'canales'>,
): LineaMaterial[] {
  const sec = seccionesPorId(m);
  const lineas = new Map<string, LineaMaterial>();
  const sumar = (
    label: string,
    n: number,
    c: Canal,
    extra: Partial<LineaMaterial> = {},
  ) => {
    const key = keyDe(label);
    if (!key) return;
    const cur = lineas.get(key);
    if (cur) {
      cur.n += n;
      if (!cur.canales.includes(c.id)) cur.canales.push(c.id);
      if (extra.alternativas?.length) {
        cur.alternativas = [
          ...new Set([...(cur.alternativas ?? []), ...extra.alternativas]),
        ];
      }
      return;
    }
    lineas.set(key, {
      key,
      label,
      n,
      k: kDe(label),
      canales: [c.id],
      ...extra,
    });
  };

  for (const c of m.canales) {
    const s = sec.get(c.s);
    if (!s || s.k === 'tabla' || esLibre(c)) continue;
    if (esVirtual(c, s.k)) continue;
    const compartido = medioDe(m, c);
    const { piezas, alternativas } = piezasDeMedio(
      compartido.compartido ? '' : (c.medio ?? ''),
    );
    for (const p of piezas) {
      sumar(p.label, p.n, c, alternativas.length ? { alternativas } : {});
    }
    // El cable de un micro con cable hasta su caja, si el medio no lo dice.
    if (s.k !== 'entradas') continue;
    const p = puntoDe(c);
    const yaCable = piezas.some((x) => kDe(x.label) === 'cable');
    const conMicro =
      piezas.some((x) => kDe(x.label) === 'micro') ||
      (compartido.compartido &&
        piezasDeMedio(compartido.medio ?? '').piezas.some(
          (x) => kDe(x.label) === 'micro',
        ));
    if (p && !p.directo && conMicro && !yaCable && !inalambrico(c)) {
      sumar('Cable XLR (micro → caja)', 1, c, { deducido: true });
    }
    const conCaja = piezas.some((x) => kDe(x.label) === 'caja');
    if (p && !p.directo && conCaja && !yaCable) {
      sumar('Cable XLR (caja → manguera)', 1, c, { deducido: true });
    }
  }

  const orden: Record<LineaK, number> = {
    micro: 0,
    caja: 1,
    cable: 2,
    otro: 3,
  };
  return [...lineas.values()].sort(
    (a, b) =>
      orden[a.k] - orden[b.k] ||
      Number(!!a.deducido) - Number(!!b.deducido) ||
      b.n - a.n ||
      a.label.localeCompare(b.label, 'es'),
  );
}

/**
 * Las palabras para buscar una línea en el inventario: «Shure SM
 * Inalámbrico» → shure, sm, inalambrico. Sin las que no dicen nada.
 */
export function palabrasBusqueda(label: string): string[] {
  const STOP = new Set([
    'de',
    'del',
    'la',
    'el',
    'a',
    'y',
    'con',
    'para',
    'micro',
    'caja',
    'largo',
    'corto',
  ]);
  return keyDe(label.replace(/→.*$/, ''))
    .split(' ')
    .filter((w) => w.length > 1 && !STOP.has(w));
}

/** El nombre corto de un canal para la lista de material. */
export const usoCorto = (c: Canal): string =>
  partes(c.origen).quien ?? partes(c.origen).nombre;

/** Una ficha del inventario, en lo justo para compararla. */
export interface FichaBusqueda {
  id: string;
  name: string;
  /** Nombre, marca, modelo y tipo juntos. */
  texto: string;
}

/**
 * Lo del inventario que se parece a una línea de material: las fichas con
 * más palabras en común (al menos tres de cada cinco). Es una pista para
 * quien prepara la furgoneta, no una verdad: por eso se enseñan las fichas.
 */
export function enInventario(
  l: Pick<LineaMaterial, 'label'>,
  fichas: FichaBusqueda[],
  total: (fichaId: string) => number,
): EnInventario | null {
  const words = palabrasBusqueda(l.label);
  if (!words.length) return null;
  const min = Math.max(1, Math.ceil(words.length * 0.6));
  let best = 0;
  const hits: { f: FichaBusqueda; n: number }[] = [];
  for (const f of fichas) {
    const texto = ` ${keyDe(f.texto)} `;
    const n = words.filter(
      (w) => texto.includes(` ${w} `) || (w.length >= 4 && texto.includes(w)),
    ).length;
    if (n < min) continue;
    best = Math.max(best, n);
    hits.push({ f, n });
  }
  const top = hits.filter((x) => x.n === best);
  if (!top.length) return null;
  const out = top.map((x) => ({
    id: x.f.id,
    name: x.f.name,
    n: total(x.f.id),
  }));
  return { n: out.reduce((s, x) => s + x.n, 0), fichas: out };
}
