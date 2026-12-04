/**
 * «Qué instrumentos tienen parte propia» en la canción que suena, para la
 * consola de quien dirige (`TODO.md`, cola paso 2): así sabe a quién avisar
 * antes de arrancar.
 *
 * Junta en una fila por instrumento:
 *  - su **parte** (`Parts`, `utils/songVoicing.ts`): el tono y la cejilla en
 *    que lo toca («🎹 Teclados · DO»), con ⚠ si suena distinto que «todos»;
 *  - sus **marcas** de la canción (`utils/songLeads.ts`): empieza, solo,
 *    cierra;
 *  - si tiene **partitura** en la canción (`utils/abcParts.ts`);
 *  - cuántos siguen ahora con ese instrumento (`presenceSummary`).
 *
 * Solo salen los instrumentos con parte o con marca. Lógica PURA
 * (`__tests__/liveConsoleParts.test.ts`).
 */
import {
  INSTRUMENTOS,
  INSTRUMENTO_LABEL,
  type Instrumento,
} from '@/services/live/protocol';
import type { Notation } from '@/utils/chordNotation';
import { INSTRUMENTO_MARK, type SongLeads } from '@/utils/songLeads';
import {
  capoLabel,
  keyName,
  wrapSemis,
  type Parts,
  type Voicing,
} from '@/utils/songVoicing';

export interface ConsolePart {
  inst: Instrumento;
  /** «🎹» (o «bajo»). */
  mark: string;
  /** «Teclados». */
  label: string;
  /** «DO · C/2» si tiene parte; si no, vacío. */
  voicing: string;
  /** «empieza», «solo», «cierra», «partitura». */
  roles: string[];
  /** Cuántos siguen ahora con ese instrumento. */
  followers: number;
  /** Su parte suena en otro tono que «todos». */
  mismatch: boolean;
}

export interface ConsolePartsInput {
  key?: string | null;
  songCapo?: number;
  /** «Para todos»: semitonos y cejilla cambiada. */
  transpose?: number;
  capoOverride?: number | null;
  parts?: Parts | null;
  leads?: SongLeads | null;
  /** Instrumentos con partitura ABC en la canción. */
  scores?: readonly Instrumento[];
  byInstrument?: Partial<Record<Instrumento, number>>;
  notation?: Notation;
}

const ROLE: [keyof SongLeads, string][] = [
  ['intro', 'empieza'],
  ['solo', 'solo'],
  ['outro', 'cierra'],
];

export function consoleParts(i: ConsolePartsInput): ConsolePart[] {
  const base: Voicing = {
    transpose: i.transpose ?? 0,
    capo: i.capoOverride ?? i.songCapo ?? 0,
  };
  const sounds = (v: Voicing) => wrapSemis(v.transpose + v.capo);
  const out: ConsolePart[] = [];
  for (const inst of INSTRUMENTOS) {
    const part = i.parts?.[inst];
    const roles = ROLE.filter(([k]) => i.leads?.[k]?.includes(inst)).map(
      ([, r]) => r,
    );
    if (i.scores?.includes(inst)) roles.push('partitura');
    if (!part && !roles.length) continue;
    const voicing = part
      ? [keyName(i.key, part.transpose, i.notation), capoLabel(part.capo)]
          .filter(Boolean)
          .join(' · ') ||
        // Sin tono en la canción: al menos los semitonos.
        (part.transpose
          ? `${part.transpose > 0 ? '+' : '−'}${Math.abs(part.transpose)}`
          : '')
      : '';
    out.push({
      inst,
      mark: INSTRUMENTO_MARK[inst],
      label: INSTRUMENTO_LABEL[inst],
      voicing,
      roles,
      followers: i.byInstrument?.[inst] ?? 0,
      mismatch: !!part && sounds(part) !== sounds(base),
    });
  }
  return out;
}

/** Para el lector de pantalla y el texto de la fila. */
export function consolePartText(p: ConsolePart): string {
  return [
    p.voicing,
    ...p.roles,
    p.followers
      ? `${p.followers} ${p.followers === 1 ? 'sigue' : 'siguen'}`
      : '',
  ]
    .filter(Boolean)
    .join(' · ');
}
