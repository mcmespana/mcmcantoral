/**
 * Atajos de teclado del Atril (web; con el foco dentro de la letra también
 * llegan: el iframe las reenvía):
 *
 * - ←/→ cambian de canción (en web no hay swipe); si la hoja va en páginas,
 *   pasan página (y en el borde, canción).
 * - +/− transponen (con Shift o sin él: «+» es Shift+= en un teclado inglés
 *   y una tecla propia en el español). C acordes, F «Solo la letra» a
 *   pantalla completa, M quita o devuelve los menús, Esc vuelve (primero cierra lo abierto).
 * - En «Solo la letra»: con scroll, espacio desplaza la letra sola (y la
 *   para) y, en marcha, ↑/↓ cambian la velocidad; en páginas, las teclas
 *   que mandan los pedales (↓, espacio, AvPág…) pasan página.
 */
import type { AutoScroller } from '@/hooks/useAutoScroller';
import { useKeyboardShortcut } from '@/hooks/useKeyboardShortcut';

// Fuera del hook: un array nuevo en cada render volvería a registrar el atajo.
const KEYS_TRANSPOSE_UP = ['+', '='];
const KEYS_TRANSPOSE_DOWN = ['-'];
const KEYS_PAGE_NEXT = ['arrowdown', 'pagedown', ' ', 'enter'];
const KEYS_PAGE_PREV = ['arrowup', 'pageup'];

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
  scroller,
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
  /** Solo en «Solo la letra». */
  scroller?: AutoScroller;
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
  useKeyboardShortcut(
    'f',
    // Dejarla pulsada no la pone y la quita sin parar.
    (e) => {
      if (!(e as { repeat?: boolean }).repeat) onFullscreen();
    },
    opts,
  );
  const readerPages = { disabled: disabled || !scroller || !paged };
  useKeyboardShortcut(KEYS_PAGE_NEXT, () => requestPage(1), readerPages);
  useKeyboardShortcut(KEYS_PAGE_PREV, () => requestPage(-1), readerPages);
  useKeyboardShortcut(' ', () => scroller?.toggle(), {
    disabled: disabled || paged || !scroller?.canScroll,
  });
  const speedKeys = { disabled: disabled || !scroller?.isPlaying };
  const speed = (d: number) => scroller?.setSpeedIndex(scroller.speedIndex + d);
  useKeyboardShortcut('arrowup', () => speed(1), speedKeys);
  useKeyboardShortcut('arrowdown', () => speed(-1), speedKeys);
  useKeyboardShortcut('escape', onEscape, { ...opts, preventDefault: false });
}
