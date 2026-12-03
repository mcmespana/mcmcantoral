/**
 * La palabra para las listas de canciones que uno se arma: **«Playlist»** en
 * el modo normal y **«Repertorio»** en Navidad, donde el evento de los
 * Villancicos Solidarios trae su repertorio (decisión del usuario,
 * 03/12/2026; matiza D-12). Por dentro todo sigue llamándose `repertorio`
 * (rutas, `services/repertorios`, Firebase): esto es solo lo que se lee.
 *
 * Las dos palabras tienen género distinto («la playlist», «el repertorio»),
 * así que van las frases enteras, no una palabra que se pega.
 */
import type { CantoralMode } from '@/utils/cantoralConfig';

export interface ListVocab {
  /** «playlist» / «repertorio» (minúscula, para en mitad de frase). */
  one: string;
  /** «Playlist» / «Repertorio». */
  One: string;
  /** «playlists» / «repertorios». */
  many: string;
  /** «Playlists» / «Repertorios». */
  Many: string;
  /** «una playlist» / «un repertorio». */
  aOne: string;
  /** «la playlist» / «el repertorio». */
  theOne: string;
  /** «de la playlist» / «del repertorio». */
  ofTheOne: string;
  /** «esta playlist» / «este repertorio». */
  thisOne: string;
  /** «Nueva playlist» / «Nuevo repertorio». */
  newOne: string;
  /** «Tus playlists» / «Tus repertorios». */
  yours: string;
  /** «Playlist vacía» / «Repertorio vacío». */
  empty: string;
  /** «Guardada» / «Guardado». */
  saved: string;
  /** «recibida» / «recibido». */
  received: string;
  /** «importada» / «importado». */
  imported: string;
  /** «a la playlist» / «al repertorio». */
  toTheOne: string;
  /** «vaciada» / «vaciado». */
  emptied: string;
  /** «la última playlist» / «el último repertorio». */
  theLast: string;
  /** «Ver todas» / «Ver todos». */
  seeAll: string;
  /** El nombre de la lista que la app crea sola: «Mi playlist» / «Mi repertorio». */
  myDefault: string;
}

const PLAYLIST: ListVocab = {
  one: 'playlist',
  One: 'Playlist',
  many: 'playlists',
  Many: 'Playlists',
  aOne: 'una playlist',
  theOne: 'la playlist',
  ofTheOne: 'de la playlist',
  thisOne: 'esta playlist',
  newOne: 'Nueva playlist',
  yours: 'Tus playlists',
  empty: 'Playlist vacía',
  saved: 'Guardada',
  received: 'recibida',
  imported: 'importada',
  seeAll: 'Ver todas',
  myDefault: 'Mi playlist',
  theLast: 'la última playlist',
  toTheOne: 'a la playlist',
  emptied: 'vaciada',
};

const REPERTORIO: ListVocab = {
  one: 'repertorio',
  One: 'Repertorio',
  many: 'repertorios',
  Many: 'Repertorios',
  aOne: 'un repertorio',
  theOne: 'el repertorio',
  ofTheOne: 'del repertorio',
  thisOne: 'este repertorio',
  newOne: 'Nuevo repertorio',
  yours: 'Tus repertorios',
  empty: 'Repertorio vacío',
  saved: 'Guardado',
  received: 'recibido',
  imported: 'importado',
  seeAll: 'Ver todos',
  myDefault: 'Mi repertorio',
  theLast: 'el último repertorio',
  toTheOne: 'al repertorio',
  emptied: 'vaciado',
};

export function listVocab(mode: CantoralMode): ListVocab {
  return mode === 'navidad' ? REPERTORIO : PLAYLIST;
}

/**
 * El nombre que se enseña de una lista. La que crea la app sola se guarda
 * como «Mi repertorio» (así viene de MCM App y así está en los móviles): se
 * lee en la palabra del modo. Las que ha nombrado alguien, tal cual.
 */
export function displayListName(name: string, v: ListVocab): string {
  return name === 'Mi repertorio' || name === 'Mi playlist'
    ? v.myDefault
    : name;
}
