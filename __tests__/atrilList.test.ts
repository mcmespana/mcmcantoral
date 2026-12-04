/**
 * La lista editada en marcha (`utils/atrilList.ts`): la canción que suena
 * sigue siendo la misma pase lo que pase con el orden, y una suelta no hace
 * perder el sitio.
 */
import { editList, listNeighbors, nextSlot } from '@/utils/atrilList';

const L = ['a', 'b', 'c', 'd', 'e'];
const at = (current: number, anchor = -1) => ({ current, anchor });

describe('editList', () => {
  it('mover otra: la de ahora sigue siendo la misma', () => {
    // Suena «c» (2). «e» pasa a ser la siguiente.
    const r = editList(L, at(2), { t: 'move', from: 4, to: 3 });
    expect(r.list).toEqual(['a', 'b', 'c', 'e', 'd']);
    expect(r.list[r.pos.current]).toBe('c');
    // Una de antes, detrás de la de ahora.
    const r2 = editList(L, at(2), { t: 'move', from: 0, to: 4 });
    expect(r2.list[r2.pos.current]).toBe('c');
  });

  it('mover la de ahora: se la sigue', () => {
    const r = editList(L, at(1), { t: 'move', from: 1, to: 3 });
    expect(r.list).toEqual(['a', 'c', 'd', 'b', 'e']);
    expect(r.pos.current).toBe(3);
  });

  it('quitar: nunca la que suena; las demás, sin mover la de ahora', () => {
    expect(editList(L, at(2), { t: 'remove', at: 2 }).list).toBe(L);
    const r = editList(L, at(2), { t: 'remove', at: 0 });
    expect(r.list).toEqual(['b', 'c', 'd', 'e']);
    expect(r.list[r.pos.current]).toBe('c');
  });

  it('añadir como siguiente: detrás de la de ahora', () => {
    const pos = at(1);
    const r = editList(L, pos, {
      t: 'insert',
      item: 'X',
      at: nextSlot(pos, L.length),
    });
    expect(r.list).toEqual(['a', 'b', 'X', 'c', 'd', 'e']);
    expect(r.list[r.pos.current]).toBe('b');
  });

  it('con una suelta, el ancla se mueve con su canción', () => {
    // Se dejó la lista en «b» (1) para tocar una suelta.
    const r = editList(L, at(-1, 1), { t: 'move', from: 1, to: 3 });
    expect(r.pos).toEqual({ current: -1, anchor: 3 });
    const r2 = editList(L, at(-1, 1), { t: 'insert', item: 'X', at: 0 });
    expect(r2.list[r2.pos.anchor]).toBe('b');
    // Si se quita la del ancla, se queda la de antes.
    expect(editList(L, at(-1, 1), { t: 'remove', at: 1 }).pos.anchor).toBe(0);
  });

  it('cambiar una (sus marcas): sin moverse nada', () => {
    const r = editList(L, at(-1, 2), { t: 'set', item: 'C', at: 2 });
    expect(r.list).toEqual(['a', 'b', 'C', 'd', 'e']);
    expect(r.pos).toEqual({ current: -1, anchor: 2 });
    expect(editList(L, at(0), { t: 'set', item: 'X', at: 5 }).list).toBe(L);
  });

  it('fuera de rango: no hace nada', () => {
    expect(editList(L, at(0), { t: 'move', from: 0, to: 9 }).list).toBe(L);
    expect(editList(L, at(0), { t: 'remove', at: 7 }).list).toBe(L);
  });
});

describe('listNeighbors', () => {
  it('en la lista: la de antes y la de después', () => {
    expect(listNeighbors(5, at(0))).toEqual({ prev: null, next: 1 });
    expect(listNeighbors(5, at(4))).toEqual({ prev: 3, next: null });
  });

  it('con una suelta: anterior vuelve a la que se dejó, siguiente sigue', () => {
    expect(listNeighbors(5, at(-1, 2))).toEqual({ prev: 2, next: 3 });
    expect(listNeighbors(5, at(-1, 4))).toEqual({ prev: 4, next: null });
  });

  it('sin posición: nada', () => {
    expect(listNeighbors(5, at(-1))).toEqual({ prev: null, next: null });
  });
});
