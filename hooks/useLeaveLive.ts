/**
 * Salir del directo: dejar de dirigir, terminarlo o dejar de seguirlo. Lo
 * comparten la banda de Inicio, la tarjeta del evento y la consola, para que
 * en los tres sitios se diga y se pregunte igual.
 *
 * Quien dirige confirma (a quien sigue le cambia la pantalla); quien sigue,
 * no: volver a entrar es un toque.
 */
import { useLive } from '@/contexts/LiveContext';
import { useChoirSession } from '@/contexts/ChoirSessionContext';
import { confirmAsync } from '@/utils/confirmDialog';
import { h } from '@/utils/haptics';

export interface LeaveLiveCopy {
  /** El botón. */
  label: string;
  /** La pregunta (solo quien dirige). */
  title?: string;
  message?: string;
  confirm?: string;
}

/** Qué se dice según el papel: quien lo abrió lo TERMINA para todos. */
export function leaveLiveCopy(
  isMaster: boolean,
  isOwner: boolean,
): LeaveLiveCopy {
  if (!isMaster) return { label: 'Dejar de seguir el directo' };
  return isOwner
    ? {
        label: 'Terminar el directo',
        title: '¿Terminar el directo?',
        message: 'Quienes te siguen dejarán de ver tus canciones.',
        confirm: 'Terminar',
      }
    : {
        label: 'Dejar de dirigir',
        title: '¿Dejar de dirigir?',
        message: 'El directo sigue con quien lo abrió.',
        confirm: 'Dejar de dirigir',
      };
}

export function useLeaveLive(): { label: string; leave: () => Promise<void> } {
  const live = useLive();
  const choir = useChoirSession();
  const copy = leaveLiveCopy(live.role === 'master', choir.isOwner);
  const leave = async () => {
    h.tap();
    if (copy.title) {
      const ok = await confirmAsync({
        title: copy.title,
        message: copy.message ?? '',
        confirmLabel: copy.confirm ?? copy.label,
        destructive: true,
      });
      if (!ok) return;
    }
    void live.end();
  };
  return { label: copy.label, leave };
}
