/**
 * Los paneles del Atril (`utils/songWorkspace.ts`): la lista marca la de
 * ahora y la siguiente, tocar una va a ella (solo si se puede llevar), y la
 * consola de quien dirige mantiene a 56 pt lo que se toca con prisa.
 */
import fs from 'fs';
import path from 'path';
import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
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

  it('la cabecera de un bloque lleva su hora y cuánto suma', async () => {
    await render(
      <HeroUINativeProvider>
        <SetlistPanel
          title="Mañana 1"
          kickerExtra="10:00–11:00"
          caption="59 de 60 min · Tocar una la manda a todos"
          rows={rows}
          currentIndex={0}
          onClose={() => {}}
          width={280}
        />
      </HeroUINativeProvider>,
    );
    expect(screen.getByText('1 de 3 · 10:00–11:00')).toBeTruthy();
    expect(
      screen.getByText('59 de 60 min · Tocar una la manda a todos'),
    ).toBeTruthy();
  });

  it('la cuenta atrás del directo va delante y late sola', async () => {
    jest.useFakeTimers({ now: 1_000_000 });
    try {
      await render(
        <HeroUINativeProvider>
          <SetlistPanel
            title="Mañana 1"
            caption="59 de 60 min"
            countdown={{
              label: 'Cambio de bloque',
              endsAt: 1_000_000 + 12 * 60_000 + 40_000,
            }}
            rows={rows}
            currentIndex={0}
            onClose={() => {}}
            width={280}
          />
        </HeroUINativeProvider>,
      );
      expect(
        screen.getByText('Cambio de bloque en 12:40 · 59 de 60 min'),
      ).toBeTruthy();
      await act(async () => {
        jest.advanceTimersByTime(2_000);
      });
      expect(
        screen.getByText('Cambio de bloque en 12:38 · 59 de 60 min'),
      ).toBeTruthy();
      // Llegada a cero, se va y queda lo demás.
      await act(async () => {
        jest.advanceTimersByTime(13 * 60_000);
      });
      expect(screen.getByText('59 de 60 min')).toBeTruthy();
    } finally {
      jest.useRealTimers();
    }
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

  it('las marcas y el tono van en la segunda línea y, ordenando, se puede guardar una copia', async () => {
    const onSaveCopy = jest.fn();
    await wrap(
      <SetlistPanel
        title="Lista"
        rows={[
          {
            ...rows[0],
            intro: '🎺',
            solo: '🎸',
            leadsLabel: 'empieza viento; solo de guitarras',
            tokens: [
              { text: 'LA', tone: 'changed' },
              { text: 'C/2', tone: 'changed' },
              { text: '+2', tone: 'semis' },
            ],
            tokensLabel: 'LA, cejilla 2, +2',
          },
          rows[1],
        ]}
        currentIndex={1}
        onSelect={() => {}}
        onMove={() => {}}
        onSaveCopy={onSaveCopy}
        saveCopyText="Guardar como nueva playlist"
        onClose={() => {}}
        width={280}
      />,
    );
    // Sin palabras: al principio quien empieza, al final los solos; en medio
    // el tono como lo ve este aparato.
    expect(screen.getByText('🎺')).toBeTruthy();
    expect(screen.getByText('🎸')).toBeTruthy();
    expect(screen.getByText('C/2')).toBeTruthy();
    expect(screen.getByText('+2')).toBeTruthy();
    expect(
      screen.getByLabelText(
        '1. Ande la Marimorena, LA, cejilla 2, +2, empieza viento; solo de guitarras',
      ),
    ).toBeTruthy();
    // Guardar solo sale ordenando (no ocupa sitio en directo).
    expect(screen.queryByText('Guardar como nueva playlist')).toBeNull();
    await fireEvent.press(screen.getByLabelText('Ordenar la lista'));
    await fireEvent.press(screen.getByText('Guardar como nueva playlist'));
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

  it.each(['tile', 'more', 'statButton'])('%s es TouchTarget.live', (name) => {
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
