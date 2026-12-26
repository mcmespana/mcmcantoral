/**
 * El catálogo de la app: un único `CatalogStore` con el disco, la web del
 * editor, Firebase y la semilla de verdad. Las pantallas usan `hooks/useCatalog.ts`.
 */
import { get, getDatabase, onValue, ref } from 'firebase/database';
import { getFirebaseApp } from '@/utils/firebaseApp';
import { refreshSongNavLists } from '@/utils/songNavList';
import { logger } from '@/utils/logger';
import {
  fetchWebIndex,
  fetchWebNode,
  publishedVersion,
  VERSION_PATH,
} from '@/utils/webCatalog';
import { catalogFiles } from './files';
import { CatalogStore } from './store';
import type { Catalog } from './types';

export * from './types';
export { CatalogStore } from './store';
export type { CatalogState, RefreshResult } from './store';

/**
 * Semilla empaquetada en el binario (`scripts/snapshot-cantoral.mjs`). Metro
 * la mete en el bundle; se lee una sola vez y solo si hace falta.
 */
function loadSeed(): Catalog | null {
  // Datos de prueba de desarrollo (simulador y capturas): solo con
  // `EXPO_PUBLIC_FIREBASE_FIXTURES=1`. Sin la variable, esta rama no existe.
  if (process.env.EXPO_PUBLIC_FIREBASE_FIXTURES === '1') {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('@/utils/devFirebaseFixtures').devCatalogFixture();
  }

  const raw = require('@/assets/cantoral/semilla.json') as Catalog | null;
  return raw && typeof raw === 'object' && raw.v === 1 ? raw : null;
}

/** Lectura de una ruta de Firebase (lectura pública de `songs/*`). */
async function readFirebase(path: string): Promise<unknown> {
  const snap = await get(ref(getDatabase(getFirebaseApp()), path));
  return snap.exists() ? snap.val() : null;
}

export const catalogStore = new CatalogStore({
  files: catalogFiles,
  remote: { read: readFirebase },
  // Con los datos de prueba no: el cantoral de verdad los taparía.
  web:
    process.env.EXPO_PUBLIC_FIREBASE_FIXTURES === '1'
      ? undefined
      : { index: fetchWebIndex, node: fetchWebNode },
  seed: loadSeed,
});

// Las listas abiertas (categoría, repertorio…) guardan copia de cada
// canción: cuando el catálogo cambia, las copias viejas pasan a la nueva
// ANTES de que se vuelva a pintar (este oyente es el primero en apuntarse).
let lastSongs = catalogStore.getState().catalog?.songs?.data;
catalogStore.subscribe(() => {
  const next = catalogStore.getState().catalog?.songs?.data;
  if (next === lastSongs) return;
  refreshSongNavLists(lastSongs, next);
  lastSongs = next;
});

/**
 * Escucha en Firebase cuál es la última versión publicada (unos bytes, por la
 * conexión que ya usa la app) y, si no es la que hay, baja lo que cambie. Sin
 * publicaciones no se pide nada. Devuelve cómo dejar de escuchar.
 */
export function watchRemoteSongs(): () => void {
  const failed = (e: unknown) =>
    logger.warn('[catálogo] sin aviso de versiones nuevas', e);
  try {
    return onValue(
      ref(getDatabase(getFirebaseApp()), VERSION_PATH),
      (snap) => {
        const version = publishedVersion(snap.val());
        if (version) void catalogStore.checkWeb(version);
      },
      failed,
    );
  } catch (e) {
    failed(e);
    return () => {};
  }
}
