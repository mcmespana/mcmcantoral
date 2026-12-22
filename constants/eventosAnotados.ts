/**
 * Eventos anotados a mano: conciertos sueltos que no son el de la
 * configuración (`songs/cantoralConfig`), para poder convertir playlists en
 * repertorios suyos (`docs/planes/fork-cantoral/12-playlists-y-eventos.md` §9).
 * Salen en Playlists → Eventos aunque aún no tengan ningún repertorio.
 *
 * El `id` no se cambia nunca: es con el que se guardan sus repertorios.
 */
export interface NotedEvent {
  id: string;
  title: string;
  /** `YYYY-MM-DD`. */
  date: string;
  place?: string;
}

export const EVENTOS_ANOTADOS: NotedEvent[] = [
  {
    id: 'conciertito-diputacion-2026-12-22',
    title: 'Conciertito Diputación 22 diciembre fumfumfum',
    date: '2026-12-22',
    place: 'Diputación',
  },
];
