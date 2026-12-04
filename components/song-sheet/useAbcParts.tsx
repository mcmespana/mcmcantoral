/**
 * Las partituras de la canción que se está viendo (`utils/abcParts.ts`): el
 * script que pliega las que no son de tu instrumento («¿Qué tocas?») y pone
 * sus acordes en tu notación, y el visor en grande que se abre tocando el
 * pentagrama.
 */
import React, { useMemo, useState } from 'react';
import AbcViewer, {
  type AbcViewerSource,
} from '@/components/song-sheet/AbcViewer';
import { useLive } from '@/contexts/LiveContext';
import { useSettings } from '@/contexts/SettingsContext';
import {
  abcBlocks,
  abcChordsScript,
  abcFoldScript,
  abcFolded,
} from '@/utils/abcParts';
import { h } from '@/utils/haptics';

export function useAbcParts(content: string | null | undefined) {
  const { prefs } = useLive();
  const { notation } = useSettings().settings;
  const blocks = useMemo(() => abcBlocks(content), [content]);
  const script = useMemo(
    () =>
      blocks.length
        ? abcFoldScript(abcFolded(blocks, prefs.inst)) +
          abcChordsScript(notation)
        : null,
    [blocks, prefs.inst, notation],
  );
  const [open, setOpen] = useState<AbcViewerSource | null>(null);
  // Otra canción (quien dirige pasa a la siguiente): la partitura en grande
  // de la anterior se cierra sola; quien sigue no tiene que tocar nada. Si
  // solo ha cambiado la letra y la partitura sigue ahí, se queda abierta.
  const [seen, setSeen] = useState(content);
  if (seen !== content) {
    setSeen(content);
    if (open && !blocks.some((b) => b.abc === open.abc)) setOpen(null);
  }

  /** `true` si el mensaje de la hoja era suyo. */
  const onMessage = (data: unknown): boolean => {
    const d = data as { type?: string; index?: number; tr?: number } | null;
    if (d?.type !== 'abc-open') return false;
    const b = typeof d.index === 'number' ? blocks[d.index] : undefined;
    if (b) {
      h.tap();
      setOpen({ label: b.label, abc: b.abc, tr: d.tr ?? 0, notation });
    }
    return true;
  };

  const viewer = <AbcViewer source={open} onClose={() => setOpen(null)} />;
  /** Su script detrás de otro (los apuntes) para `overlayScript`. */
  const withScript = (other: string | null | undefined) =>
    [other, script].filter(Boolean).join('\n') || null;
  return { script, withScript, onMessage, viewer };
}

/** Los mensajes de la hoja: el primero que lo reconoce se lo queda. */
export function firstHandler(
  ...hs: ((data: unknown) => boolean | void)[]
): (data: unknown) => boolean {
  return (data) => hs.some((fn) => fn(data) === true);
}
