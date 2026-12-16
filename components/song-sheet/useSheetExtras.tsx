/**
 * Lo que MCM Cantoral pone encima de la hoja de una canción, junto: el
 * «estamos aquí» con doble toque de quien dirige (`hooks/useLiveCueTap.ts`),
 * las partituras plegadas y en grande (`useAbcParts`) y los apuntes (que
 * vienen de fuera). Devuelve lo que necesita `SongDisplay` y el visor.
 */
import { useLiveCueTap } from '@/hooks/useLiveCueTap';
import { firstHandler, useAbcParts } from '@/components/song-sheet/useAbcParts';

export function useSheetExtras(
  filename: string,
  content: string | null | undefined,
  apuntes: {
    script: string | null | undefined;
    onMessage: (data: unknown) => boolean | void;
  },
  /** Las partituras plegadas que van en el HTML (`useAbcFoldedScores`). */
  abcFolded: readonly number[],
  /** Admin: guardar en el cantoral una partitura transportada en grande. */
  onSaveScoreShift?: (index: number, shift: number) => void,
) {
  const cueTap = useLiveCueTap(filename, content);
  const abc = useAbcParts(filename, content, abcFolded, onSaveScoreShift);
  return {
    onMessage: firstHandler(cueTap.onMessage, abc.onMessage, apuntes.onMessage),
    overlayScript: abc.withScript(apuntes.script),
    liveCueTap: cueTap.on,
    pedalStep: cueTap.pedalStep,
    viewer: abc.viewer,
  };
}
