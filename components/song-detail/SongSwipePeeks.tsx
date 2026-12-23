/** Las dos pastillas «Anterior · …» / «Siguiente · …» que asoman al deslizar. */
import React from 'react';
import type { SharedValue } from 'react-native-reanimated';
import SongSwipePeek from '@/components/SongSwipePeek';
import { peekTitle, SONG_SWIPE_DISTANCE } from '@/hooks/useSongSwipe';

export default function SongSwipePeeks({
  prev,
  next,
  slide,
  enabled,
  hintSide,
  hintReveal,
  isDark,
}: {
  /** El título de la de al lado; `null` = no hay (o no se desliza). */
  prev: string | null | undefined;
  next: string | null | undefined;
  slide: SharedValue<number>;
  enabled: SharedValue<number>;
  /** Hacia qué lado se enseña la pista del gesto. */
  hintSide: 'prev' | 'next' | null;
  hintReveal: SharedValue<number>;
  isDark: boolean;
}) {
  return (['prev', 'next'] as const).map((side) => {
    const title = side === 'prev' ? prev : next;
    if (title === null) return null;
    return (
      <SongSwipePeek
        key={side}
        side={side}
        title={peekTitle(title)}
        slide={slide}
        enabled={enabled}
        armAt={SONG_SWIPE_DISTANCE}
        reveal={hintSide === side ? hintReveal : undefined}
        isDark={isDark}
      />
    );
  });
}
