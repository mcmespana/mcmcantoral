/** Convertir una playlist en repertorio del evento (`12` §8). */
import { EVENTOS_ANOTADOS } from '@/constants/eventosAnotados';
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

it('un evento anotado sale vacío y recibe repertorios sin tocar el de ahora', () => {
  const noted = [
    { id: 'concierto-x', title: 'Conciertito', date: '2026-12-22' },
  ];
  const event = { title: 'Villancicos Solidarios 2026', year: 2026, packs: [] };
  const empty = buildEvents([], event, new Date(2026, 11, 22), noted);
  expect(
    empty.groups.find((g) => g.id === 'concierto-x')?.editions,
  ).toMatchObject([{ year: 2026, date: '2026-12-22', repertorios: [] }]);

  const packs = parsePacks({
    [id]: toEventPack(
      rep,
      { eventId: 'concierto-x', eventTitle: 'Conciertito', year: 2026 },
      keyOf,
    ),
  });
  const { groups, current } = buildEvents(
    packs,
    event,
    new Date(2026, 11, 22),
    noted,
  );
  const mine = groups.filter((g) => g.id === 'concierto-x');
  expect(mine).toHaveLength(1);
  expect(mine[0].editions).toHaveLength(1);
  expect(mine[0].editions[0].repertorios).toHaveLength(1);
  expect(current?.repertorios).toEqual([]);
});

it('los eventos anotados tienen id único y fecha válida', () => {
  const ids = EVENTOS_ANOTADOS.map((n) => n.id);
  expect(new Set(ids).size).toBe(ids.length);
  for (const n of EVENTOS_ANOTADOS) {
    expect(n.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  }
});

it('si la configuración pasa a un evento anotado, es uno solo y es el de ahora', () => {
  const noted = [
    { id: 'concierto-x', title: 'Conciertito', date: '2026-12-22' },
  ];
  const packs = parsePacks({
    'manana-1': {
      title: 'Mañana 1',
      eventId: target.eventId,
      eventTitle: target.eventTitle,
      year: 2026,
      items: [],
    },
    [id]: toEventPack(
      rep,
      { eventId: 'concierto-x', eventTitle: 'Conciertito', year: 2026 },
      keyOf,
    ),
  });
  const { groups, current } = buildEvents(
    packs,
    { title: 'Conciertito', eventId: 'concierto-x', year: 2026, packs: [] },
    new Date(2026, 11, 22),
    noted,
  );
  expect(groups.filter((g) => g.id === 'concierto-x')).toHaveLength(1);
  expect(current?.repertorios.map((x) => x.name)).toEqual(['Canciones 22 dic']);
});
