/**
 * Ciclo de vida de una hoja nativa (`NativeSheet`), igual en iOS y Android:
 *
 *  1. `visible` pasa a true → pide turno (`sheetQueue`, solo iOS y solo si no
 *     va dentro de otra hoja) y, cuando lo tiene, `presented` = true.
 *  2. El usuario la baja o toca fuera → `onUserDismiss` → `onClose()` del
 *     padre, que pone `visible` a false.
 *  3. `visible` pasa a false → `presented` = false y se espera a que el
 *     sistema diga que se ha ido (`onDismissed`), con red de seguridad por
 *     tiempo por si ese aviso no llega (la cola no puede quedarse atascada).
 *  4. Ido del todo → se suelta el turno y se llama a `onCloseComplete` (una
 *     sola vez por cierre).
 */
import { createContext, useCallback, useEffect, useRef, useState } from 'react';
import { Platform } from 'react-native';
import { sheetQueue, type SheetTurn } from '@/components/sheet/sheetQueue';

/** ¿Estamos dentro del contenido de una hoja nativa? (se apila encima). */
export const InsideNativeSheet = createContext(false);

/** Si el sistema no confirma el cierre en este tiempo, se da por cerrada. */
export const DISMISS_SAFETY_MS = 1200;

export function useNativeSheetLifecycle({
  visible,
  nested,
  onClose,
  onCloseComplete,
}: {
  visible: boolean;
  nested: boolean;
  onClose: () => void;
  onCloseComplete?: () => void;
}) {
  const [presented, setPresented] = useState(false);
  // Montada en el árbol nativo: presentada o todavía yéndose.
  const [closing, setClosing] = useState(false);
  const turn = useRef<SheetTurn | null>(null);
  const safety = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingComplete = useRef(false);
  const presentedRef = useRef(false);
  const onCloseRef = useRef(onClose);
  const onCompleteRef = useRef(onCloseComplete);
  useEffect(() => {
    onCloseRef.current = onClose;
    onCompleteRef.current = onCloseComplete;
  });

  const finish = useCallback(() => {
    if (safety.current) {
      clearTimeout(safety.current);
      safety.current = null;
    }
    presentedRef.current = false;
    setPresented(false);
    setClosing(false);
    turn.current?.release();
    turn.current = null;
    if (pendingComplete.current) {
      pendingComplete.current = false;
      onCompleteRef.current?.();
    }
  }, []);

  useEffect(() => {
    if (visible) {
      if (presentedRef.current || turn.current) return;
      const show = () => {
        presentedRef.current = true;
        setPresented(true);
      };
      // En iOS, una hoja hermana cada vez. Dentro de otra hoja se apila
      // encima (lo hace el sistema) y Android apila sus diálogos sin más.
      if (nested || Platform.OS !== 'ios') show();
      else turn.current = sheetQueue.request(show);
      return;
    }
    if (presentedRef.current) {
      pendingComplete.current = true;
      presentedRef.current = false;
      setPresented(false);
      setClosing(true);
      if (!safety.current)
        safety.current = setTimeout(finish, DISMISS_SAFETY_MS);
      return;
    }
    // Cerrada antes de que le llegara el turno: fuera de la cola.
    if (turn.current) {
      turn.current.release();
      turn.current = null;
    }
  }, [visible, nested, finish]);

  // Al desmontar: nada de temporizadores vivos ni turnos cogidos.
  useEffect(
    () => () => {
      if (safety.current) clearTimeout(safety.current);
      turn.current?.release();
      turn.current = null;
    },
    [],
  );

  /** El usuario la ha bajado / tocado fuera / atrás de Android. */
  const onUserDismiss = useCallback(() => {
    onCloseRef.current();
  }, []);

  /** El sistema confirma que la hoja se ha ido del todo. */
  const onDismissed = useCallback(() => {
    // Si se fue sola (sin que el padre llegara a cerrarla), también cuenta.
    if (presentedRef.current) pendingComplete.current = true;
    finish();
  }, [finish]);

  return { presented, closing, onUserDismiss, onDismissed };
}
