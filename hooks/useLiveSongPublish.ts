/**
 * Coro - LÍDER: cuándo se manda al coro la canción que se ve (detalle y
 * pantalla completa). Cambiar el tono o la cejilla lo manda cada pantalla
 * en su sitio; aquí va lo demás:
 *
 * - **Otra canción** (o al pasar a dirigir): se manda. Con
 *   `onMount: false`, la que ya estaba al abrir no (la mandó la de debajo).
 * - **La misma canción con otra letra** (lo que uno acaba de guardar en el
 *   editor, o una partitura que otro ha añadido y llega con el cantoral):
 *   se vuelve a mandar y quien sigue la ve sin tocar nada. Sin el foco (el
 *   editor o la pantalla completa encima) espera y la manda al volver.
 *
 * Tests: `__tests__/useLiveSongPublish.test.tsx`.
 */
import { useEffect, useLayoutEffect, useRef } from 'react';
import { useIsFocused } from 'expo-router/react-navigation';
import { useLive } from '@/contexts/LiveContext';

export function useLiveSongPublish(
  /** `turn`: qué vez, si suena dos veces en la lista (con otro tono). */
  song: { filename?: string; content?: string; turn?: number },
  send: () => void,
  opts: {
    /** Se está siguiendo a otro (pantalla completa): no se manda nada. */
    following?: boolean;
    /** `false`: la canción con la que se abre no se manda. */
    onMount?: boolean;
  } = {},
): void {
  const { filename, content, turn } = song;
  const onMount = opts.onMount ?? true;
  const enabled = useLive().role === 'master' && !opts.following;
  const focused = useIsFocused();
  const publish = useRef(send);
  useLayoutEffect(() => {
    publish.current = send;
  });

  const mounted = useRef(false);
  useEffect(() => {
    const first = !mounted.current;
    mounted.current = true;
    if (first && !onMount) return;
    if (enabled && filename) publish.current();
  }, [enabled, filename, turn, onMount]);

  const sent = useRef({ filename, content });
  useEffect(() => {
    const last = sent.current;
    if (last.filename !== filename) {
      sent.current = { filename, content };
      return;
    }
    if (!focused || last.content === content) return;
    sent.current = { filename, content };
    if (enabled && filename) publish.current();
  }, [filename, content, focused, enabled]);
}
