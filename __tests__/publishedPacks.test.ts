/**
 * «Guardar para todos» en un repertorio del cantoral
 * (`services/repertorios/eventCopy.ts`): la app no puede escribir en
 * `songs/packs`, así que su versión va encima, y solo mientras el cantoral no
 * publique otra. Es lo que faltaba el 22/12/2026: se quitaban canciones de un
 * repertorio del evento y volvían a salir.
 */
import {
  freshCopy,
  overridePack,
  packRev,
  parsePacks,
  publishedPacks,
  sameAsPublished,
} from '@/services/repertorios';

const raw = {
  title: 'Mañana 1',
  event: 'Villancicos 2026',
  eventId: 'villancicos',
  eventTitle: 'Villancicos',
  year: 2026,
  order: 3,
  start: '11:00',
  items: [
    { category: 'v', filename: 'superestrella.cho' },
    { category: 'v', filename: 'noche.cho', key: 'D' },
  ],
};
const keyOf = () => 'C';
const [pack] = parsePacks({ manana1: raw });
const mine = { ...freshCopy(pack, keyOf) };
mine.items = mine.items.slice(1);

it('lo que se guarda para todos queda en su sitio, sin la canción quitada', () => {
  expect(sameAsPublished(freshCopy(pack, keyOf), pack, keyOf)).toBe(true);
  expect(sameAsPublished(mine, pack, keyOf)).toBe(false);
  const over = overridePack(mine, pack, keyOf);
  expect(over).toMatchObject({
    title: 'Mañana 1',
    eventId: 'villancicos',
    order: 3,
    start: '11:00',
    over: packRev(raw),
  });
  // No es de los puestos desde la app: conserva su orden en el evento.
  expect(over).not.toHaveProperty('fromApp');

  const seen = parsePacks(publishedPacks({ manana1: raw }, { manana1: over }));
  expect(seen).toHaveLength(1);
  expect(seen[0].items).toHaveLength(1);
  // Y quien lo cambió ya no ve «con cambios tuyos».
  expect(sameAsPublished(mine, seen[0], keyOf)).toBe(true);
  // Cambiarlo otra vez sigue yendo encima del mismo.
  expect(overridePack(mine, seen[0], keyOf).over).toBe(packRev(raw));
});

it('si el cantoral lo publica de nuevo, manda el cantoral', () => {
  const over = overridePack(mine, pack, keyOf);
  const newer = { ...raw, items: [...raw.items, { filename: 'otra.cho' }] };
  expect(publishedPacks({ manana1: newer }, { manana1: over }).manana1).toBe(
    newer,
  );
});

it('los puestos desde la app se suman, y sin `over` no tapan a ninguno', () => {
  const app = { ...raw, title: 'De la app' };
  expect(publishedPacks({ manana1: raw }, { 'pl-x': app })).toEqual({
    manana1: raw,
    'pl-x': app,
  });
  expect(publishedPacks({ manana1: raw }, { manana1: app }).manana1).toBe(raw);
  expect(publishedPacks(null, { 'pl-x': app })).toEqual({ 'pl-x': app });
});
