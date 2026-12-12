/**
 * Los params de `SongDetailScreen`, aparte para que la pantalla no pase de
 * las 1000 líneas (`docs/desarrollo/WARNINGS.md`).
 */
import type { SongNavItem, SongSource } from '@/utils/songNavList';

/** La canción que se pinta, ya resuelta (ver `hooks/useRouteSong.ts`). */
export interface SongDetailParams {
  filename: string;
  title?: string;
  author?: string;
  key?: string;
  capo?: number;
  content?: string;
  media?: SongNavItem['media'];
  /** Lista por la que se pasa de canción y su id en `utils/songNavList`. */
  navigationList?: SongNavItem[];
  currentIndex?: number;
  /** Suelta tocada desde la lista: dónde se dejó (`utils/atrilList.ts`). */
  anchor?: number;
  listCategory?: string;
  source?: SongSource;
  firebaseCategory?: string;
}
