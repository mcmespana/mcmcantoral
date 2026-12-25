/**
 * Apuntes en directo que llegan solos (`09-directo-sencillo.md` §6). Lógica
 * PURA (sin red, sin disco, sin React): `__tests__/liveApuntes.test.ts`.
 *
 *  - **Quien dirige** publica todos los apuntes compartibles (Todos y de
 *    instrumento) de las canciones del directo y, a partir de ahí, solo lo
 *    que cambia frente a lo último que publicó (`planApuntesPublish`).
 *  - **Quien sigue** guarda en su aparato lo que llega y borra lo que quien
 *    dirige borra, pero solo lo que llegó por ese directo
 *    (`planFollowerApuntes`).
 */
import {
  isShareable,
  parseApunte,
  type Apunte,
  type ApunteSong,
} from '@/services/apuntes/model';
import { MAX_APUNTES, type ApunteEvento } from './protocol';

/** El apunte tal y como viaja (sin lo que es solo de este aparato). */
export function publishedApunte(a: Apunte): Record<string, unknown> {
  const { orphan: _orphan, ...rest } = a;
  return JSON.parse(JSON.stringify(rest)) as Record<string, unknown>;
}

/** Huella de lo que se publica de un apunte (para saber si ha cambiado). */
export function apunteSignature(a: Apunte): string {
  return JSON.stringify(publishedApunte(a));
}

