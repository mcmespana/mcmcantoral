/**
 * Los paneles del Atril (`utils/songWorkspace.ts`): la lista marca la de
 * ahora y la siguiente, tocar una va a ella (solo si se puede llevar), y la
 * consola de quien dirige mantiene a 56 pt lo que se toca con prisa.
 */
import fs from 'fs';
import path from 'path';
import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { HeroUINativeProvider } from 'heroui-native';
import SetlistPanel from '@/components/song-detail/SetlistPanel';

const rows = [
  { key: 'a', title: 'Ande la Marimorena', sub: 'Sol' },
  { key: 'b', title: 'Noche de paz', sub: 'Re · cejilla 3' },
  { key: 'c', title: 'Feliz Navidad' },
];

describe('SetlistPanel', () => {
  it('marca la de ahora y la siguiente, y tocar otra va a ella', async () => {
    const onSelect = jest.fn();
    await render(
      <HeroUINativeProvider>
        <SetlistPanel
          title="Mañana 1"
          rows={rows}
          currentIndex={1}
          onSelect={onSelect}
          onClose={() => {}}
          width={280}
        />
      </HeroUINativeProvider>,
    );
    expect(screen.getByText('2 de 3')).toBeTruthy();
    expect(screen.getByLabelText('2. Noche de paz, ahora')).toBeTruthy();
    expect(screen.getByText('siguiente')).toBeTruthy();
    await fireEvent.press(
      screen.getByLabelText('3. Feliz Navidad, la siguiente'),
    );
    expect(onSelect).toHaveBeenCalledWith(2);
  });

  it('sin onSelect (sigues un directo) es solo para mirar', async () => {
    await render(
      <HeroUINativeProvider>
        <SetlistPanel
          title="Lista"
          caption="La lleva quien dirige"
          rows={rows}
          currentIndex={0}
          onClose={() => {}}
          width={280}
        />
      </HeroUINativeProvider>,
    );
    expect(screen.getByText('La lleva quien dirige')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Feliz Navidad/ })).toBeNull();
  });
});

describe('SetlistPanel en marcha', () => {
  const wrap = (ui: React.ReactElement) =>
    render(<HeroUINativeProvider>{ui}</HeroUINativeProvider>);

  it('ordenar: ↑ ↓ ✕, y la que suena no se quita', async () => {
    const onMove = jest.fn();
    const onRemove = jest.fn();
    await wrap(
      <SetlistPanel
        title="Lista"
        rows={rows}
        currentIndex={1}
        onSelect={() => {}}
        onMove={onMove}
        onRemove={onRemove}
        onClose={() => {}}
        width={280}
      />,
    );
    await fireEvent.press(screen.getByLabelText('Ordenar la lista'));
    await fireEvent.press(screen.getByLabelText('Bajar Ande la Marimorena'));
    expect(onMove).toHaveBeenCalledWith(0, 1);
    await fireEvent.press(screen.getByLabelText('Subir Feliz Navidad'));
    expect(onMove).toHaveBeenCalledWith(2, 1);
    await fireEvent.press(
      screen.getByLabelText('Quitar Noche de paz de la lista'),
    );
    expect(onRemove).not.toHaveBeenCalled();
    await fireEvent.press(
      screen.getByLabelText('Quitar Feliz Navidad de la lista'),
    );
    expect(onRemove).toHaveBeenCalledWith(2);
  });

  it('ordenando: tocar el título marca empieza / solo; y guardar una copia', async () => {
    const onLeads = jest.fn();
    const onSaveCopy = jest.fn();
    await wrap(
      <SetlistPanel
        title="Lista"
        rows={[
          { ...rows[0], leads: 'empieza 🎺', leadsLabel: 'empieza viento' },
          rows[1],
        ]}
        currentIndex={0}
        onSelect={() => {}}
        onMove={() => {}}
        onLeads={onLeads}
        onSaveCopy={onSaveCopy}
        onClose={() => {}}
        width={280}
      />,
    );
    // Sin ordenar, la marca se lee en la fila y no hay «guardar».
    expect(screen.getByText('empieza 🎺 · Sol · ahora')).toBeTruthy();
    expect(screen.queryByText('Guardar como repertorio nuevo')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Ordenar la lista'));
    await fireEvent.press(
      screen.getByLabelText('Empieza y solos de Noche de paz'),
    );
    expect(onLeads).toHaveBeenCalledWith(1);
    expect(
      screen.getByLabelText(
        'Empieza y solos de Ande la Marimorena: empieza viento',
      ),
    ).toBeTruthy();
    await fireEvent.press(screen.getByText('Guardar como repertorio nuevo'));
    expect(onSaveCopy).toHaveBeenCalled();
  });

  it('una suelta sale arriba y la siguiente de la lista sigue marcada', async () => {
    await wrap(
      <SetlistPanel
        title="Lista"
        rows={rows}
        currentIndex={-1}
        anchorIndex={0}
        looseTitle="Adeste fideles"
        onSelect={() => {}}
        onAdd={() => {}}
        onClose={() => {}}
        width={280}
      />,
    );
    expect(screen.getByText('Fuera de la lista')).toBeTruthy();
    expect(
      screen.getByLabelText('Ahora, fuera de la lista: Adeste fideles'),
    ).toBeTruthy();
    expect(screen.getByLabelText('2. Noche de paz, la siguiente')).toBeTruthy();
    expect(
      screen.getByLabelText('Otra canción: tocarla ya o añadirla'),
    ).toBeTruthy();
  });
});

describe('consola del directo ≥ 56 pt en lo de prisa', () => {
  const src = fs.readFileSync(
    path.join(__dirname, '..', 'components/live/LiveConsolePanel.tsx'),
    'utf8',
  );
  const block = (name: string) =>
    src.match(new RegExp(`\\n    ${name}: \\{([\\s\\S]*?)\\n    \\}`))?.[1] ??
    '';

  it.each(['tile', 'more'])('%s es TouchTarget.live', (name) => {
    expect(block(name)).toMatch(/minHeight: TouchTarget\.live/);
  });

  it('las filas de la lista miden lo de directo', () => {
    const list = fs.readFileSync(
      path.join(__dirname, '..', 'components/song-detail/SetlistPanel.tsx'),
      'utf8',
    );
    expect(list).toMatch(/const ROW_H = TouchTarget\.live;/);
  });
});
