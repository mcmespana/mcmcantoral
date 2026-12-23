/**
 * El título y la categoría de una canción del cantoral por su archivo, sin
 * React: para guardar cada lista con sus títulos (`services/repertorios`),
 * así viajan con ella al directo, al coro y al evento aunque quien la reciba
 * no los tenga; y para editar una canción abierta sin saber de dónde sale.
 */
import type { SongsData } from '@/utils/filterSongsData';
import { catalogStore } from './index';

let from: unknown;
let songs = new Map<string, { title: string; category: string }>();

function index(data: SongsData | undefined) {
  const out: typeof songs = new Map();
  for (const [category, cat] of Object.entries(data ?? {})) {
    for (const s of cat?.songs ?? []) {
      if (s?.filename && s.title && !out.has(s.filename))
        // «12. Noche de paz» → «Noche de paz»: el número es del cantoral.
        out.set(s.filename, {
          title: s.title.replace(/^\d+\.\s*/, ''),
          category,
        });
    }
  }
  return out;
}

function lookup(filename: string) {
  const data = catalogStore.getState().catalog?.songs?.data;
  if (data !== from) {
    from = data;
    songs = index(data as SongsData | undefined);
  }
  return songs.get(filename);
}

export const catalogTitle = (filename: string): string | undefined =>
  lookup(filename)?.title;

/** La categoría (la clave de Firebase) en la que está. */
export const catalogCategory = (filename: string): string | undefined =>
  lookup(filename)?.category;
