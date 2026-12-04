/**
 * Atajos de teclado del Atril (web; con el foco dentro de la letra también
 * llegan: el iframe las reenvía):
 *
 * - ←/→ cambian de canción (en web no hay swipe); si la hoja va en páginas,
 *   pasan página (y en el borde, canción).
 * - +/− transponen (con Shift o sin él: «+» es Shift+= en un teclado inglés
 *   y una tecla propia en el español). C acordes, F pantalla completa,
 *   M quita o devuelve los menús, Esc vuelve (primero cierra lo abierto).
 */
import { useKeyboardShortcut } from '@/hooks/useKeyboardShortcut';

// Fuera del hook: un array nuevo en cada render volvería a registrar el atajo.
const KEYS_TRANSPOSE_UP = ['+', '='];
const KEYS_TRANSPOSE_DOWN = ['-'];

export function useSongKeyboard({
  disabled,
  paged,
  requestPage,
  onPrev,
  onNext,
  onTranspose,
  onToggleChords,
  onFullscreen,
  onToggleMenus,
  onEscape,
}: {
  disabled: boolean;
  paged: boolean;
  requestPage: (dir: number) => void;
  onPrev: () => void;
  onNext: () => void;
  onTranspose: (delta: 1 | -1) => void;
  onToggleChords: () => void;
  onFullscreen: () => void;
  onToggleMenus: () => void;
  onEscape: () => void;
}) {
  const opts = { disabled };
  const shift = { ...opts, shift: 'any' as const };
  useKeyboardShortcut(
    'arrowright',
    () => (paged ? requestPage(1) : onNext()),
    opts,
  );
  useKeyboardShortcut(
    'arrowleft',
    () => (paged ? requestPage(-1) : onPrev()),
    opts,
  );
  useKeyboardShortcut('m', onToggleMenus, opts);
  useKeyboardShortcut(KEYS_TRANSPOSE_UP, () => onTranspose(1), shift);
  useKeyboardShortcut(KEYS_TRANSPOSE_DOWN, () => onTranspose(-1), shift);
  useKeyboardShortcut('c', onToggleChords, opts);
  useKeyboardShortcut('f', onFullscreen, opts);
  useKeyboardShortcut('escape', onEscape, { ...opts, preventDefault: false });
}
