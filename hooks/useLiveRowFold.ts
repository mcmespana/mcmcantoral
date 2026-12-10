/**
 * La fila del directo bajo la letra («● En directo · 12 te siguen»), plegada
 * o abierta. Empieza abierta al entrar en el directo y **se pliega sola al
 * minuto** en una píldora («● 12»): la información está a un toque, pero no
 * se come la vista de la letra. Tocarla la abre otro minuto; tocarla abierta
 * la pliega ya.
 *
 * El estado es de la sesión del directo, no de la pantalla: al pasar de
 * canción (otra pantalla del Atril) sigue como estaba. Al salir del directo
 * se olvida, y el siguiente vuelve a empezar abierto.
 */
import { useCallback, useEffect, useSyncExternalStore } from 'react';

/** Cuánto se queda abierta antes de plegarse sola. */
export const FOLD_AFTER_MS = 60_000;

type Fold = { open: boolean; openedAt: number };

// Plegada de serie: «● ›» y nada más; la información, a un toque
// (usuario, 10/12/2026: «a cuántos diriges me la pela»).
const START: Fold = { open: false, openedAt: 0 };
let fold: Fold = START;
const listeners = new Set<() => void>();

function set(next: Fold) {
  if (next.open === fold.open && next.openedAt === fold.openedAt) return;
  fold = next;
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};
const read = () => fold;

/** Cuánto le queda abierta (0: toca plegarla). Pura, para los tests. */
export function foldRemaining(
  openedAt: number,
  now: number,
  ms = FOLD_AFTER_MS,
): number {
  return Math.max(0, openedAt + ms - now);
}

/** Solo para los tests. */
export function resetLiveRowFoldForTests() {
  fold = START;
  listeners.clear();
}

export function useLiveRowFold(active: boolean) {
  const state = useSyncExternalStore(subscribe, read, read);

  // Entrar en el directo arranca el minuto; salir lo olvida.
  useEffect(() => {
    if (!active) {
      set(START);
      return;
    }
    if (fold.open && fold.openedAt === 0) {
      set({ open: true, openedAt: Date.now() });
    }
  }, [active]);

  // Plegarse sola cuando pasa el minuto.
  useEffect(() => {
    if (!active || !state.open || state.openedAt === 0) return;
    const left = foldRemaining(state.openedAt, Date.now());
    const id = setTimeout(
      () => set({ open: false, openedAt: state.openedAt }),
      left,
    );
    return () => clearTimeout(id);
  }, [active, state.open, state.openedAt]);

  const toggle = useCallback(() => {
    set(
      fold.open
        ? { open: false, openedAt: fold.openedAt }
        : { open: true, openedAt: Date.now() },
    );
  }, []);

  return { open: state.open, toggle };
}
