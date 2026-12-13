/**
 * Revisar y ordenar (F5, `13-inventario-tecnico.md` §5.7) y el día de
 * pruebas. Funciones puras.
 *
 * - Se revisa **un lugar** (con sus estancias) o **una caja**. Lo esperado es
 *   lo que vive allí, más lo que tiene montado allí una instalación; lo de
 *   dentro de una caja se revisa abriendo la caja.
 * - Cada pieza se marca: está · no aparece · está en otro sitio; y lo que se
 *   encuentra y no era de allí, «está aquí». Varias personas pueden marcar
 *   a la vez: cada marca es su propia ruta.
 * - Al **cerrar**, cada pieza guarda su `visto` (lo que alimenta el aviso
 *   «No aparece»), lo de otro sitio se mueve allí y lo encontrado, aquí. Lo
 *   que se quede sin marcar, si se dice, pasa a «no aparece».
 */
import {
  cabeEn,
  cajasDe,
  lugarDe,
  mover,
  place,
  putPieza,
  type Change,
  type Ctx,
  type Destino,
  type Index,
  type Marca,
  type Pieza,
  type Revision,
  type Visto,
} from './model';
import { usoDe } from './salidas';

export type SitioRevision = { lugar: string } | { dentro: string };

const sitioDe = (r: Pick<Revision, 'lugar' | 'dentro'>): SitioRevision | null =>
  r.dentro ? { dentro: r.dentro } : r.lugar ? { lugar: r.lugar } : null;

/** Los lugares de un árbol: él y todos los de debajo. */
function subarbol(ix: Index, id: string): Set<string> {
  const out = new Set<string>();
  const walk = (x: string) => {
    if (out.has(x)) return;
    out.add(x);
    for (const h of ix.hijos.get(x) ?? []) walk(h.id);
  };
  walk(id);
  return out;
}

/** Lo que se espera encontrar en un lugar o una caja (sin lo retirado). */
export function esperado(ix: Index, sitio: SitioRevision): Pieza[] {
  const vivas = ix.inv.piezas.filter((p) => p.st !== 'baja');
  if ('dentro' in sitio) return vivas.filter((p) => p.dentro === sitio.dentro);
  const zona = subarbol(ix, sitio.lugar);
  return vivas.filter((p) => {
    // Lo que va en una caja se revisa con la caja.
    if (p.dentro && ix.pieza.has(p.dentro)) return false;
    const u = usoDe(ix, p);
    if (u?.s.k === 'fija' && u.s.lugar) return zona.has(u.s.lugar);
    return zona.has(lugarDe(ix, p)?.id ?? '');
  });
}

export function nuevaRevision(
  sitio: SitioRevision,
  ctx: Ctx,
): { id: string; change: Change } {
  const id = ctx.makeId();
  return {
    id,
    change: {
      path: ['inventario', 'revisiones', id],
      value: {
        ...sitio,
        at: ctx.now,
        ...(ctx.by ? { by: ctx.by } : {}),
        u: ctx.now,
      },
    },
  };
}

/** La revisión abierta de un sitio, si la hay (para seguirla, no empezar otra). */
export function abiertaDe(
  ix: Index,
  sitio: SitioRevision,
): Revision | undefined {
  return ix.inv.revisiones.find(
    (r) =>
      !r.fin &&
      ('dentro' in sitio ? r.dentro === sitio.dentro : r.lugar === sitio.lugar),
  );
}

/** Marcar una pieza (null = quitar la marca). */
export function marcar(
  revId: string,
  piezaId: string,
  marca: Omit<Marca, 'at' | 'by'> | null,
  ctx: Ctx,
): Change {
  return {
    path: ['inventario', 'revisiones', revId, 'm', piezaId],
    value: marca
      ? { ...marca, at: ctx.now, ...(ctx.by ? { by: ctx.by } : {}) }
      : null,
  };
}

export interface Recuento {
  total: number;
  ok: number;
  falta: number;
  otro: number;
  aqui: number;
  sinMarcar: number;
}

