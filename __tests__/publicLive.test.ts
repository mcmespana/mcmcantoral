import {
  EMPTY_FEED,
  christmasFxDefault,
  cleanTitle,
  isPublicPath,
  publicLyricsUrl,
  publicView,
  resolvePublicKey,
  type PublicFeed,
} from '@/services/live/publicView';
import type { LiveState } from '@/services/live/protocol';
import type { SongsData } from '@/utils/filterSongsData';
import {
  DEFAULT_CANTORAL_CONFIG,
  parseCantoralConfig,
} from '@/utils/cantoralConfig';

const SONGS: SongsData = {
  navidad: {
    categoryTitle: 'Navidad',
    songs: [
      {
        title: '00. Feliz Navidad',
        filename: 'a.cho',
        content: 'Feliz navidad',
      },
      {
        title: '23. Tarantán',
        filename: 'b.cho',
        author: 'Popular',
        content: 'Tarantán',
      },
      { title: '26. Veré la Estrella', filename: 'c.cho', content: 'Estrella' },
    ],
  },
};

function state(over: Partial<LiveState> = {}): LiveState {
  return {
    sessionId: 's',
    seq: 1,
    repertorio: {
      id: 'r',
      name: 'Villancicos Solidarios',
      items: [
        { category: 'navidad', filename: 'a.cho' },
        { category: 'navidad', filename: 'b.cho' },
        { category: 'navidad', filename: 'c.cho' },
      ],
    },
    index: 1,
    song: { category: 'navidad', filename: 'b.cho', contentHash: 'x' },
    by: { deviceId: 'd' },
    catalogUpdatedAt: 0,
    transports: ['cloud'],
    at: 0,
    ...over,
  };
}

const feed = (over: Partial<PublicFeed> = {}): PublicFeed => ({
  ...EMPTY_FEED,
  loaded: true,
  expiresAt: 10_000,
  ...over,
});

const view = (f: PublicFeed, extra: { hadSession?: boolean } = {}) =>
  publicView({ key: '1234', feed: f, songs: SONGS, now: 1000, ...extra });

describe('publicView: qué ve el público', () => {
  it('lo que suena, una antes y una después, con la letra del cantoral', () => {
    const v = view(feed({ state: state() }));
    expect(v.status).toBe('live');
    expect(v.now).toMatchObject({
      title: 'Tarantán',
      author: 'Popular',
      content: 'Tarantán',
    });
    expect(v.prev?.title).toBe('Feliz Navidad');
    expect(v.next?.title).toBe('Veré la Estrella');
    expect(v.setName).toBe('Villancicos Solidarios');
    expect(v.position).toEqual({ index: 1, total: 3 });
  });

  it('la letra del maestro manda sobre la del cantoral (puede no estar en él)', () => {
    const v = view(
      feed({
        state: state({
          song: {
            category: 'x',
            filename: 'nueva.cho',
            contentHash: 'h',
            title: 'Nueva',
            content: 'Letra nueva',
          },
          index: -1,
        }),
      }),
    );
    expect(v.now).toMatchObject({ title: 'Nueva', content: 'Letra nueva' });
    // Canción suelta: ni «antes» ni «después».
    expect(v.prev).toBeNull();
    expect(v.next).toBeNull();
    expect(v.position).toBeNull();
  });

  it('en los bordes del repertorio no hay más allá', () => {
    expect(
      view(
        feed({
          state: state({
            index: 0,
            song: { category: 'navidad', filename: 'a.cho', contentHash: '' },
          }),
        }),
      ).prev,
    ).toBeNull();
    expect(
      view(
        feed({
          state: state({
            index: 2,
            song: { category: 'navidad', filename: 'c.cho', contentHash: '' },
          }),
        }),
      ).next,
    ).toBeNull();
  });

  it('con repertorio y sin canción aún: espera y dice con cuál se empieza', () => {
    const v = view(feed({ state: state({ song: null, index: -1 }) }));
    expect(v.status).toBe('waiting');
    expect(v.next?.title).toBe('Feliz Navidad');
  });

  it('un maestro de MCM App (solo `current`) también vale', () => {
    const v = view(
      feed({
        current: {
          filename: 'c.cho',
          transpose: 0,
          updatedAt: 1,
          firebaseCategory: 'navidad',
        },
      }),
    );
    expect(v.status).toBe('live');
    expect(v.now?.title).toBe('Veré la Estrella');
  });

  it('pasa la sección marcada solo si hay canción', () => {
    expect(view(feed({ state: state({ section: 2 }) })).section).toBe(2);
    expect(view(feed({ state: state({ section: null }) })).section).toBeNull();
  });

  it('estados: sin clave, conectando, caducado y cerrado', () => {
    expect(
      publicView({ key: null, feed: feed(), songs: SONGS, now: 0 }).status,
    ).toBe('nokey');
    expect(view(EMPTY_FEED).status).toBe('connecting');
    expect(view(feed({ state: state(), expiresAt: 500 })).status).toBe('ended');
    const gone = feed({ expiresAt: null });
    expect(view(gone).status).toBe('waiting');
    expect(view(gone, { hadSession: true }).status).toBe('ended');
  });
});

describe('enlace y clave', () => {
  it('el QR: con clave suelta, de coro o la del evento (a secas)', () => {
    expect(publicLyricsUrl('1234')).toMatch(/\/letra\?c=1234$/);
    expect(publicLyricsUrl('ensayos-2026', 'ensayos-2026')).toMatch(/\/letra$/);
    expect(publicLyricsUrl(null)).toMatch(/\/letra$/);
  });

  it('la clave sale de la URL o, sin ella, del evento', () => {
    expect(resolvePublicKey({ c: '1234' }, 'ensayos-2026')).toBe('1234');
    expect(resolvePublicKey({}, 'ensayos-2026')).toBe('ensayos-2026');
    expect(resolvePublicKey({ c: 'no vale' }, undefined)).toBeNull();
  });

  it('reconoce la ruta pública (sin nada de la app encima)', () => {
    expect(isPublicPath('/letra')).toBe(true);
    expect(isPublicPath('/letra/')).toBe(true);
    expect(isPublicPath('/cancionero')).toBe(false);
  });

  it('quita el número del cantoral del título', () => {
    expect(cleanTitle('12. Feliz Navidad')).toBe('Feliz Navidad');
    expect(cleanTitle('Noche de paz')).toBe('Noche de paz');
  });
});

describe('nieve y luces', () => {
  const navidad = parseCantoralConfig({
    mode: 'navidad',
    from: '2026-12-01',
    to: '2026-12-26',
  });

  it('auto: en modo Navidad, o del 1/12 al 6/1', () => {
    expect(christmasFxDefault(navidad, 'auto', '2026-12-19')).toBe(true);
    expect(
      christmasFxDefault(DEFAULT_CANTORAL_CONFIG, 'auto', '2027-01-05'),
    ).toBe(true);
    expect(
      christmasFxDefault(DEFAULT_CANTORAL_CONFIG, 'auto', '2027-03-10'),
    ).toBe(false);
  });

  it('el flag remoto lo fuerza en un sentido u otro', () => {
    expect(christmasFxDefault(navidad, 'off', '2026-12-19')).toBe(false);
    expect(
      christmasFxDefault(DEFAULT_CANTORAL_CONFIG, 'on', '2027-03-10'),
    ).toBe(true);
    expect(parseCantoralConfig({ publicFx: 'off' }).publicFx).toBe('off');
    expect(parseCantoralConfig({ publicFx: 'raro' }).publicFx).toBe('auto');
  });
});
