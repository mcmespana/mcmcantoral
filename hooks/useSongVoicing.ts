/**
 * Lo que ve ESTE aparato de la canción abierta y cómo se cambia
 * (`utils/songVoicing.ts`): manda «para todos»; cada instrumento ve lo suyo.
 *
 *  · `view`: el tono y la cejilla con que se pinta la hoja.
 *  · `header`: el tachado de lo que se cambió para todos, «Para todos: …»
 *    cuando lo tuyo es otra cosa y el ⚠ de revisar.
 *  · `sheet`: la hoja de Tono y cejilla con su «¿Para quién?».
 */
import { useState } from 'react';
import type { Instrumento } from '@/services/live/protocol';
import type { Notation } from '@/utils/chordNotation';
import {
  capoLabel,
  keyName,
  resolveVoicing,
  wrapSemis,
  type Parts,
  type PlayPrefs,
  type Voicing,
} from '@/utils/songVoicing';
import type {
  VoicingScopeProps,
  VoicingScopeValue,
} from '@/components/song-sheet/VoicingScope';

/** «SOL C/5» (o «5 semitonos» sin tono conocido). */
export function voicingText(
  key: string | undefined,
  v: Voicing,
  notation: Notation,
): string {
  const k = keyName(key, v.transpose, notation);
  return [k, capoLabel(v.capo)].filter(Boolean).join(' ');
}

export function useSongVoicing(o: {
  filename: string | undefined;
  key?: string;
  /** La cejilla de la canción (la del cantoral). */
  songCapo: number;
  notation: Notation;
  /** «Para todos»: lo del repertorio (o lo de quien dirige). */
  base: Voicing;
  parts: Parts | undefined;
  prefs: PlayPrefs;
  /** Se pueden guardar partes (la canción está en el repertorio activo). */
  editable: boolean;
  onSetPart: (inst: Instrumento, v: Voicing | null) => void;
}) {
  const { key, base, parts, prefs, notation, songCapo } = o;
  const view = resolveVoicing(base, parts, prefs);
  const mine = view.source !== 'todos' || view.shift !== 0;
  const forAllText = voicingText(key, base, notation);
  // Lo que suena (sin cejilla): «suena DO».
  const sounds = (v: Voicing) =>
    keyName(key, wrapSemis(v.transpose + v.capo), notation);

  const header = {
    strikeKey: !mine,
    capoWas: !mine && base.capo !== songCapo ? songCapo : undefined,
    forAll: mine && forAllText ? forAllText : undefined,
    voicingWarn: view.mismatch,
  };

  // ── «¿Para quién?» ──
  const [scopeState, setScope] = useState<{
    song?: string;
    v: VoicingScopeValue;
  }>({ v: 'todos' });
  // De serie, lo tuyo si ya tienes algo propio en esta canción; si no, todos.
  const myPart = prefs.inst.find((i) => parts?.[i]);
  const scopeValue: VoicingScopeValue = !o.editable
    ? 'todos'
    : scopeState.song === o.filename
      ? scopeState.v
      : (myPart ?? 'todos');
  const inst = scopeValue === 'todos' ? null : scopeValue;
  const part = inst ? parts?.[inst] : undefined;
  // Sin lo suyo, lo que ese instrumento ve ya (sin cejilla si no es guitarra).
  const instView: Voicing | null = inst
    ? (part ??
      (({ transpose, capo }) => ({ transpose, capo }))(
        resolveVoicing(base, null, { inst: [inst] }),
      ))
    : null;

  const sheet = instView
    ? {
        transpose: instView.transpose,
        capoOverride: instView.capo === songCapo ? null : instView.capo,
        setTranspose: (n: number) =>
          o.onSetPart(inst!, { transpose: wrapSemis(n), capo: instView.capo }),
        setCapo: (c: number | null) =>
          o.onSetPart(inst!, {
            transpose: instView.transpose,
            capo: c ?? songCapo,
          }),
      }
    : null;

  const withParts = Object.keys(parts ?? {}) as Instrumento[];
  const scope: VoicingScopeProps | undefined = o.editable
    ? {
        value: scopeValue,
        onChange: (v) => setScope({ song: o.filename, v }),
        withParts,
        mine: prefs.inst,
        note: inst
          ? part
            ? sounds(part) === sounds(base)
              ? `Suena ${sounds(part)}, como todos.`
              : `Suena ${sounds(part)}; todos, ${sounds(base)}. Revisa.`
            : `Va como todos: ${voicingText(key, instView!, notation)}.`
          : forAllText
            ? `Para todos: ${forAllText}`
            : undefined,
        warn: !!part && sounds(part) !== sounds(base),
        onClear: part ? () => o.onSetPart(inst!, null) : undefined,
        sheet,
      }
    : undefined;

  return { view, header, scope };
}
