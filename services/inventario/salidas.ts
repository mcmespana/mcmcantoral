/**
 * Salidas: lo que se ha llevado cada montaje y lo que está montado en cada
 * instalación (`13-inventario-tecnico.md` F4). Funciones puras.
 *
 * La salida de un montaje **se calcula** de sus marcas, no se apunta a mano:
 * por cada línea del inventario (`ref`), está fuera lo cogido a la ida menos
 * lo recogido a la vuelta. Lo que a la vuelta «no se trae» o «no aparece»
 * sigue fuera (se ve en la ficha). Una instalación funciona igual: «Montar»
 * es la ida y «Recoger» la vuelta; mientras tanto su material está en su
 * `lugar` («Ricky está ahora en el Coro»).
 *
 * Qué pieza concreta sale de una ficha («SM58 ×3» de 5): primero las que ya
 * llevaba este montaje (para que no bailen), luego por su número, y nunca
 * las que tiene otro montaje.
 */
import type {
  MaterialItem,
  Montaje,
  MontajeMeta,
} from '@/services/montaje/model';
import {
  cajasDe,
  dondeLabel,
  lugarDe,
  piezaName,
  rutaLugar,
  type Change,
  type Index,
  type Lugar,
  type Pieza,
  type Salida,
  type Uso,
} from './model';

/** Unidades de una línea que están fuera ahora. */
export function unidadesFuera(m: Montaje, it: MaterialItem): number {
  const ida = m.marks.ida[it.id];
  if (!ida || ida.s !== 'ok') return 0;
  const cogidas = ida.n ?? it.units;
  const vuelta = m.marks.vuelta[it.id];
  if (!vuelta || vuelta.s !== 'ok') return cogidas;
  const vueltas = vuelta.n ?? cogidas;
  return Math.max(0, cogidas - vueltas);
}

/**
 * La salida que le toca a un montaje según sus marcas (null = nada fuera).
 * `prev` es la que tiene ahora, para no cambiar de pieza sin motivo.
 */
export function salidaDeMontaje(
  ix: Index,
  meta: Pick<MontajeMeta, 'id' | 'title' | 'kind' | 'lugar'> & {
    archived?: boolean;
  },
  m: Montaje,
  now: number,
): Salida | null {
  // Una instalación archivada ya terminó: lo suyo vuelve a su sitio. Un
  // evento archivado, no: lo que no se recogió sigue fuera (para buscarlo).
  if (meta.archived && meta.kind === 'fija') return null;
  const prev = ix.inv.salidas[meta.id]?.piezas ?? {};
  const piezas: Record<string, number> = {};
  const take = (p: Pieza, n: number) => {
    piezas[p.id] = (piezas[p.id] ?? 0) + n;
  };
  // Lo que tienen los demás montajes (una pieza no está en dos sitios).
  const otros = (pid: string) =>
    (ix.usos.get(pid) ?? [])
      .filter((u) => u.uso !== meta.id)
      .reduce((s, u) => s + u.qty, 0);
  const libre = (p: Pieza) => p.qty - otros(p.id) - (piezas[p.id] ?? 0);

  for (const it of m.items) {
    if (!it.ref) continue;
    let n = unidadesFuera(m, it);
    if (n <= 0) continue;
    if (it.ref.p) {
      const p = ix.pieza.get(it.ref.p);
      // Una concreta (Ricky): lo marcado manda, aunque la tenga otro.
      if (p) take(p, Math.min(n, p.qty));
      continue;
    }
    const candidatas = (ix.deFicha.get(it.ref.f) ?? [])
      .filter((p) => p.st !== 'baja')
      .sort(
        (a, b) =>
          (prev[b.id] ? 1 : 0) - (prev[a.id] ? 1 : 0) ||
          (a.n ?? 1e9) - (b.n ?? 1e9) ||
          b.qty - a.qty,
      );
    for (const p of candidatas) {
      if (n <= 0) break;
      const q = Math.min(n, libre(p));
      if (q > 0) {
        take(p, q);
        n -= q;
      }
    }
  }
  if (!Object.keys(piezas).length) return null;
  return {
    t: meta.title,
    k: meta.kind === 'fija' ? 'fija' : 'evento',
    ...(meta.kind === 'fija' && meta.lugar ? { lugar: meta.lugar } : {}),
    piezas,
    u: now,
  };
}

