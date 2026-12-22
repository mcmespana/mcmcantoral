/**
 * Convertir una PLAYLIST en REPERTORIO de la edición en curso de un evento
 * (`12-playlists-y-eventos.md` §8). Lógica pura; lo que habla con la nube está
 * en `services/eventPacks.ts`. Tests: `__tests__/publicarRepertorio.test.ts`.
 */
import { transposeKey } from '@/utils/transposeKey';
import {
  isBreak,
  parsePacks,
  semitonesBetween,
  type Repertorio,
  type RepertorioItem,
  type RepertorioSongItem,
} from './model';

export interface PublishTarget {
  eventId: string;
  eventTitle: string;
  year: number | null;
  place?: string;
  choir?: { id?: string; name: string };
}

/**
 * El id publicado sale del de la playlist: volver a publicarla la ACTUALIZA
 * (aunque se le cambie el nombre) y dos playlists no se pisan.
 */
export const publishedIdOf = (rep: Repertorio): string =>
  `pl-${rep.id.replace(/[^a-zA-Z0-9_-]/g, '_')}`;

/** Una playlist con el formato de `songs/packs`. */
export function toEventPack(
  rep: Repertorio,
  target: PublishTarget,
  originalKey: (item: RepertorioSongItem) => string | undefined,
): Record<string, unknown> {
  const items: RepertorioItem[] = rep.items.map((it) => {
    if (isBreak(it)) return it;
    const { transpose, key, baseKey: _b, ...rest } = it;
    const base = originalKey(it);
    const semis = transpose ?? (key && base ? semitonesBetween(base, key) : 0);
    // El tono del día va escrito, como en los packs: quien ya lo había abierto
    // se entera si cambia (`keepPlayedVoicing`), y aguanta que el cantoral
    // cambie el original. Sin tono conocido, los semitonos.
    if (base) {
      const day = semis ? transposeKey(base, semis) : base;
      // Un original que no se sabe transportar («DO») no pierde los semitonos.
      if ((semitonesBetween(base, day) - semis) % 12 === 0) {
        return { ...rest, key: day };
      }
    }
    return { ...rest, ...(semis ? { transpose: semis } : {}) };
  });
  return JSON.parse(
    JSON.stringify({
      title: rep.name,
      event: [
        [target.eventTitle, target.year].filter(Boolean).join(' '),
        target.place,
      ]
        .filter(Boolean)
        .join(' · '),
      eventId: target.eventId,
      eventTitle: target.eventTitle,
      year: target.year ?? undefined,
      place: target.place,
      choir: target.choir,
      // Delante de los del admin (que empiezan en 1): es lo más reciente.
      order: 0,
      date: rep.date,
      start: rep.start,
      targetMinutes: rep.targetMinutes,
      items,
      fromApp: true,
    }),
  );
}

/** ¿Lo publicado es exactamente lo que hay ahora en la playlist? */
export function isPublishedUpToDate(
  published: Repertorio,
  pack: Record<string, unknown>,
): boolean {
  const [fresh] = parsePacks({ x: pack });
  return (
    fresh.name === published.name &&
    JSON.stringify(fresh.items) === JSON.stringify(published.items)
  );
}
