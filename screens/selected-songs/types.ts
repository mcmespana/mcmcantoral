/**
 * Tipos compartidos por `screens/SelectedSongsScreen.tsx` y sus piezas
 * (`screens/selected-songs/`). Salieron de la pantalla al partirla en trozos.
 */
import type { Dispatch, SetStateAction } from 'react';
import type { useToast } from '@/contexts/AppToastContext';
import type { useChoirSession } from '@/contexts/ChoirSessionContext';
import type { useChoirHistory } from '@/hooks/useChoirHistory';
import type { usePlaylistSharing } from '@/hooks/usePlaylistSharing';
import type { CodeDialogVariant } from '@/components/playlist/CodeInputModal';
import { repertoriosStore, toShareFields } from '@/services/repertorios';

export interface Song {
  title: string;
  filename: string;
  author?: string;
  key?: string;
  capo?: number;
  info?: string;
  content?: string;
}

/** Canción del catálogo con la categoría de la que viene. */
export type CatalogSong = Song & { originalCategoryKey: string };

/** Canción seleccionada con lo que le pone la selección (tono, cejilla, orden). */
export type EnrichedSong = CatalogSong & {
  transpose: number;
  capoOverride: number | null;
  order: number;
};

export interface CategorizedSongs {
  categoryKey: string;
  categoryTitle: string;
  data: EnrichedSong[];
}

/** El catálogo en bruto (`useCatalogSongs({ raw: true })`). */
export type SongsData = Record<
  string,
  { categoryTitle: string; songs: Song[] }
> | null;

export type Toast = ReturnType<typeof useToast>['toast'];
export type PlaylistSharing = ReturnType<typeof usePlaylistSharing>;
export type ChoirSession = ReturnType<typeof useChoirSession>;
export type ChoirHistory = ReturnType<typeof useChoirHistory>;

/** Diálogo genérico de código (variant decide la operación a hacer en submit). */
export type CodeDialogState = {
  variant: CodeDialogVariant;
  initial?: string;
} | null;

/** Diálogo de confirmación múltiple genérico. */
export type ConfirmDialogState = {
  title: string;
  description?: string;
  actions: {
    label: string;
    onPress: () => void;
    variant?: 'primary' | 'secondary' | 'danger';
  }[];
} | null;

/** Modal de QR (tras subir playlist / iniciar coro, o desde el menú). */
export type QrModalState = {
  title: string;
  url?: string;
  code?: string;
  offlineUrl?: string;
  defaultMode?: 'online' | 'offline';
} | null;

/** Subida pendiente de contraseña (el código ya existe en la nube). */
export type PendingOverwrite = {
  code: string;
  name?: string;
} | null;

export type SetState<T> = Dispatch<SetStateAction<T>>;

/**
 * Lo que el repertorio activo añade a lo que se comparte (v3: pausas, notas,
 * tono del día, evento). MCM App lee solo `songs` y lo ignora.
 */
export function repertorioShareExtras() {
  const active = repertoriosStore.getActive();
  if (!active) return {};
  const { items, event, date } = toShareFields(active);
  return { items, ...(event ? { event } : {}), ...(date ? { date } : {}) };
}
