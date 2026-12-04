/**
 * La lista del directo editada en marcha (`services/live/convert.ts`): quien
 * dirige reordena, quita o añade y la canción que suena no cambia; la
 * playlist del coro (la que lee MCM App) sale con el orden nuevo.
 */
import { editedRepertorio, repertorioPlaylist } from '@/services/live/convert';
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
