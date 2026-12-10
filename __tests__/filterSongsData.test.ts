/**
 * Tests para el filtrado de canciones.
 *
 * ¿Qué testea?
 * - Que las canciones con estado "pendiente" o "borrador" se excluyan
 * - Que las canciones sin estado o con estado válido se mantengan
 * - Que devuelva null si recibe null
 * - Que las categorías se mantengan aunque queden sin canciones
 */
import {
  filterByReviewTag,
  filterSongsData,
  preferMarkup,
  SongsData,
} from '@/utils/filterSongsData';

describe('filterSongsData', () => {
  it('devuelve null si recibe null', () => {
    expect(filterSongsData(null)).toBeNull();
  });

  it('mantiene canciones sin estado (publicadas)', () => {
    const input: SongsData = {
      cat1: {
        categoryTitle: 'Adoración',
        songs: [{ title: 'Canción 1' }],
      },
    };
    const result = filterSongsData(input);
    expect(result?.cat1.songs).toHaveLength(1);
    expect(result?.cat1.songs[0].title).toBe('Canción 1');
  });

  it('filtra canciones con estado "pendiente"', () => {
    const input: SongsData = {
      cat1: {
        categoryTitle: 'Adoración',
        songs: [
          { title: 'Publicada' },
          { title: 'En espera', status: 'pendiente' },
        ],
      },
    };
    const result = filterSongsData(input);
    expect(result?.cat1.songs).toHaveLength(1);
    expect(result?.cat1.songs[0].title).toBe('Publicada');
  });

  it('filtra canciones con estado "borrador"', () => {
    const input: SongsData = {
      cat1: {
        categoryTitle: 'Test',
        songs: [
          { title: 'Visible' },
          { title: 'Borrador', status: 'borrador' },
        ],
      },
    };
    const result = filterSongsData(input);
    expect(result?.cat1.songs).toHaveLength(1);
    expect(result?.cat1.songs[0].title).toBe('Visible');
  });

  it('mantiene canciones con otros estados válidos', () => {
    const input: SongsData = {
      cat1: {
        categoryTitle: 'Test',
        songs: [{ title: 'Activa', status: 'activa' }],
      },
    };
    const result = filterSongsData(input);
    expect(result?.cat1.songs).toHaveLength(1);
  });

  it('mantiene la categoría aunque quede vacía', () => {
    const input: SongsData = {
      cat1: {
        categoryTitle: 'Vacía',
        songs: [{ title: 'Borrador', status: 'borrador' }],
      },
    };
    const result = filterSongsData(input);
    expect(result?.cat1).toBeDefined();
    expect(result?.cat1.songs).toHaveLength(0);
    expect(result?.cat1.categoryTitle).toBe('Vacía');
  });

  it('maneja múltiples categorías a la vez', () => {
    const input: SongsData = {
      cat1: {
        categoryTitle: 'Cat 1',
        songs: [{ title: 'A' }, { title: 'B', status: 'pendiente' }],
      },
      cat2: {
        categoryTitle: 'Cat 2',
        songs: [{ title: 'C' }, { title: 'D' }],
      },
    };
    const result = filterSongsData(input);
    expect(result?.cat1.songs).toHaveLength(1);
    expect(result?.cat2.songs).toHaveLength(2);
  });
});

describe('preferMarkup', () => {
  // El cantoral manda `content` sin marcado (lo lee también MCM App, que aún
  // no lo pinta) y `contentMarkup` con él en las canciones que lo tienen.
  const data: SongsData = {
    navidad: {
      categoryTitle: 'N. Navidad',
      songs: [
        {
          title: '67. Himno',
          content: 'Hoy es Navidad',
          contentMarkup: 'Hoy <i>es</i> Navidad',
        },
        { title: '22. Burrito', content: 'Con mi burrito' },
      ],
    },
    entrada: {
      categoryTitle: 'A. Entrada',
      songs: [{ title: '01. X', content: 'x' }],
    },
  };

  it('usa contentMarkup como content donde viene', () => {
    const out = preferMarkup(data)!;
    expect(out.navidad.songs[0].content).toBe('Hoy <i>es</i> Navidad');
    expect(out.navidad.songs[1].content).toBe('Con mi burrito');
    // lo que no cambia es el mismo objeto
    expect(out.entrada).toBe(data.entrada);
    expect(out.navidad.songs[1]).toBe(data.navidad.songs[1]);
  });

  it('sin ninguna canción con marcado devuelve el mismo objeto', () => {
    const plain: SongsData = { entrada: data.entrada };
    expect(preferMarkup(plain)).toBe(plain);
    expect(preferMarkup(null)).toBeNull();
  });
});

describe('filterByReviewTag (modo revisión)', () => {
  const input: SongsData = {
    a: {
      categoryTitle: 'Entrada',
      songs: [
        { title: 'Nuestra', tags: ['consolacion'] },
        { title: 'Ajena', tags: ['hakuna'] },
        { title: 'Sin etiquetas' },
      ],
    },
    b: { categoryTitle: 'Comunión', songs: [{ title: 'Otra ajena' }] },
  };

  it('sin etiqueta devuelve el mismo objeto', () => {
    expect(filterByReviewTag(input, undefined)).toBe(input);
  });

  it('deja solo las de la etiqueta y quita las categorías vacías', () => {
    const out = filterByReviewTag(input, 'consolacion');
    expect(Object.keys(out ?? {})).toEqual(['a']);
    expect(out?.a.songs.map((s) => s.title)).toEqual(['Nuestra']);
  });

  it('compara en slug (Consolación = consolacion)', () => {
    const data: SongsData = {
      a: { categoryTitle: 'A', songs: [{ title: 'X', tags: ['Consolación'] }] },
    };
    expect(filterByReviewTag(data, 'consolacion')?.a.songs).toHaveLength(1);
  });
});
