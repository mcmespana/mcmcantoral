/**
 * «Dejar este tono en el cantoral» (solo quien administra): desde la hoja de
 * Tono, sin abrir el editor. Reescribe SOLO los acordes y el `{key:}`
 * (`utils/songRetune.ts`), pregunta antes, y lo guarda por el mismo camino
 * que el editor (`saveSongEdition`: el cantoral del NAS hace copia, commit y
 * push; sin red, se queda en cola en este móvil y se ve ya aquí).
 *
 * Después, el transporte de esta pantalla vuelve a 0 (el tono nuevo ya es el
 * original) y los repertorios de este aparato se corrigen solos
 * (`retunedItems`): lo que iba en un tono concreto sigue sonando igual. Las
 * copias de los bloques se recolocan en todos los aparatos en cuanto les
 * llega el catálogo (`rebasedToCatalog`, en `useRepertorios`).
 */
import { useCallback, useState } from 'react';
import { useToast } from '@/contexts/AppToastContext';
import { useLive } from '@/contexts/LiveContext';
import { useAdminStatus } from '@/hooks/useAdminStatus';
import { retunedItems, repertoriosStore } from '@/services/repertorios';
import { EditorApiError, saveSongEdition } from '@/services/songEditorService';
import { convertChord, type Notation } from '@/utils/chordNotation';
import { confirmAsync } from '@/utils/confirmDialog';
import { h } from '@/utils/haptics';
import { logger } from '@/utils/logger';
import { retuneContent } from '@/utils/songRetune';
import { transposeKey } from '@/utils/transposeKey';

export interface SaveKeySong {
  title?: string;
  filename?: string;
  category?: string;
  key?: string;
  content?: string;
}

const REFUSED = {
  score:
    'Lleva partitura, tablatura o rejilla: su tono se cambia a mano en el editor.',
  mismatch:
    'Esta canción tiene algo que no sé transportar solo: cámbiala en el editor.',
  nothing: 'Ese tono es el que ya tiene el cantoral.',
} as const;

/** `undefined` si no toca: no admin, sin canción o siguiendo a otro. */
export function useSaveKeyToCantoral(
  song: SaveKeySong,
  transpose: number,
  setTranspose: (n: number) => void,
  notation: Notation,
): { busy: boolean; save: () => void } | undefined {
  const { isAdmin } = useAdminStatus();
  const live = useLive();
  const { toast } = useToast();
  const [busy, setBusy] = useState(false);
  const { title, filename, category, key, content } = song;

  const save = useCallback(async () => {
    if (busy || !filename || !category || !content) return;
    const r = retuneContent(content, transpose);
    if (!r.ok) {
      h.limit();
      toast.show({ variant: 'warning', label: REFUSED[r.reason] });
      return;
    }
    // Como lo dice la hoja de Tono («SOL → LA»).
    const keyAt = (n: number) =>
      key ? convertChord(transposeKey(key.toUpperCase(), n), notation) : '';
    const from = keyAt(0);
    const to = keyAt(transpose);
    const ok = await confirmAsync({
      title: to ? `¿Dejarla en ${to} para siempre?` : '¿Dejar este tono?',
      message: `${
        from && to
          ? `El cantoral pasa de ${from} a ${to} para todos.`
          : 'El cantoral la guarda en este tono para todos.'
      } Solo cambian los acordes: la letra no se toca. Tus repertorios se ajustan solos.`,
      confirmLabel: 'Guardar en el cantoral',
    });
    if (!ok) return;
    setBusy(true);
    try {
      const res = await saveSongEdition({
        filename,
        category,
        title: title ?? filename,
        changes: {
          keyOld: key ?? '',
          keyNew: r.key,
          contentOld: content,
          contentNew: r.content,
        },
        fields: { key: r.key, content: r.content },
      });
      // Lo de este aparato que iba en un tono concreto, que siga igual.
      for (const rep of repertoriosStore.getState().list) {
        if (rep.readOnly) continue;
        const items = retunedItems(rep.items, filename, transpose);
        if (items !== rep.items) {
          repertoriosStore.update(rep.id, (x) => ({ ...x, items }));
        }
      }
      // El tono nuevo ya es el original.
      setTranspose(0);
      h.formSuccess();
      toast.show({
        variant: 'success',
        label:
          res.where === 'sent'
            ? `Guardada en ${to || 'este tono'}: el cantoral la publica en un par de minutos.`
            : 'Guardada en este móvil: va al cantoral en cuanto haya conexión.',
      });
    } catch (e) {
      logger.warn('[tono] guardar en el cantoral', e);
      toast.show({
        variant: 'danger',
        label:
          e instanceof EditorApiError || e instanceof Error
            ? e.message
            : 'No se ha podido guardar',
      });
    } finally {
      setBusy(false);
    }
  }, [
    busy,
    filename,
    category,
    content,
    transpose,
    notation,
    key,
    title,
    toast,
    setTranspose,
  ]);

  const following = live.role === 'follower' && !live.free;
  if (!isAdmin || !filename || !category || !content || following) {
    return undefined;
  }
  return { busy, save: () => void save() };
}