/** ¿Sirve de clave en Firebase? (sin `. # $ [ ] /` y no vacía). */
export function isDbKey(id: string): boolean {
  return id.length > 0 && id.length <= 200 && !/[.#$[\]/]/.test(id);
}

export function apunteEvento(
  a: Apunte,
  from: string,
  now: number,
): ApunteEvento {
  return { t: 'apunte', id: a.id, apunte: publishedApunte(a), from, at: now };
}

export function apunteBaja(
  id: string,
  from: string,
  now: number,
): ApunteEvento {
  return { t: 'apunte', id, deleted: true, from, at: now };
}

/** Las canciones del directo, sin repetir (por `category/filename`). */
export function liveSongs(songs: ApunteSong[]): ApunteSong[] {
  const seen = new Set<string>();
  const out: ApunteSong[] = [];
  for (const s of songs) {
    if (!s.filename) continue;
    const k = `${s.category}/${s.filename}`;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push({ category: s.category, filename: s.filename });
  }
  return out;
}

export interface PublishPlan {
  upserts: Apunte[];
  deletes: string[];
  /** Lo publicado tras aplicar el plan (id → huella). */
  next: Record<string, string>;
}

/**
 * Qué publicar ahora. `published` es lo que este maestro ya publicó en este
 * directo (vacío al empezar o entrar: se publica todo). `remote` son los que
 * ya hay en el directo con su `updatedAt`: si el de ahí es igual o más
 * reciente (otro maestro, o lo mío de antes de reabrir la app), no se pisa.
 * Solo los compartibles, con id que valga de clave, y como mucho
 * `MAX_APUNTES`.
 *
 * El nodo del coro guarda los apuntes de un directo a otro, así que también
 * se quita de ahí lo que este aparato ya no comparte: lo que borró (`gone`:
 * id → versión borrada; esa versión o una anterior) y lo que ha pasado a
 * «Solo yo» después. Si no, volvería a quien se une.
 *
 * Una baja se lo borra a todos, y también a quien dirige: `current` tiene que
 * traer los de TODAS las canciones que han pasado por este directo, no solo
 * las de la lista de ahora. Los que no caben en el tope siguen publicados.
 */
export function planApuntesPublish(
  published: Record<string, string>,
  current: Apunte[],
  remote: Map<string, number> = new Map(),
  gone: Record<string, number> = {},
): PublishPlan {
  const shareable = current.filter((a) => isShareable(a) && isDbKey(a.id));
  const wanted = shareable.slice(0, MAX_APUNTES);
  const next: Record<string, string> = {};
  for (const a of shareable.slice(MAX_APUNTES)) {
    if (published[a.id] !== undefined) next[a.id] = published[a.id];
  }
  const upserts: Apunte[] = [];
  for (const a of wanted) {
    const sig = apunteSignature(a);
    next[a.id] = sig;
    if (published[a.id] === sig) continue;
    const there = remote.get(a.id);
    if (published[a.id] === undefined && there !== undefined) {
      if (there >= a.updatedAt) continue;
    }
    upserts.push(a);
  }
  const deletes = Object.keys(published).filter((id) => !(id in next));
  const nowPrivate = new Map(
    current.filter((a) => !isShareable(a)).map((a) => [a.id, a.updatedAt]),
  );
  for (const [id, at] of remote) {
    if (id in next || id in published) continue;
    if ((gone[id] ?? -1) >= at || (nowPrivate.get(id) ?? -1) >= at) {
      deletes.push(id);
    }
  }
  return { upserts, deletes, next };
}

/** `updatedAt` de los apuntes vivos que trae el directo (por id). */
export function remoteApuntes(list: ApunteEvento[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const ev of list) {
    if (ev.deleted) continue;
    const a = parseApunte(ev.apunte);
    if (a) out.set(a.id, a.updatedAt);
  }
  return out;
}

/**
 * Los del nodo de la nube con una versión más nueva que la de la vista. La
 * vista se queda con lo último que se mandó (`at`), y quien dirige manda por
 * la wifi lo suyo sin esperar a la nube: su copia vieja tapaba la nueva.
 */
export function newerInCloud(
  view: ApunteEvento[],
  cloud: ApunteEvento[],
): Apunte[] {
  const seen = remoteApuntes(view);
  return cloud
    .map((ev) => (ev.deleted ? null : parseApunte(ev.apunte)))
    .filter(
      (a): a is Apunte =>
        !!a && isShareable(a) && a.updatedAt > (seen.get(a.id) ?? Infinity),
    );
}

/** Lo que quien sigue ha guardado de este directo (id → canción y versión). */
export type ImportedApuntes = Record<string, { song: ApunteSong; at: number }>;

export interface FollowerPlan {
  upserts: Apunte[];
  removals: { song: ApunteSong; id: string }[];
  next: ImportedApuntes;
}

/**
 * Qué guardar y qué borrar en el aparato de quien sigue. Entra lo nuevo o
 * más reciente; se borra lo que llegó por este directo y ya no está (una
 * baja por la wifi, o el nodo borrado en la nube). Con `live = false` (aún
 * no ha llegado el estado, o se está cerrando) no se borra nada: una vista
 * vacía no es una orden de borrar.
 *
 * Con la vista llena hay que mirar más: guarda como mucho `MAX_APUNTES` vivos
 * (`upsertApunteEvento`) y el nodo del coro puede tener más, así que lo que
 * falta puede no haber cabido. Ahí es baja lo que tampoco está en el nodo de
 * la nube (`cloud`, todos sus vivos, cuando llega) o lo que trae su baja; si
 * no, quien dirige borraría sus apuntes más viejos y, al publicar, para
 * todos. Sin nube y con la vista llena, solo las bajas explícitas.
 */
export function planFollowerApuntes(
  view: ApunteEvento[],
  imported: ImportedApuntes,
  live: boolean,
  cloud?: ReadonlySet<string>,
): FollowerPlan {
  const next: ImportedApuntes = { ...imported };
  const upserts: Apunte[] = [];
  const present = new Set<string>();
  const dropped = new Set<string>();
  let alive = 0;
  for (const ev of view) {
    if (ev.deleted) {
      dropped.add(ev.id);
      continue;
    }
    alive++;
    const a = parseApunte(ev.apunte);
    if (!a || !isShareable(a)) continue;
    present.add(a.id);
    const prev = imported[a.id];
    if (prev && prev.at >= ev.at) continue;
    upserts.push(a);
    next[a.id] = { song: a.song, at: ev.at };
  }
  const full = alive >= MAX_APUNTES;
  const gone = (id: string) =>
    dropped.has(id) ||
    (live && (!full || (cloud !== undefined && !cloud.has(id))));
  const removals: FollowerPlan['removals'] = [];
  for (const [id, e] of Object.entries(imported)) {
    if (present.has(id) || !gone(id)) continue;
    removals.push({ song: e.song, id });
    delete next[id];
  }
  return { upserts, removals, next };
}
