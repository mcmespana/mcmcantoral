/**
 * La lista que se toca en el Atril, editada en marcha (`08` §1, «lo que pasa
 * de verdad en un ensayo»): saltarse una, cambiar el orden, quitar una,
 * meter una nueva o tocar una **suelta** sin meterla en la lista.
 *
 * Puro (sin React) para probarlo. La posición se sigue con dos números:
 *
 *  - `current`: la canción de la lista que suena (o −1);
 *  - `anchor`: si suena una **suelta** (fuera de la lista), la de la lista
 *    en la que se estaba al abrirla. «Siguiente» vuelve a `anchor + 1` y
 *    «anterior», a `anchor`: la lista no se pierde por tocar una a mano.
 *
 * Solo una de las dos vale a la vez (suelta ⇒ `current` = −1).
 */

export type ListEdit<T> =
  | { t: 'move'; from: number; to: number }
  | { t: 'remove'; at: number }
  | { t: 'insert'; item: T; at: number };

export interface ListPos {
  current: number;
  anchor: number;
}

/** Dónde queda un índice cuando la lista cambia (−1 se queda en −1). */
function follow<T>(i: number, edit: ListEdit<T>): number {
  if (i < 0) return i;
  switch (edit.t) {
    case 'move':
      if (i === edit.from) return edit.to;
      if (edit.from < i && i <= edit.to) return i - 1;
      if (edit.to <= i && i < edit.from) return i + 1;
      return i;
    case 'remove':
      // La quitada es la de referencia: se queda la de antes (o ninguna).
      if (i === edit.at) return i - 1;
      return edit.at < i ? i - 1 : i;
    case 'insert':
      return edit.at <= i ? i + 1 : i;
  }
}

/**
 * Aplica una edición y devuelve la lista nueva con la posición seguida. Las
 * ediciones fuera de rango no hacen nada (devuelven lo mismo).
 */
export function editList<T>(
  list: T[],
  pos: ListPos,
  edit: ListEdit<T>,
): { list: T[]; pos: ListPos } {
  const n = list.length;
  const same = { list, pos };
  const next = list.slice();
  switch (edit.t) {
    case 'move': {
      const { from, to } = edit;
      if (from === to || from < 0 || to < 0 || from >= n || to >= n)
        return same;
      const [it] = next.splice(from, 1);
      next.splice(to, 0, it);
      break;
    }
    case 'remove':
      // La que suena no se quita (se pasa a otra antes).
      if (edit.at < 0 || edit.at >= n || edit.at === pos.current) return same;
      next.splice(edit.at, 1);
      break;
    case 'insert': {
      const at = Math.max(0, Math.min(edit.at, n));
      next.splice(at, 0, edit.item);
      return {
        list: next,
        pos: {
          current: follow(pos.current, { ...edit, at }),
          anchor: follow(pos.anchor, { ...edit, at }),
        },
      };
    }
  }
  return {
    list: next,
    pos: {
      current: follow(pos.current, edit),
      anchor: follow(pos.anchor, edit),
    },
  };
}

/** Dónde va «la siguiente» que se añade: detrás de la de ahora (o del ancla). */
export function nextSlot(pos: ListPos, length: number): number {
  const at = pos.current >= 0 ? pos.current : pos.anchor;
  return at >= 0 ? at + 1 : length;
}

/**
 * La anterior y la siguiente de la lista. Con una suelta sonando, «anterior»
 * vuelve a la que se dejó (`anchor`) y «siguiente» sigue por detrás de ella.
 */
export function listNeighbors(
  length: number,
  pos: ListPos,
): { prev: number | null; next: number | null } {
  if (pos.current >= 0) {
    return {
      prev: pos.current > 0 ? pos.current - 1 : null,
      next: pos.current < length - 1 ? pos.current + 1 : null,
    };
  }
  if (pos.anchor >= 0 && pos.anchor < length) {
    return {
      prev: pos.anchor,
      next: pos.anchor < length - 1 ? pos.anchor + 1 : null,
    };
  }
  return { prev: null, next: null };
}

// ── La misma canción, dos veces en la lista ──
// En un bloque, la que abre y la que cierra son el mismo archivo con su tono
// cada una: el archivo solo no dice cuál es. `turn` es la vez (0, la primera).

type WithFile = { filename?: string };

/** Qué vez es la canción de `index` entre las de su mismo archivo. */
export function turnOf(
  items: readonly WithFile[] | null | undefined,
  index: number | undefined,
): number {
  const at = index ?? -1;
  const filename = items?.[at]?.filename;
  if (!items || !filename) return 0;
  return items.slice(0, at).filter((it) => it.filename === filename).length;
}

/** Dónde está esa vez de esa canción (si no hay tantas, la primera; −1, no está). */
export function indexOfTurn(
  items: readonly WithFile[],
  filename: string | undefined,
  turn = 0,
): number {
  if (!filename) return -1;
  let n = 0;
  const at = items.findIndex((it) => it.filename === filename && n++ === turn);
  return at >= 0 || !turn ? at : indexOfTurn(items, filename);
}
