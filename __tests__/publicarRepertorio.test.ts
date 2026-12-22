/** Convertir una playlist en repertorio del evento (`12` §8). */
import {
  buildEvents,
  isPublishedUpToDate,
  materialize,
  parsePacks,
  publishedIdOf,
  toEventPack,
  isSong,
  type Repertorio,
} from '@/services/repertorios';

const KEYS: Record<string, string> = { a: 'G', b: 'Am', c: 'DO' };
const keyOf = (it: { filename: string }) => KEYS[it.filename];
const target = {
  eventId: 'villancicos-solidarios',
  eventTitle: 'Villancicos Solidarios',
  year: 2026,
};
const rep: Repertorio = {
  id: 'abc1',
  name: 'Canciones 22 dic',
  updatedAt: 1,
  items: [
    { category: 'navidad', filename: 'a' },
    { category: 'navidad', filename: 'b', transpose: 2, capo: 3 },
    { type: 'break', title: 'Hucha', minutes: 3 },
    { category: 'navidad', filename: 'c', transpose: 2 },
    { category: 'navidad', filename: 'sin-tono', transpose: -1 },
  ],
};
const pack = (r = rep) => toEventPack(r, target, keyOf);
const id = publishedIdOf(rep);

it('se toca igual que la playlist: orden, tono, cejilla y pausas', () => {
  const [out] = parsePacks({ [id]: pack() });
  const ready = materialize(out, keyOf);
  expect(ready.items).toHaveLength(5);
  expect(ready.items[2]).toMatchObject({ type: 'break', minutes: 3 });
  const songs = ready.items.filter(isSong);
  expect(songs.map((s) => s.transpose ?? 0)).toEqual([0, 2, 2, -1]);
  expect(songs[1].capo).toBe(3);
  expect(out).toMatchObject({ readOnly: true, fromApp: true });
});

it('sale en la edición de ahora aunque la config nombre sus packs', () => {
  const packs = parsePacks({
    'manana-1': {
      title: 'Mañana 1',
      eventId: target.eventId,
      eventTitle: target.eventTitle,
      year: 2026,
      order: 1,
      items: [],
    },
    [id]: pack(),
  });
  const { current, groups } = buildEvents(packs, {
    title: 'Villancicos Solidarios 2026',
    eventId: target.eventId,
    year: 2026,
    packs: ['manana-1'],
  });
  expect(current?.repertorios.map((r) => r.name)).toEqual([
    'Canciones 22 dic',
    'Mañana 1',
  ]);
  expect(groups).toHaveLength(1);
});

it('sabe si lo publicado se ha quedado viejo', () => {
  const [out] = parsePacks({ [id]: pack() });
  expect(isPublishedUpToDate(out, pack())).toBe(true);
  const changed = { ...rep, items: rep.items.slice(1) };
  expect(isPublishedUpToDate(out, pack(changed))).toBe(false);
  expect(publishedIdOf({ ...rep, name: 'Otro' })).toBe(id);
});
