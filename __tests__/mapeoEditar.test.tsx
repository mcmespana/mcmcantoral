/**
 * Cambiar un mapeo a mano (`components/mapeo/`): «Guardar» un canal escribe lo
 * que la persona ha tocado y nada más, y cerrar el lápiz no pierde lo que se
 * estaba escribiendo.
 */
import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
import CanalDetalle, {
  type CanalActions,
} from '@/components/mapeo/CanalDetalle';
import TablaView from '@/components/mapeo/TablaView';
import type { Canal, Mapeo } from '@/services/mapeo';

const canal = (over: Partial<Canal> = {}): Canal => ({
  id: 'c1',
  s: 's1',
  o: 1,
  b: 0,
  origen: 'Voz 1',
  manguera: 'D1',
  medio: 'Beta 58',
  dca: '5',
  extra: { Obs: 'pie bajo' },
  ...over,
});
const mapeo = (c: Canal): Mapeo =>
  ({
    id: 'm',
    secciones: [{ id: 's1', t: 'Entradas', k: 'entradas', o: 0 }],
    canales: [c],
    estado: {},
    notas: [],
    hallazgos: {},
  }) as unknown as Mapeo;

function detalle(c: Canal, editarCanal: jest.Mock) {
  const actions = { editarCanal } as unknown as CanalActions;
  return (
    <CanalDetalle
      mapeo={mapeo(c)}
      cid="c1"
      editar
      hallazgos={[]}
      actions={actions}
    />
  );
}

it('guardar un dato no deshace los que cambiaron con la ficha abierta', async () => {
  const guardado = jest.fn();
  const ui = await render(detalle(canal(), guardado));
  // Un arreglo de un toque (u otra persona) cambia el micro y la nota.
  const ahora = canal({ medio: 'SM58', extra: { Obs: 'pie alto' } });
  await ui.rerender(detalle(ahora, guardado));
  await act(async () => {
    fireEvent.changeText(ui.getByLabelText('DCA'), '6');
  });
  await act(async () => {
    fireEvent.press(ui.getByText('Guardar'));
  });
  expect(guardado).toHaveBeenCalledWith({ ...ahora, dca: '6' });
});

it('dejar un dato vacío lo borra', async () => {
  const guardado = jest.fn();
  const ui = await render(detalle(canal(), guardado));
  await act(async () => {
    fireEvent.changeText(ui.getByLabelText('DCA'), '');
    fireEvent.changeText(ui.getByLabelText('Obs'), ' ');
  });
  await act(async () => {
    fireEvent.press(ui.getByText('Guardar'));
  });
  const next = guardado.mock.calls[0][0] as Canal;
  expect(next.dca).toBeUndefined();
  expect(next.extra).toBeUndefined();
  expect(next.medio).toBe('Beta 58');
});

it('cerrar el lápiz con el nombre de la tabla a medias lo guarda', async () => {
  const renombrar = jest.fn();
  const tabla = (editando: boolean) => (
    <TablaView
      mapeo={mapeo(canal())}
      filtro="todo"
      editando={editando}
      sel={null}
      selec={null}
      onCanal={() => {}}
      onCambiar={() => {}}
      onAnadir={() => {}}
      onQuitar={() => {}}
      onRenombrar={renombrar}
    />
  );
  const ui = await render(tabla(true));
  await act(async () => {
    fireEvent.changeText(ui.getByLabelText('Nombre de la tabla'), 'Escenario');
  });
  await ui.rerender(tabla(false));
  expect(renombrar).toHaveBeenCalledWith('s1', 'Escenario');
});
