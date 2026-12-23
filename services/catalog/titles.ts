/**
 * El título de una canción del cantoral por su archivo, sin React: para
 * guardar cada lista con sus títulos (`services/repertorios`), así viajan con
 * ella al directo, al coro y al evento aunque quien la reciba no los tenga.
 */
import type { SongsData } from '@/utils/filterSongsData';
import { catalogStore } from './index';

let from: unknown;
let titles = new Map<string, string>();

function index(data: SongsData | undefined): Map<string, string> {
  const out = new Map<string, string>();
  for (const cat of Object.values(data ?? {})) {
    for (const s of cat?.songs ?? []) {
      if (s?.filename && s.title && !out.has(s.filename))
        // «12. Noche de paz» → «Noche de paz»: el número es del cantoral.
        out.set(s.filename, s.title.replace(/^\d+\.\s*/, ''));
    }
  }
  return out;
}

export function catalogTitle(filename: string): string | undefined {
  const data = catalogStore.getState().catalog?.songs?.data;
  if (data !== from) {
    from = data;
    titles = index(data as SongsData | undefined);
  }
  return titles.get(filename);
}
