/**
 * Textos cortos de un repertorio para las tarjetas (Inicio, la lista, los
 * bloques del evento).
 */
import { isSong, type Repertorio } from '@/services/repertorios';

/** «sáb 19 dic» de un `YYYY-MM-DD`. */
export function shortDate(iso: string | undefined): string {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  const date = new Date(y, m - 1, d);
  const days = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
  const months = [
    'ene',
    'feb',
    'mar',
    'abr',
    'may',
    'jun',
    'jul',
    'ago',
    'sep',
    'oct',
    'nov',
    'dic',
  ];
  return `${days[date.getDay()]} ${d} ${months[m - 1]}`;
}

/** «12 · ~38 min» de un repertorio. */
export function repertorioMeta(
  rep: Repertorio,
  seconds: number,
  unknownSongs: number,
): string {
  const songs = rep.items.filter(isSong).length;
  const parts = [`${songs} ${songs === 1 ? 'canción' : 'canciones'}`];
  if (seconds > 0) {
    parts.push(`${unknownSongs > 0 ? '~' : ''}${Math.round(seconds / 60)} min`);
  }
  return parts.join(' · ');
}
