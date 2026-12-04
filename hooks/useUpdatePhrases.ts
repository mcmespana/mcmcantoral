import { useEffect, useState } from 'react';
import type { CantoralMode } from '@/utils/cantoralConfig';
import { orderPhrases, phraseAt } from '@/utils/otaPhrases';

/**
 * La frase de la pantalla de actualización: una al azar al aparecer y, si la
 * pantalla se alarga, la siguiente cada `intervalMs`, sin repetir hasta agotar
 * todas (`utils/otaPhrases.ts`). Con `active` en `false` no corre ningún
 * temporizador.
 */
export default function useUpdatePhrases(
  active: boolean,
  intervalMs: number,
  mode: CantoralMode = 'normal',
): string {
  const [order, setOrder] = useState<string[]>(() => orderPhrases(mode));
  const [index, setIndex] = useState(0);
  const [wasActive, setWasActive] = useState(active);

  // Cada vez que la pantalla aparece, otra mezcla y otra primera frase. Se
  // ajusta durante el render (patrón de React para «estado que depende de una
  // prop») y no en un efecto, para no pintar un fotograma con la anterior.
  if (active !== wasActive) {
    setWasActive(active);
    if (active) {
      setOrder(orderPhrases(mode));
      setIndex(0);
    }
  }

  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => setIndex((i) => i + 1), intervalMs);
    return () => clearInterval(timer);
  }, [active, intervalMs]);

  return phraseAt(order, index);
}
