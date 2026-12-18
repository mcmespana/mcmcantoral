/**
 * Fallitos del equipo técnico: lo que salió mal en un año (no revisar la
 * iglesia antes de irse, ir justos de coches…) para no repetirlo el
 * siguiente. Una lista por año, que se apunta, se corrige y se marca cuando
 * ya está arreglado.
 *
 * Firebase: `tecnica/fallitos/<id>` = `{ y, t, d?, by?, at, o }` (año, texto,
 * arreglado, iniciales de quien lo apuntó, cuándo y orden). Plano a
 * propósito: cada cambio es una sola ruta y dos móviles no se pisan.
 *
 * Lógica PURA: `__tests__/fallitosModel.test.ts`.
 */
export interface Fallito {
  id: string;
  year: number;
  text: string;
  /** Ya está arreglado (o ya se tiene en cuenta). */
  done: boolean;
  /** Iniciales de quien lo apuntó. */
  by?: string;
  at: number;
  order: number;
}

/** Lo que se escribe: `<id>` o `<id>/<campo>` → valor (`null` borra). */
export type FallitoUpdates = Record<string, unknown>;

const MAX_TEXT = 500;

const isObj = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v);

/** Lo que llega de Firebase, limpio (lo que no se entiende, fuera). */
export function parseFallitos(raw: unknown): Fallito[] {
  if (!isObj(raw)) return [];
  const out: Fallito[] = [];
  for (const [id, v] of Object.entries(raw)) {
    if (!isObj(v)) continue;
    const text = typeof v.t === 'string' ? v.t.trim().slice(0, MAX_TEXT) : '';
    const year = typeof v.y === 'number' ? Math.trunc(v.y) : NaN;
    if (!text || !(year > 2000 && year < 3000)) continue;
    const at = typeof v.at === 'number' ? v.at : 0;
    out.push({
      id,
      year,
      text,
      done: v.d === true,
      ...(typeof v.by === 'string' && v.by ? { by: v.by.slice(0, 4) } : {}),
      at,
      order: typeof v.o === 'number' ? v.o : at,
    });
  }
  return out;
}

/** Los años con fallitos, y el de ahora aunque esté vacío; el más nuevo, primero. */
export function yearsOf(list: Fallito[], now: number): number[] {
  const years = new Set(list.map((f) => f.year));
  years.add(new Date(now).getFullYear());
  return [...years].sort((a, b) => b - a);
}

/** Los de un año: lo que queda por arreglar arriba, lo arreglado al final. */
export function ofYear(list: Fallito[], year: number): Fallito[] {
  return list
    .filter((f) => f.year === year)
    .sort((a, b) => Number(a.done) - Number(b.done) || a.order - b.order);
}

/** «7 fallitos · 2 arreglados». */
export function summaryOf(list: Fallito[]): string {
  if (!list.length) return 'Ningún fallito apuntado';
  const done = list.filter((f) => f.done).length;
  const n = `${list.length} fallito${list.length === 1 ? '' : 's'}`;
  return done ? `${n} · ${done} arreglado${done === 1 ? '' : 's'}` : n;
}

/** Un id que ordena por tiempo y no choca entre móviles. */
export function fallitoId(now: number, rand: () => number = Math.random) {
  return `f${now.toString(36)}${Math.floor(rand() * 1e6)
    .toString(36)
    .padStart(4, '0')}`;
}

/** Apuntar uno (o varios, uno por línea) al final del año. */
export function apuntar(
  list: Fallito[],
  year: number,
  text: string,
  o: { by?: string; now: number; rand?: () => number },
): FallitoUpdates {
  const lines = text
    .split('\n')
    .map((l) => l.replace(/^\s*[-•*]\s*/, '').trim())
    .filter(Boolean);
  const last = list
    .filter((f) => f.year === year)
    .reduce((m, f) => Math.max(m, f.order), 0);
  const out: FallitoUpdates = {};
  lines.forEach((t, i) => {
    out[fallitoId(o.now + i, o.rand)] = {
      y: year,
      t: t.slice(0, MAX_TEXT),
      ...(o.by ? { by: o.by } : {}),
      at: o.now,
      o: Math.max(last, o.now) + i + 1,
    };
  });
  return out;
}

export function marcar(id: string, done: boolean): FallitoUpdates {
  return { [`${id}/d`]: done ? true : null };
}

export function corregir(id: string, text: string): FallitoUpdates {
  const t = text.trim().slice(0, MAX_TEXT);
  return t ? { [`${id}/t`]: t } : {};
}

/** Pasarlo a otro año (p. ej. «esto sigue pendiente el que viene»). */
export function moverDeAño(id: string, year: number): FallitoUpdates {
  return { [`${id}/y`]: year, [`${id}/d`]: null };
}

export function borrar(id: string): FallitoUpdates {
  return { [id]: null };
}

/** Los cambios, aplicados en local (lo que se ve antes de que conteste Firebase). */
export function applyUpdates(raw: unknown, u: FallitoUpdates): unknown {
  const base: Record<string, unknown> = isObj(raw) ? { ...raw } : {};
  for (const [k, v] of Object.entries(u)) {
    const [id, field] = k.split('/');
    if (!field) {
      if (v === null) delete base[id];
      else base[id] = v;
      continue;
    }
    if (!isObj(base[id])) continue;
    const next = { ...(base[id] as Record<string, unknown>) };
    if (v === null) delete next[field];
    else next[field] = v;
    base[id] = next;
  }
  return base;
}
