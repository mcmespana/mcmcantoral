/**
 * «¿Qué tocas?»: un instrumento concreto y lo que trae de serie
 * (`utils/songVoicing.ts`). Elegirlo deja la hoja lista sin tocar nada más:
 *
 *  · Voz y batería: solo la letra (sin acordes).
 *  · Guitarra y teclado: con cejilla (SOL C/5 sale como SOL C/5).
 *  · Bajo: tono real (SOL C/5 sale como DO); se puede cambiar.
 *  · Violín y vientos: tono real siempre (no hay cejilla que poner) y, si
 *    el instrumento transporta, ya transportado: trompeta y clarinete en
 *    Si♭ (+2), saxo alto en Mi♭ (−3), saxo tenor en Si♭ (+2).
 *
 * El instrumento de directo (`Instrumento`, el de los avisos y los apuntes)
 * sale de aquí: la trompeta es «viento», el violín «cuerda».
 *
 * Lógica PURA (`__tests__/instrumentPresets.test.ts`).
 */
import type { Instrumento } from '@/services/live/protocol';
import type { CapoMode, PlayPrefs } from '@/utils/songVoicing';

export const MIS_INSTRUMENTOS = [
  'voz',
  'guitarra',
  'teclado',
  'bajo',
  'bateria',
  'violin',
  'flauta',
  'trompeta',
  'clarinete',
  'saxoAlto',
  'saxoTenor',
] as const;
export type MiInstrumento = (typeof MIS_INSTRUMENTOS)[number];

export interface InstrumentPreset {
  label: string;
  mark: string;
  /** El de directo (avisos, apuntes, partes). */
  inst: Instrumento;
  /** Con acordes. */
  chords: boolean;
  /** Cejilla de serie (sin ella, el tono real). */
  capo: boolean;
  /** Puede elegir ver la cejilla o el tono real. */
  capoChoice: boolean;
  /** Transporta: semitonos sobre lo que suena. */
  shift: number;
  /** Se le pregunta en qué está afinado. */
  tuningChoice: boolean;
}

export const PRESETS: Record<MiInstrumento, InstrumentPreset> = {
  voz: p('Voz', '🎤', 'voz', { chords: false }),
  guitarra: p('Guitarra', '🎸', 'guitarra', { capo: true, capoChoice: true }),
  teclado: p('Teclado', '🎹', 'teclado', { capo: true, capoChoice: true }),
  // Sin emoji: no hay uno de bajo y el 🎸 es de la guitarra (design.md §4).
  bajo: p('Bajo', '', 'bajo', { capoChoice: true }),
  bateria: p('Batería', '🥁', 'percusion', { chords: false }),
  violin: p('Violín', '🎻', 'cuerda', {}),
  flauta: p('Flauta', '🎶', 'viento', { tuningChoice: true }),
  trompeta: p('Trompeta', '🎺', 'viento', { shift: 2, tuningChoice: true }),
  clarinete: p('Clarinete', '🎷', 'viento', { shift: 2, tuningChoice: true }),
  saxoAlto: p('Saxo alto', '🎷', 'viento', { shift: -3, tuningChoice: true }),
  saxoTenor: p('Saxo tenor', '🎷', 'viento', { shift: 2, tuningChoice: true }),
};

function p(
  label: string,
  mark: string,
  inst: Instrumento,
  o: Partial<Omit<InstrumentPreset, 'label' | 'mark' | 'inst'>>,
): InstrumentPreset {
  return {
    label,
    mark,
    inst,
    chords: o.chords ?? true,
    capo: o.capo ?? false,
    capoChoice: o.capoChoice ?? false,
    shift: o.shift ?? 0,
    tuningChoice: o.tuningChoice ?? false,
  };
}

/** En qué está afinado (los vientos): lo que se escribe sobre lo que suena. */
export const TUNINGS: readonly { v: number; text: string }[] = [
  { v: 0, text: 'DO' },
  { v: 2, text: 'Si♭' },
  { v: -3, text: 'Mi♭' },
  { v: -5, text: 'Fa' },
];

export const tuningLabel = (shift: number) =>
  TUNINGS.find((t) => t.v === shift)?.text ?? `${shift}`;