/** ¿Hay que reescribir la salida? (sin mirar la hora). */
export function salidaCambia(a: Salida | undefined, b: Salida | null): boolean {
  if (!a || !b) return !!a !== !!b;
  if (a.t !== b.t || a.k !== b.k || a.lugar !== b.lugar) return true;
  const ka = Object.keys(a.piezas);
  const kb = Object.keys(b.piezas);
  return ka.length !== kb.length || ka.some((k) => a.piezas[k] !== b.piezas[k]);
}

export function putSalida(uso: string, s: Salida | null): Change {
  return { path: ['inventario', 'salidas', uso], value: s };
}

/**
 * El montaje o la instalación donde está una pieza ahora: la suya, o la de
 * la caja en que va (si Ricky está en el coro, lo de dentro también).
 */
export function usoDe(ix: Index, p: Pieza): Uso | undefined {
  for (const x of [p, ...cajasDe(ix, p)]) {
    const us = ix.usos.get(x.id);
    // Un lote a medias no está «en» el montaje: se cuenta aparte.
    const entero = us?.find((u) => u.qty >= x.qty);
    if (entero) return entero;
  }
  return undefined;
}

/**
 * El lugar donde está ahora: el de su instalación si está montada, ninguno
 * si se la ha llevado un evento, y si no, el suyo.
 */
export function lugarAhora(ix: Index, p: Pieza): Lugar | undefined {
  const u = usoDe(ix, p);
  if (!u) return lugarDe(ix, p);
  if (u.s.k === 'fija' && u.s.lugar) return ix.lugar.get(u.s.lugar);
  return undefined;
}

/** ¿Se la ha llevado un evento (no está en ningún lugar nuestro)? */
export function enEvento(ix: Index, p: Pieza): boolean {
  const u = usoDe(ix, p);
  return !!u && !(u.s.k === 'fija' && u.s.lugar && ix.lugar.has(u.s.lugar));
}

/**
 * Dónde está ahora: «Iglesia › Coro · Coro de octubre a junio» (instalación),
 * «En Villancicos Solidarios» (montaje) o, si no ha salido, su sitio.
 */
export function dondeAhora(ix: Index, p: Pieza): string {
  const u = usoDe(ix, p);
  if (!u) return dondeLabel(ix, p);
  if (u.s.k === 'fija' && u.s.lugar && ix.lugar.has(u.s.lugar)) {
    const ruta = rutaLugar(ix, u.s.lugar)
      .map((l) => l.name)
      .join(' › ');
    return `${ruta} · ${u.s.t}`;
  }
  return `En ${u.s.t}`;
}

/** «3 en Villancicos Solidarios», por cada montaje que tiene algo de la ficha. */
export function fueraDeFicha(
  ix: Index,
  fichaId: string,
): { uso: string; t: string; k: Salida['k']; qty: number }[] {
  const out = new Map<
    string,
    { uso: string; t: string; k: Salida['k']; qty: number }
  >();
  for (const p of ix.deFicha.get(fichaId) ?? []) {
    for (const u of ix.usos.get(p.id) ?? []) {
      const cur = out.get(u.uso);
      if (cur) cur.qty += u.qty;
      else out.set(u.uso, { uso: u.uso, t: u.s.t, k: u.s.k, qty: u.qty });
    }
  }
  return [...out.values()].sort((a, b) => b.qty - a.qty);
}

/** Lo que tiene un montaje, para su pantalla: pieza y unidades. */
export function piezasDeSalida(
  ix: Index,
  uso: string,
): { pieza: Pieza; name: string; qty: number }[] {
  const s = ix.inv.salidas[uso];
  if (!s) return [];
  return Object.entries(s.piezas)
    .map(([pid, qty]) => {
      const pieza = ix.pieza.get(pid);
      return pieza ? { pieza, name: piezaName(ix, pieza), qty } : null;
    })
    .filter((x): x is { pieza: Pieza; name: string; qty: number } => !!x);
}
