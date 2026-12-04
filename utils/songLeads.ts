/**
 * «Empieza la trompeta», «solo de guitarra»: lo que se apuntaba con un emoji
 * en la hoja de papel del repertorio. Va en cada canción del repertorio
 * (`RepertorioSongItem.intro` / `.solo`), viaja al directo y se ve en la
 * Lista del Atril (también quien sigue) y en «Siguiente · …».
 *
 * Usa los instrumentos de siempre (`INSTRUMENTOS`: los de los avisos y las
 * capas de apuntes). Lógica PURA (`__tests__/songLeads.test.ts`).
 */
import {
  INSTRUMENTOS,
  INSTRUMENTO_LABEL,
  type Instrumento,
} from '@/services/live/protocol';

export type LeadKind = 'intro' | 'solo';

export interface SongLeads {
  /** Quién empieza (la melodía de inicio). */
  intro?: Instrumento[];
  /** Quién tiene un solo. */
  solo?: Instrumento[];
}

export const LEAD_KINDS: LeadKind[] = ['intro', 'solo'];

export const LEAD_KIND_LABEL: Record<LeadKind, string> = {
  intro: 'Empieza',
  solo: 'Solo',
};

/**
 * La marca corta de cada instrumento. El bajo no tiene emoji propio (el de
 * la guitarra lo confundiría): va con su nombre.
 */
export const INSTRUMENTO_MARK: Record<Instrumento, string> = {
  voz: '🎤',
  guitarra: '🎸',
  bajo: 'bajo',
  percusion: '🥁',
  teclado: '🎹',
  viento: '🎺',
  cuerda: '🎻',
};

/** Lista limpia: solo instrumentos conocidos, sin repetir, en su orden. */
export function parseLeadList(raw: unknown): Instrumento[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out = INSTRUMENTOS.filter((i) => raw.includes(i));
  return out.length ? out : undefined;
}

/** Las marcas de una canción (sin campos vacíos). */
export function leadsOf(item: SongLeads | null | undefined): SongLeads {
  const intro = parseLeadList(item?.intro);
  const solo = parseLeadList(item?.solo);
  return { ...(intro ? { intro } : {}), ...(solo ? { solo } : {}) };
}

export function hasLeads(item: SongLeads | null | undefined): boolean {
  return !!(item?.intro?.length || item?.solo?.length);
}

/** `item` con estas marcas (las de antes, fuera). */
export function withLeads<T extends SongLeads>(item: T, leads: SongLeads): T {
  const { intro: _i, solo: _s, ...rest } = item;
  return { ...rest, ...leadsOf(leads) } as T;
}

/** Pone o quita un instrumento de «empieza» o de «solo». */
export function toggleLead(
  item: SongLeads | null | undefined,
  kind: LeadKind,
  inst: Instrumento,
): SongLeads {
  const cur = leadsOf(item);
  const list = cur[kind] ?? [];
  const next = list.includes(inst)
    ? list.filter((i) => i !== inst)
    : [...list, inst];
  return leadsOf({ ...cur, [kind]: next });
}

/** Lo corto, para una fila: «empieza 🎺 · solo 🎸 bajo». */
export function leadsText(item: SongLeads | null | undefined): string {
  const l = leadsOf(item);
  return LEAD_KINDS.filter((k) => l[k])
    .map((k) => `${k === 'intro' ? 'empieza' : 'solo'} ${marks(l[k]!)}`)
    .join(' · ');
}

/** Solo los emojis, para «Siguiente · Noche de paz 🎺 🎸» (quien empieza, delante). */
export function leadsMarks(item: SongLeads | null | undefined): string {
  const l = leadsOf(item);
  const intro = l.intro ?? [];
  return marks([...intro, ...(l.solo ?? []).filter((i) => !intro.includes(i))]);
}

/** Para el lector de pantalla: «empieza viento; solo de guitarras». */
export function leadsA11y(item: SongLeads | null | undefined): string {
  const l = leadsOf(item);
  const names = (list: Instrumento[]) =>
    list.map((i) => INSTRUMENTO_LABEL[i].toLowerCase()).join(' y ');
  return [
    l.intro ? `empieza ${names(l.intro)}` : null,
    l.solo ? `solo de ${names(l.solo)}` : null,
  ]
    .filter(Boolean)
    .join('; ');
}

function marks(list: Instrumento[]): string {
  return list.map((i) => INSTRUMENTO_MARK[i]).join(' ');
}
