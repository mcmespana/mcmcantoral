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
    fireEvent.press(screen.getByLabelText('3. Feliz Navidad, la siguiente'));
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
