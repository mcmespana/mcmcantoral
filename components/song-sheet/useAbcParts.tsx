/**
 * Las partituras de la canción que se está viendo (`utils/abcParts.ts`): el
 * script que pliega las que no son de tus instrumentos (`folded`, de
 * `useAbcFoldedScores`, el mismo que va en el HTML) y pone sus acordes en tu
 * notación; lo que despliegas o pliegas a mano, guardado
 * (`hooks/useAbcFoldChoices.ts`); y el visor en grande (con ▶ Escuchar y
 * −½ / +½), que abren igual la lupa y tocar el pentagrama. Lo transportado
 * en el visor se queda en este aparato al cerrarlo (`hooks/useAbcShifts.ts`)
 * y, si hay `onSave` (admin), se puede guardar en el cantoral.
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
import { rememberAbcShift, useAbcShifts } from '@/hooks/useAbcShifts';
import {
  abcBlocks,
  abcChordsScript,
  abcFoldScript,
  abcOwnScores,
} from '@/utils/abcParts';
import { h } from '@/utils/haptics';
import { wrapSemis } from '@/utils/songVoicing';

export function useAbcParts(
  file: string,
  content: string | null | undefined,
  /** Las plegadas que van en el HTML; sin darlas, las calcula aquí. */
  given?: readonly number[],
  /**
   * Admin: guardar en el cantoral la partitura `index` transportada `shift`
   * semitonos (`transposeAbcBlock`). Sin esto, el visor no ofrece guardar.
   */
  onSave?: (index: number, shift: number) => void,
) {
  const computed = useAbcFoldedScores(file, content);
  const folded = given ?? computed;
  const mine = useScoreInstruments();
  const { notation } = useSettings().settings;
  const blocks = useMemo(() => abcBlocks(content), [content]);
  const own = useMemo(() => abcOwnScores(blocks, mine), [blocks, mine]);
  const shifts = useAbcShifts(file, content);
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
          // La hoja la pinta con lo transportado aquí (`data-tr`); el visor
          // lo quiere aparte, para −½ / +½.
          const index = d.index as number;
          const shift = shifts[index] ?? 0;
          setOpen({
            label: b.label,
            abc: b.abc,
            index,
            tr: wrapSemis((d.tr ?? 0) - shift),
            shift,
            notation,
          });
        }
        return true;
      default:
        return false;
    }
  };

  const close = (shift: number) => {
    if (open?.index !== undefined)
      rememberAbcShift(file, blocks, open.index, shift);
    setOpen(null);
  };
  const save =
    onSave && open?.index !== undefined
      ? (shift: number) => {
          const index = open.index as number;
          setOpen(null);
          // Ya va en la música: en el aparato, a su tono.
          rememberAbcShift(file, blocks, index, 0);
          onSave(index, shift);
        }
      : undefined;
  const viewer = <AbcViewer source={open} onClose={close} onSave={save} />;
  /** Su script detrás de otro (los apuntes) para `overlayScript`. */
  const withScript = (other: string | null | undefined) =>
    [other, script].filter(Boolean).join('\n') || null;
  /** Para `useSongProcessor`: plegadas, tuyas y transportadas, en el HTML. */
  const sheet = useMemo(
    () => ({ abcFolded: folded, abcOwn: own, abcShift: shifts }),
    [folded, own, shifts],
  );
  return { script, withScript, onMessage, viewer, folded, own, sheet };
}

/** Los mensajes de la hoja: el primero que lo reconoce se lo queda. */
export function firstHandler(
  ...hs: ((data: unknown) => boolean | void)[]
): (data: unknown) => boolean {
  return (data) => hs.some((fn) => fn(data) === true);
}
