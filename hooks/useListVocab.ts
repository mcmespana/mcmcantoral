import { useCantoralConfig } from '@/hooks/useCantoralConfig';
import { listVocab, type ListVocab } from '@/utils/vocab';

/** «Playlist» o «Repertorio» según el modo del cantoral (`utils/vocab.ts`). */
export function useListVocab(): ListVocab {
  return listVocab(useCantoralConfig().effectiveMode);
}