export function recuento(ix: Index, r: Revision): Recuento {
  const sitio = sitioDe(r);
  const exp = sitio ? esperado(ix, sitio) : [];
  const out: Recuento = {
    total: exp.length,
    ok: 0,
    falta: 0,
    otro: 0,
    aqui: 0,
    sinMarcar: 0,
  };
  const ids = new Set(exp.map((p) => p.id));
  for (const p of exp) {
    const m = r.m[p.id];
    if (!m) out.sinMarcar++;
    else out[m.s === 'aqui' ? 'ok' : m.s]++;
  }
  for (const [pid, m] of Object.entries(r.m)) {
    if (!ids.has(pid) && m.s === 'aqui') out.aqui++;
  }
  return out;
}

/**
 * Cerrar: `visto` de cada pieza, mover lo de otro sitio y lo encontrado
 * aquí, y la revisión queda cerrada. `sinMarcarFalta` = lo no marcado pasa
 * a «no aparece» (si no, se queda como estaba).
 */
export function cerrar(
  ix: Index,
  r: Revision,
  ctx: Ctx,
  sinMarcarFalta: boolean,
): Change[] {
  const sitio = sitioDe(r);
  if (!sitio) return [];
  const out: Change[] = [];
  const exp = esperado(ix, sitio);
  const visto = (m: Marca | undefined, ok: boolean): Visto => ({
    at: ctx.now,
    ...(ctx.by ? { by: ctx.by } : {}),
    ok,
    ...(m?.limpio ? { limpio: true as const } : {}),
    ...(m?.cintas ? { cintas: true as const } : {}),
    ...(m?.probado ? { probado: true as const } : {}),
  });
  const touched = new Set<string>();
  const ver = (p: Pieza, v: Visto) => {
    touched.add(p.id);
    out.push(putPieza({ ...p, visto: v, u: ctx.now }));
  };
  /** Mover (con su historial) y dejar el `visto`, en una sola pieza final. */
  const moverYVer = (p: Pieza, d: Destino, v: Visto) => {
    touched.add(p.id);
    // De `mover` solo interesa el historial: la pieza se escribe aquí.
    out.push(
      ...mover(ix, [p.id], d, ctx).filter((c) => c.path[0] === 'historial'),
    );
    out.push(putPieza({ ...place(p, d), visto: v, u: ctx.now }));
  };

  for (const p of exp) {
    const m = r.m[p.id];
    if (!m) {
      if (sinMarcarFalta) ver(p, visto(undefined, false));
      continue;
    }
    if (m.s === 'falta') ver(p, visto(m, false));
    else if (m.s === 'otro' && m.lugar)
      moverYVer(p, { lugar: m.lugar }, visto(m, true));
    else ver(p, visto(m, true));
  }

  // Lo encontrado aquí que no era de aquí: se mueve aquí.
  for (const [pid, m] of Object.entries(r.m)) {
    const p = ix.pieza.get(pid);
    if (!p || m.s !== 'aqui' || touched.has(pid)) continue;
    // Una caja no puede ir dentro de sí misma ni de lo suyo.
    if ('dentro' in sitio && !cabeEn(ix, pid, sitio.dentro)) continue;
    moverYVer(p, sitio, visto(m, true));
  }

  out.push(
    {
      path: ['inventario', 'revisiones', r.id, 'fin'],
      value: ctx.now,
    },
    { path: ['inventario', 'revisiones', r.id, 'u'], value: ctx.now },
  );
  return out;
}

// ─── Día de pruebas ──────────────────────────────────────────────────────────

/** Lo que hay que probar: averiado, por probar y en reparación, por ficha. */
export function paraProbar(ix: Index): Pieza[] {
  const rank: Record<string, number> = { probar: 0, averiado: 1, reparando: 2 };
  return ix.inv.piezas
    .filter((p) => p.st in rank)
    .sort(
      (a, b) =>
        rank[a.st] - rank[b.st] ||
        (ix.ficha.get(a.f)?.name ?? '').localeCompare(
          ix.ficha.get(b.f)?.name ?? '',
          'es',
        ) ||
        (a.n ?? 0) - (b.n ?? 0),
    );
}

/** ¿Va en una caja? (para enseñar «en Ricky» al probar). */
export function cajaDe(ix: Index, p: Pieza): Pieza | undefined {
  return cajasDe(ix, p)[0];
}
