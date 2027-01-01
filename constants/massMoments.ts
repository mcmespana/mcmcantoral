/**
 * Catálogo de «Canciones para esta semana» (`docs/funcionalidades/CANTOS_DOMINGO.md`):
 * qué momentos tiene la misa y qué etiqueta convierte una canción en candidata
 * de un tiempo o de una fiesta. Solo datos, sin lógica: la lógica vive en
 * `utils/sundaySongs.ts`.
 *
 * El vocabulario de etiquetas de abajo es la FORMA acordada, no un inventario
 * medido: la Fase 0 del plan (contar qué etiquetas litúrgicas hay de verdad en
 * `songs/data`) no se ha hecho. Una etiqueta que no esté aquí no estorba (la
 * canción se queda «neutra»); una que sobre tampoco. Se amplía sin tocar la
 * lógica: añade el slug (sin tildes, en minúscula, con guiones) a la tabla.
 */
import type { SeasonId } from '@/utils/liturgicalDay';

export type MassMomentId =
  | 'entrada'
  | 'piedad'
  | 'gloria'
  | 'salmo'
  | 'aleluya'
  | 'ofertorio'
  | 'santo'
  | 'padrenuestro'
  | 'paz'
  | 'comunion'
  | 'gracias'
  | 'salida';

/** Las partes de la misa, para agrupar las casillas. */
export type MassPartId = 'inicio' | 'palabra' | 'eucaristia' | 'final';

export const MASS_PARTS: readonly { id: MassPartId; label: string }[] = [
  { id: 'inicio', label: 'Al empezar' },
  { id: 'palabra', label: 'La Palabra' },
  { id: 'eucaristia', label: 'La Eucaristía' },
  { id: 'final', label: 'Al terminar' },
];

export interface MassMoment {
  id: MassMomentId;
  label: string;
  part: MassPartId;
  /**
   * «Rellenar» la pone sola. Las demás se cantan unas veces sí y otras no
   * (el Gloria casi nunca, el Salmo a veces): enseñan su sugerencia, pero
   * las marca la persona.
   */
  usual: boolean;
  /** Claves de `songs/data` de las que bebe (las canciones de esas categorías). */
  categories: readonly string[];
  /** Etiquetas (slug) que hacen candidata a una canción de OTRA categoría. */
  tags: readonly string[];
  /**
   * La categoría «Gloria - Piedad» junta dos momentos: se separan por si el
   * título dice «Gloria» (`true`) o no (`false`).
   */
  gloriaInTitle?: boolean;
  /**
   * La letra es siempre la misma oración: las lecturas no dicen nada de cuál
   * pega más, así que no cuentan.
   */
  fixedText?: boolean;
}

/** Los momentos con categoría propia, en orden de misa. */
export const MASS_MOMENTS: readonly MassMoment[] = [
  {
    id: 'entrada',
    label: 'Entrada',
    part: 'inicio',
    usual: true,
    categories: ['entrada'],
    tags: ['entrada'],
  },
  {
    id: 'piedad',
    label: 'Piedad',
    part: 'inicio',
    fixedText: true,
    usual: false,
    categories: ['gloria'],
    tags: [],
    gloriaInTitle: false,
  },
  {
    id: 'gloria',
    label: 'Gloria',
    part: 'inicio',
    fixedText: true,
    usual: false,
    categories: ['gloria'],
    tags: [],
    gloriaInTitle: true,
  },
  {
    id: 'salmo',
    label: 'Salmo',
    part: 'palabra',
    usual: false,
    categories: ['salmos'],
    tags: [],
  },
  {
    id: 'aleluya',
    label: 'Aleluya',
    part: 'palabra',
    usual: true,
    categories: ['aleluya'],
    tags: ['aclamacion'],
  },
  {
    id: 'ofertorio',
    label: 'Ofertorio',
    part: 'eucaristia',
    usual: true,
    categories: ['ofertorio'],
    tags: ['ofertorio'],
  },
  {
    id: 'santo',
    label: 'Santo',
    part: 'eucaristia',
    fixedText: true,
    usual: true,
    categories: ['santo'],
    tags: [],
  },
  {
    id: 'padrenuestro',
    label: 'Padrenuestro',
    part: 'eucaristia',
    fixedText: true,
    usual: false,
    categories: ['padrenuestro'],
    tags: [],
  },
  {
    id: 'paz',
    label: 'Paz',
    part: 'eucaristia',
    usual: false,
    categories: ['paz'],
    tags: [],
  },
  {
    id: 'comunion',
    label: 'Comunión',
    part: 'eucaristia',
    usual: true,
    categories: ['comunion', 'adoracion'],
    tags: ['comunion'],
  },
  {
    id: 'gracias',
    label: 'Acción de gracias',
    part: 'eucaristia',
    usual: false,
    categories: ['gracias'],
    tags: [],
  },
  {
    id: 'salida',
    label: 'Salida',
    part: 'final',
    usual: true,
    categories: ['salida'],
    tags: ['envio', 'mariana'],
  },
];

