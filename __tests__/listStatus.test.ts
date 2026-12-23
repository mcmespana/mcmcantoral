/**
 * La línea de estado de una playlist (`utils/listStatus.ts`). No hay botón de
 * guardar: si esto miente o calla, se vuelve a la sensación de «hago cosas y
 * se me pierden» (concierto del 22/12/2026).
 */
import { shareRev, type Repertorio } from '@/services/repertorios';
import { cloudStatus, eventStatus } from '@/utils/listStatus';

const base: Repertorio = {
  id: 'r1',
  name: 'Misa',
  updatedAt: 1,
  items: [{ category: 'entrada', filename: 'a.cho', title: 'A' }],
};
const shared = (over: Partial<NonNullable<Repertorio['link']>> = {}) => ({
  ...base,
  link: {
    code: '1234',
    choirId: 'c',
    choirName: 'Coro Castellón',
    signature: '',
    syncedAt: 1,
    owned: true,
    rev: shareRev(base),
    ...over,
  },
});

it('solo aquí: dice que se guarda sola', () => {
  expect(cloudStatus(base).text).toBe('Se guarda sola en este dispositivo');
});

it('en el coro: al día, subiendo, sin conexión y cambiada por otra persona', () => {
  const rep = shared();
  expect(cloudStatus(rep).text).toBe('En Coro Castellón · al día');
  const touched = { ...rep, name: 'Misa de Navidad' };
  expect(cloudStatus(touched).text).toBe('Subiendo…');
  expect(cloudStatus(touched, 'offline').text).toBe(
    'Sin conexión: subirá sola',
  );
  expect(cloudStatus(touched, 'conflict')).toMatchObject({
    text: 'La han cambiado en Coro Castellón',
    warn: true,
  });
});

it('la que se ha traído no promete subir lo que cambies', () => {
  const rep = shared({ owned: false });
  expect(cloudStatus(rep).text).toBe('Traída de Coro Castellón');
  expect(cloudStatus({ ...rep, name: 'Otra' }).text).toBe(
    'Traída de Coro Castellón, con cambios tuyos',
  );
});

it('en el evento: si el permiso ha caducado, lo dice', () => {
  const rep: Repertorio = {
    ...base,
    published: {
      eventId: 'villancicos',
      eventTitle: 'Villancicos',
      year: 2026,
      choirId: 'c',
      rev: 'x',
      keys: [],
    },
  };
  const line = (pending: boolean, isAdmin: boolean) =>
    eventStatus(rep, undefined, { pending, isAdmin })?.text;
  expect(line(false, false)).toBe('En Villancicos 2026 · al día');
  expect(line(true, true)).toBe('Publicando…');
  expect(line(true, false)).toContain('código de administrador');
  expect(
    eventStatus(base, undefined, { pending: true, isAdmin: true }),
  ).toBeNull();
});
