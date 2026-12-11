import { useCantoralConfig } from '@/hooks/useCantoralConfig';
import { listVocab, type ListVocab } from '@/utils/vocab';

/** «Playlist», siempre (D-24, `utils/vocab.ts`). */
export function useListVocab(): ListVocab {
  return listVocab(useCantoralConfig().effectiveMode);
}