/** Tiempos en los que no se canta el Gloria… */
export const NO_GLORIA_SEASONS: readonly SeasonId[] = [
  'adviento',
  'cuaresma',
  'semana_santa',
];

/** …salvo estas fiestas, que caen dentro y sí lo llevan. */
export const GLORIA_FEASTS: readonly string[] = [
  'inmaculada',
  'san_jose',
  'jueves_santo',
  'sabado_santo',
];

/** Cómo se llama el momento del Aleluya cuando no se canta el Aleluya. */
export const ACCLAMATION_LABEL = 'Aclamación';

/** Etiqueta que marca una aclamación antes del Evangelio (sin «Aleluya»). */
export const ACCLAMATION_TAG = 'aclamacion';

/** Tiempos en los que no se canta el Aleluya. */
export const NO_ALLELUIA_SEASONS: readonly SeasonId[] = [
  'cuaresma',
  'semana_santa',
];

/** Qué tiempo o fiesta marca una etiqueta (o un texto de `liturgicalTime`). */
export interface LiturgicalMark {
  season?: SeasonId;
  /** Id de fiesta canónico (ver `canonicalFeastId` en `utils/sundaySongs.ts`). */
  feast?: string;
}

/**
 * Slug de etiqueta (o palabra de `liturgicalTime`, con guiones por espacios) →
 * tiempo o fiesta. Los ids de fiesta son los de `fechas_especiales` del
 * calendario, salvo `ascension` y `corpus`, que juntan sus dos fechas.
 */
export const SEASON_TAGS: Readonly<Record<string, LiturgicalMark>> = {
  // Tiempos
  adviento: { season: 'adviento' },
  navidad: { season: 'navidad' },
  cuaresma: { season: 'cuaresma' },
  'semana-santa': { season: 'semana_santa' },
  pascua: { season: 'pascua' },
  'tiempo-de-pascua': { season: 'pascua' },
  ordinario: { season: 'ordinario' },
  'tiempo-ordinario': { season: 'ordinario' },
  // Fiestas
  'domingo-de-ramos': { feast: 'domingo_ramos' },
  ramos: { feast: 'domingo_ramos' },
  resurreccion: { feast: 'domingo_resurreccion' },
  ascension: { feast: 'ascension' },
  pentecostes: { feast: 'pentecostes' },
  'espiritu-santo': { feast: 'pentecostes' },
  trinidad: { feast: 'santisima_trinidad' },
  'santisima-trinidad': { feast: 'santisima_trinidad' },
  corpus: { feast: 'corpus' },
  'corpus-christi': { feast: 'corpus' },
  'cristo-rey': { feast: 'cristo_rey' },
  epifania: { feast: 'epifania' },
  reyes: { feast: 'epifania' },
  'sagrada-familia': { feast: 'sagrada_familia' },
  'bautismo-del-senor': { feast: 'bautismo_del_senor' },
  'todos-los-santos': { feast: 'todos_los_santos' },
  inmaculada: { feast: 'inmaculada' },
  asuncion: { feast: 'asuncion' },
  natividad: { feast: 'navidad' },
};