/** Lo que cambia al elegir un instrumento. */
export interface PresetPatch {
  prefs: {
    instrument: MiInstrumento;
    inst: Instrumento[];
    capoMode: CapoMode;
    shift: number;
  };
  chordsVisible: boolean;
}

export function applyPreset(id: MiInstrumento): PresetPatch {
  const pr = PRESETS[id];
  return {
    prefs: {
      instrument: id,
      inst: [pr.inst],
      capoMode: pr.capo ? 'capo' : 'real',
      shift: pr.shift,
    },
    chordsVisible: pr.chords,
  };
}

export interface InstrumentPrefs extends PlayPrefs {
  instrument?: MiInstrumento | null;
}

/**
 * El instrumento de este aparato. Con lo de antes (solo `inst`, sin
 * `instrument`) se deduce: el primero que case, y los vientos por su
 * afinación.
 */
export function currentInstrument(
  prefs: InstrumentPrefs,
): MiInstrumento | null {
  if (prefs.instrument && PRESETS[prefs.instrument]) return prefs.instrument;
  const order: Instrumento[] = [
    'guitarra',
    'teclado',
    'bajo',
    'viento',
    'cuerda',
    'percusion',
    'voz',
  ];
  const inst = order.find((i) => prefs.inst.includes(i));
  switch (inst) {
    case 'guitarra':
    case 'teclado':
    case 'bajo':
    case 'voz':
      return inst;
    case 'percusion':
      return 'bateria';
    case 'cuerda':
      return 'violin';
    case 'viento':
      return prefs.shift === -3
        ? 'saxoAlto'
        : prefs.shift === 2
          ? 'trompeta'
          : 'flauta';
    default:
      return null;
  }
}

/** ¿Este aparato puede elegir ver la cejilla? (sin instrumento, sí). */
export function canChooseCapo(prefs: InstrumentPrefs): boolean {
  const id = currentInstrument(prefs);
  return id ? PRESETS[id].capoChoice : true;
}

/**
 * Los instrumentos de directo a los que se les puede poner cejilla (o que
 * la «leen», como el teclado que toca las posturas de la guitarra): la
 * guitarra, el teclado y el bajo. Ni el viento, ni la cuerda (violín), ni
 * la voz, ni la percusión: a esos se les cambia el **tono** (usuario,
 * 16/12/2026: «la trompeta no puede tener cejillas»).
 */
export const CAPO_INSTRUMENTOS: readonly Instrumento[] = [
  'guitarra',
  'teclado',
  'bajo',
];

const INST_NAME: Record<Instrumento, string> = {
  voz: 'Las voces',
  guitarra: 'La guitarra',
  bajo: 'El bajo',
  percusion: 'La percusión',
  teclado: 'El teclado',
  viento: 'El viento',
  cuerda: 'La cuerda',
};

/**
 * Si la cejilla de la hoja de Tono y cejilla no se puede tocar, por qué (si
 * se puede, `null`). `who`: a quién se le está cambiando («¿Para quién?»):
 * `'todos'` es la de las guitarras (siempre se puede); un instrumento, el
 * suyo; `null` (sin «¿Para quién?»), lo que ves tú: manda tu instrumento.
 */
export function capoLock(
  who: Instrumento | 'todos' | null,
  prefs: InstrumentPrefs,
): string | null {
  if (who === 'todos') return null;
  if (who) {
    return CAPO_INSTRUMENTOS.includes(who)
      ? null
      : `${INST_NAME[who]} no lleva cejilla: se le cambia el tono.`;
  }
  const id = currentInstrument(prefs);
  if (!id) return null;
  const pr = PRESETS[id];
  if (pr.capo || pr.capoChoice || CAPO_INSTRUMENTOS.includes(pr.inst)) {
    return null;
  }
  const shift = prefs.shift ?? pr.shift;
  const real = shift
    ? `ves el tono real ya transportado para tu ${pr.label.toLowerCase()} en ${tuningLabel(shift)}`
    : 'ves el tono real';
  return `${pr.label}: sin cejilla, ${real}. Si hace falta, cambia el tono.`;
}
