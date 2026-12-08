/**
 * Título de la pestaña del navegador (web).
 *
 * expo-router desactiva el título automático de React Navigation
 * (`documentTitle: { enabled: false }` en su `ExpoRoot`), así que sin esto la
 * pestaña se quedaba con el `<title>` estático del HTML —o con la URL— y no
 * se distinguía «MCM» de otra pestaña, ni en el historial ni en marcadores.
 *
 * Dos capas, para que el orden de los efectos no importe:
 *  - **base**: la pone el layout raíz según la ruta (`titleForPath`).
 *  - **detalle**: la pone una pantalla concreta mientras está enfocada (el
 *    detalle de canción con su título) y la quita al perder el foco.
 * Gana el detalle si lo hay. Fuera de la web no se toca nada.
 */
import { Platform } from 'react-native';

/** Nombre de la app en la pestaña. El mismo que el `<title>` de `+html.tsx`. */
export const APP_TITLE = 'MCM Cantoral';

/** Rutas de primer nivel con su nombre legible. */
const ROUTES: Record<string, string> = {
  cancionero: 'Cantoral',
  playlist: 'Playlist',
  coro: 'Directo',
  cancion: 'Cantoral',
  letra: 'Letra en directo',
};

/** «Etiqueta · MCM Cantoral» según el primer segmento; la raíz, el nombre. */
export function titleForPath(pathname: string): string {
  const segment = pathname.split('?')[0].split('/').filter(Boolean)[0];
  if (!segment) return APP_TITLE;
  const label = ROUTES[segment];
  return label && label !== 'Cantoral' ? `${label} · ${APP_TITLE}` : APP_TITLE;
}

/** Título de una canción abierta: «Alzad las manos · Cantoral». */
export function songDocumentTitle(title: string | undefined): string | null {
  const clean = (title ?? '').trim();
  return clean ? `${clean} · Cantoral` : null;
}

let base = APP_TITLE;
let detail: string | null = null;

function apply() {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;
  const next = detail ?? base;
  if (document.title !== next) document.title = next;
}

/** Título de la pantalla según la ruta (lo llama el layout raíz). */
export function setBaseDocumentTitle(title: string): void {
  base = title;
  apply();
}

/**
 * Título de una pantalla concreta mientras está enfocada. Devuelve la función
 * que lo quita (solo si sigue siendo el suyo).
 */
export function setDetailDocumentTitle(title: string): () => void {
  detail = title;
  apply();
  return () => {
    if (detail === title) {
      detail = null;
      apply();
    }
  };
}
