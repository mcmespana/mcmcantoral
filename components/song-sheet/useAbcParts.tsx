/**
 * Las partituras de la canción que se está viendo (`utils/abcParts.ts`): el
 * script que pliega las que no son de tus instrumentos (`folded`, de
 * `useAbcFoldedScores`, el mismo que va en el HTML) y pone sus acordes en tu
 * notación; lo que despliegas o pliegas a mano, guardado
 * (`hooks/useAbcFoldChoices.ts`); y el visor en grande (con ▶ Escuchar),
 * que abren igual la lupa y tocar el pentagrama.
 */
import React, { useMemo, useState } from 'react';
import AbcViewer, {
  type AbcViewerSource,
} from '@/components/song-sheet/AbcViewer';
import { useSettings } from '@/contexts/SettingsContext';
import {
  rememberAbcFold,
  useAbcFoldedScores,
  useScoreInstruments,
} from '@/hooks/useAbcFoldChoices';
import {
  abcBlocks,
  abcChordsScript,
  abcFoldScript,
  abcOwnScores,
} from '@/utils/abcParts';
import { h } from '@/utils/haptics';

export function useAbcParts(
  file: string,
  content: string | null | undefined,
  /** Las plegadas que van en el HTML; sin darlas, las calcula aquí. */
  given?: readonly number[],
) {
  const computed = useAbcFoldedScores(file, content);
  const folded = given ?? computed;
  const mine = useScoreInstruments();
  const { notation } = useSettings().settings;
  const blocks = useMemo(() => abcBlocks(content), [content]);
  const own = useMemo(() => abcOwnScores(blocks, mine), [blocks, mine]);
  const script = useMemo(
    () =>
      blocks.length
        ? abcFoldScript(folded, own) + abcChordsScript(notation)
        : null,
    [blocks, folded, own, notation],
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
    const d = data as {
      type?: string;
      index?: number;
      tr?: number;
      folded?: boolean;
    } | null;
    const b = typeof d?.index === 'number' ? blocks[d.index] : undefined;
    switch (d?.type) {
      case 'abc-fold':
        if (b && typeof d.folded === 'boolean') {
          h.select();
          rememberAbcFold(file, blocks, mine, d.index as number, d.folded);
        }
        return true;
      // La lupa y el pentagrama abren lo mismo (`abc-peek`: hojas de antes).
      case 'abc-open':
      case 'abc-peek':
        if (b) {
          h.tap();
          setOpen({ label: b.label, abc: b.abc, tr: d.tr ?? 0, notation });
        }
        return true;
      default:
        return false;
    }
  };

  const viewer = <AbcViewer source={open} onClose={() => setOpen(null)} />;
  /** Su script detrás de otro (los apuntes) para `overlayScript`. */
  const withScript = (other: string | null | undefined) =>
    [other, script].filter(Boolean).join('\n') || null;
  /** Para `useSongProcessor`: plegadas y tuyas, ya en el HTML. */
  const sheet = useMemo(
    () => ({ abcFolded: folded, abcOwn: own }),
    [folded, own],
  );
  return { script, withScript, onMessage, viewer, folded, own, sheet };
}

/** Los mensajes de la hoja: el primero que lo reconoce se lo queda. */
export function firstHandler(
  ...hs: ((data: unknown) => boolean | void)[]
): (data: unknown) => boolean {
  return (data) => hs.some((fn) => fn(data) === true);
}
