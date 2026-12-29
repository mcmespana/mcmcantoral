/**
 * El título y la categoría de una canción del cantoral por su archivo, sin
 * React: para guardar cada lista con sus títulos (`services/repertorios`),
 * así viajan con ella al directo, al coro y al evento aunque quien la reciba
 * no los tenga; y para editar una canción abierta sin saber de dónde sale.
 */
import type { SongsData } from '@/utils/filterSongsData';
import { currentRef, resolveSong, type SongRef } from '@/utils/songRef';
import { catalogStore } from './index';

const data = () =>
  catalogStore.getState().catalog?.songs?.data as SongsData | undefined;

/** Dónde está hoy: también si cambió de número o de categoría. */
const place = (filename: string, category?: string) =>
  resolveSong(data(), filename, category);

export const catalogTitle = (
  filename: string,
  category?: string,
): string | undefined => {
  const at = place(filename, category);
  const title =
    at &&
    data()?.[at.category]?.songs?.find((s) => s?.filename === at.filename)
      ?.title;
  // «12. Noche de paz» → «Noche de paz»: el número es del cantoral.
  return title ? title.replace(/^\d+\.\s*/, '') : undefined;
};

/** La categoría (la clave de Firebase) en la que está. */
export const catalogCategory = (filename: string): string | undefined =>
  place(filename)?.category;

/** La misma referencia con el fichero y la categoría de hoy. */
export const currentSong = <T extends SongRef>(ref: T): T =>
  currentRef(data(), ref);
