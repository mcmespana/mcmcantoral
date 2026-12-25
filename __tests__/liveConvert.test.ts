/**
 * La lista del directo editada en marcha (`services/live/convert.ts`): quien
 * dirige reordena, quita o añade y la canción que suena no cambia; la
 * playlist del coro (la que lee MCM App) sale con el orden nuevo.
 */
import {
  editedRepertorio,
  liveVoicingFrom,
  replacedRepertorio,
  repertorioPlaylist,
} from '@/services/live/convert';
import { initialState } from '@/services/live/protocol';

const item = (filename: string) => ({ category: 'navidad', filename });

function state(index: number) {
  const s = initialState({
    sessionId: 'coro-1',
    repertorio: {
      id: 'r1',
      name: 'Villancicos',
      items: ['a', 'b', 'c', 'd'].map(item),
    },
    by: { deviceId: 'd1' },
    catalogUpdatedAt: 0,
    transports: ['cloud'],
    now: 0,
  });
  return { ...s, index };
}

describe('editedRepertorio', () => {
  it('reordenar: la que suena sigue sonando', () => {
    const next = editedRepertorio(state(1), { t: 'move', from: 3, to: 0 });
    expect(next?.repertorio.items.map((i) => i.filename)).toEqual([
      'd',
      'a',
      'b',
      'c',
    ]);
    expect(next?.repertorio.items[next.index].filename).toBe('b');
    expect(next?.repertorio.name).toBe('Villancicos');
  });

  it('añadir como siguiente y quitar otra', () => {
    const added = editedRepertorio(state(1), {
      t: 'insert',
      item: item('x'),
      at: 2,
    });
    expect(added?.repertorio.items[2].filename).toBe('x');
    expect(added?.index).toBe(1);
    const removed = editedRepertorio(state(2), { t: 'remove', at: 0 });
    expect(removed?.repertorio.items[removed.index].filename).toBe('c');
  });

  it('sin cambio (o quitar la que suena): null', () => {
    expect(editedRepertorio(state(1), { t: 'remove', at: 1 })).toBeNull();
    expect(
      editedRepertorio(state(1), { t: 'move', from: 0, to: 9 }),
    ).toBeNull();
  });
});

describe('replacedRepertorio', () => {
  // Villancicos Solidarios (19/12/2026): quien dirige pasaba al bloque de la
  // tarde y los iPads seguían viendo la lista de la mañana.
  const playing = (filename: string) => ({
    ...state(-1),
    song: { filename, title: filename, category: 'navidad', contentHash: '' },
  });
  const tarde = {
    id: 'r2',
    name: 'Tarde',
    items: ['x', 'c', 'y'].map(item),
  };

  it('otra lista: pasa a ser la del directo, con la que suena en su sitio', () => {
    const next = replacedRepertorio(playing('c'), tarde);
    expect(next?.repertorio).toEqual(tarde);
    expect(next?.index).toBe(1);
  });

  it('la que suena no está en la lista nueva: suelta (−1)', () => {
    expect(replacedRepertorio(playing('a'), tarde)?.index).toBe(-1);
    expect(replacedRepertorio(state(-1), tarde)?.index).toBe(-1);
  });

  it('la misma lista con una canción añadida también vale', () => {
    const mas = {
      id: 'r1',
      name: 'Villancicos',
      items: ['a', 'b', 'z', 'c', 'd'].map(item),
    };
    const next = replacedRepertorio(playing('c'), mas);
    expect(next?.index).toBe(3);
  });

  it('la misma lista (id, nombre y orden): null', () => {
    const s = state(1);
    expect(replacedRepertorio(s, { ...s.repertorio })).toBeNull();
  });
});

describe('repertorioPlaylist', () => {
  it('el orden nuevo, con tono y cejilla', () => {
    const pl = repertorioPlaylist(
      [{ ...item('b'), transpose: 2, capo: 3 }, item('a')],
      1000,
    );
    expect(pl).toEqual([
      {
        filename: 'b',
        transpose: 2,
        capoOverride: 3,
        order: 0,
        categoryHint: 'navidad',
        addedAt: 1000,
      },
      {
        filename: 'a',
        transpose: 0,
        capoOverride: null,
        order: 1,
        categoryHint: 'navidad',
        addedAt: 1001,
      },
    ]);
  });
});

describe('la que abre y cierra (dos veces en la lista)', () => {
  const twice = (): ReturnType<typeof state> => {
    const s = state(2);
    return {
      ...s,
      song: { filename: 'a', title: 'a', category: 'navidad', contentHash: '' },
      repertorio: {
        ...s.repertorio,
        items: [
          { ...item('a'), transpose: 2 },
          item('b'),
          { ...item('a'), transpose: 5 },
        ],
      },
    };
  };

  it('sonando la que cierra, cambiar la lista no vuelve a la que abre', () => {
    const s = twice();
    const next = replacedRepertorio(s, {
      ...s.repertorio,
      items: [item('a'), item('b'), item('x'), item('a')],
    });
    expect(next?.index).toBe(3);
  });

  it('cada una lleva al directo su tono', () => {
    const { repertorio } = twice();
    const rep = {
      id: 'r1',
      name: 'Villancicos',
      updatedAt: 1,
      items: repertorio.items.map((it) => ({ ...it })),
    };
    expect(liveVoicingFrom(repertorio, rep)).toBeNull();
    rep.items[2].transpose = 7;
    const next = liveVoicingFrom(repertorio, rep);
    expect(next?.items.map((i) => i.transpose ?? 0)).toEqual([2, 0, 7]);
  });
});
