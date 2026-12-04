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
import { useLive } from '@/contexts/LiveContext';
import { usePedalSettings } from '@/hooks/usePedalSettings';
import { cueForTap, sectionsForCue, stepCue } from '@/utils/liveSections';
import { h } from '@/utils/haptics';

export function useLiveCueTap(filename: string, content?: string | null) {
  const live = useLive();
  const { settings: pedal } = usePedalSettings();
  const state = live.view.state;
  const on =
    live.role === 'master' && !live.free && state?.song?.filename === filename;
  const onMessage = (data: unknown): boolean => {
    const d = data as { type?: string; index?: number } | null;
    if (d?.type !== 'live-section-dbltap') return false;
    if (!on || typeof d.index !== 'number') return true;
    const cue = cueForTap(
      d.index,
      state?.section,
      sectionsForCue(state?.song?.content ?? content ?? undefined),
    );
    h.select();
    if (cue) live.cueSection(cue.index, cue.label);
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
    h.select();
    live.cueSection(cue.index, cue.label);
    return true;
  };
  return { on, onMessage, pedalStep };
}
