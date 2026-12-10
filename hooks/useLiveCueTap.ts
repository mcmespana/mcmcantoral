/**
 * Directo, quien dirige: **doble toque** en una sección de su hoja =
 * «estamos aquí» (`utils/liveSections.ts`, `liveCueTapScript`). Otro doble
 * toque en la misma lo quita. Solo en la canción que suena.
 *
 * Con «el pedal pasa de sección» (Ajustes → Pedal), `pedalStep` mueve la
 * marca a la sección siguiente/anterior.
 *
 * Devuelve si está activo (para `SongDisplay`), el manejador del mensaje de
 * la hoja (`true` si era suyo) y `pedalStep` (`true` si el pedal era suyo).
 */
import { useEffect, useRef } from 'react';
import { useLive } from '@/contexts/LiveContext';
import { usePedalSettings } from '@/hooks/usePedalSettings';
import { cueForTap, sectionsForCue, stepCue } from '@/utils/liveSections';
import { h } from '@/utils/haptics';

/** Espera entre pasar página y mover «vamos por aquí» (ms). */
export const TURN_CUE_MS = 700;

export function useLiveCueTap(filename: string, content?: string | null) {
  const live = useLive();
  const { settings: pedal } = usePedalSettings();
  const state = live.view.state;
  const on =
    live.role === 'master' && !live.free && state?.song?.filename === filename;
  // Pasar página = «vamos por aquí» a la primera sección de la página
  // (`prefs.cueOnTurn`), con espera: dos toques seguidos mandan uno solo.
  // Lo pendiente de pasar página no vale si después se pasa otra, se marca
  // a mano (doble toque, pedal) o se cambia de canción (revisión, 10/12/2026).
  const turnTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const clearTurn = () => {
    if (turnTimer.current) clearTimeout(turnTimer.current);
    turnTimer.current = null;
  };
  useEffect(
    () => () => {
      if (turnTimer.current) clearTimeout(turnTimer.current);
      turnTimer.current = null;
    },
    [filename],
  );
  const onMessage = (data: unknown): boolean => {
    const d = data as { type?: string; index?: number; first?: number } | null;
    if (d?.type === 'sheet-turn') {
      if (!on || !live.prefs.cueOnTurn) return true;
      clearTurn();
      const first = d.first;
      // -1: en esta página solo sigue la sección de la anterior.
      if (typeof first !== 'number' || first < 0) return true;
      turnTimer.current = setTimeout(() => {
        turnTimer.current = null;
        if (first === state?.section) return;
        // Sin etiqueta y como `turn`: a quien sigue, solo un parpadeo en
        // esa sección (ni cinta «Ahora: …» ni anillo; usuario, 11/12/2026).
        live.cueSection(first, undefined, 'turn');
      }, TURN_CUE_MS);
      return true;
    }
    if (d?.type !== 'live-section-dbltap') return false;
    if (!on || typeof d.index !== 'number') return true;
    clearTurn();
    const cue = cueForTap(
      d.index,
      state?.section,
      sectionsForCue(state?.song?.content ?? content ?? undefined),
    );
    h.select();
    // La cinta «Ahora: …» es solo de la consola: el doble toque, `tap`.
    if (cue) live.cueSection(cue.index, cue.label, 'tap');
    else live.cueSection(null);
    return true;
  };
  const pedalStep = (dir: 1 | -1): boolean => {
    if (!on || !pedal.sections) return false;
    const cue = stepCue(
      state?.section,
      sectionsForCue(state?.song?.content ?? content ?? undefined),
      dir,
    );
    if (!cue) return false;
    clearTurn();
    h.select();
    live.cueSection(cue.index, cue.label, 'tap');
    return true;
  };
  return { on, onMessage, pedalStep };
}
