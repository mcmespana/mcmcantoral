/**
 * Edición rápida desde la hoja (`11` §1):
 *  - a quien es admin, el toque largo en una línea le ofrece «Corregir los
 *    acordes», que abre el editor en Acordes con esa línea marcada;
 *  - a cualquiera, el apunte nuevo de una línea le deja avisar de un fallo
 *    con esa línea ya puesta.
 */
import React from 'react';
import { act, render } from '@testing-library/react-native';
import { ChordProParser } from 'chordsheetjs';
import { useSongApuntes } from '@/components/apuntes/useSongApuntes';
import { openCantoral } from '@/utils/cantoralNavigation';
import { splitSongHeader } from '@/utils/songEditor';
import { lineFaultDescription } from '@/utils/lineFault';
import { bodyLineOf } from '@/utils/songEditorFocus';

interface MenuAction {
  key: string;
  label: string;
  onPress: () => void;
}
let menu: { visible: boolean; actions: MenuAction[] } | null = null;

jest.mock('@/components/ContextMenuSheet', () => ({
  __esModule: true,
  default: (props: { visible: boolean; actions: MenuAction[] }) => {
    menu = props;
    return null;
  },
}));
let apunteSheet: { onReport?: (line: number) => void } | null = null;
let report: {
  visible: boolean;
  songTitle?: string;
  line?: { index: number; text: string } | null;
} | null = null;
jest.mock('@/components/apuntes/ApunteSheet', () => ({
  __esModule: true,
  linePreview: jest.requireActual('@/components/apuntes/ApunteSheet')
    .linePreview,
  default: (props: { onReport?: (line: number) => void }) => {
    apunteSheet = props;
    return null;
  },
}));
jest.mock('@/components/ReportBugsModal', () => ({
  __esModule: true,
  default: (props: typeof report) => {
    report = props;
    return null;
  },
}));
jest.mock('@/components/apuntes/ApuntesSheet', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('@/hooks/useApuntes', () => ({
  useApuntes: () => ({
    notes: [],
    visible: [],
    hidden: [],
    setHidden: jest.fn(),
    save: jest.fn(),
    remove: jest.fn(),
  }),
}));
jest.mock('@/utils/cantoralNavigation', () => ({ openCantoral: jest.fn() }));

const CONTENT = '{title: Alzad}\n{artist: X}\n\n[C]Alzad las puertas\n[G]oh';

function Harness({
  isAdmin,
  category = 'entrada',
  onReady,
}: {
  isAdmin: boolean;
  category?: string;
  onReady: (onMessage: (d: unknown) => boolean) => void;
}) {
  const a = useSongApuntes({
    song: { category, filename: 'alzad.cho' },
    content: CONTENT,
    isAdmin,
    onArrangement: jest.fn(),
  });
  onReady(a.onMessage);
  return <>{a.sheets}</>;
}

async function longPress(isAdmin: boolean, category?: string) {
  let onMessage: ((d: unknown) => boolean) | null = null;
  await render(
    <Harness
      isAdmin={isAdmin}
      category={category}
      onReady={(fn) => {
        onMessage = fn;
      }}
    />,
  );
  await act(async () => {
    onMessage!({ type: isAdmin ? 'arr-longpress' : 'line-longpress', line: 3 });
  });
}

beforeEach(() => {
  menu = null;
  jest.mocked(openCantoral).mockClear();
});

it('admin: «Corregir los acordes» va primero y abre el editor en esa línea', async () => {
  await longPress(true);
  expect(menu?.visible).toBe(true);
  expect(menu?.actions.map((x) => x.key)).toEqual(['chords', 'apunte', 'arr']);
  await act(async () => menu!.actions[0].onPress());
  expect(openCantoral).toHaveBeenCalledWith('SongEditor', {
    filename: 'alzad.cho',
    firebaseCategory: 'entrada',
    line: '3',
  });
});

it('sin categoría no se ofrece (el editor no sabría qué guardar)', async () => {
  await longPress(true, '');
  expect(menu?.actions.map((x) => x.key)).toEqual(['apunte', 'arr']);
});

it('quien no es admin no tiene el menú', async () => {
  await longPress(false);
  expect(menu).toBeNull();
  expect(openCantoral).not.toHaveBeenCalled();
});

it('la línea de la hoja se traduce a la del cuerpo (sin la cabecera)', () => {
  // Cabecera (2) + blanco (1): la 3 del ChordPro es la 0 del cuerpo.
  expect(bodyLineOf(CONTENT, '3')).toBe(0);
  expect(bodyLineOf(CONTENT, '4')).toBe(1);
  expect(bodyLineOf(CONTENT.replace(/\n/g, '\r\n'), '4')).toBe(1);
  expect(bodyLineOf(CONTENT, '0')).toBeNull();
  expect(bodyLineOf(CONTENT, '9')).toBeNull();
  expect(bodyLineOf(CONTENT, 'x')).toBeNull();
  expect(bodyLineOf(CONTENT, undefined)).toBeNull();
  expect(bodyLineOf('[C]Sin cabecera', '0')).toBe(0);
});

it('la línea que marca la hoja es la que marca el editor', () => {
  // `data-line` sale del `lineNumber` de ChordSheetJS (`songSheet.ts`).
  const song = new ChordProParser().parse(CONTENT);
  const body = splitSongHeader(CONTENT).body.split('\n');
  for (const text of ['Alzad las puertas', 'oh']) {
    const line = song.lines.find((l) =>
      l.items
        .map((it) => ('lyrics' in it ? (it.lyrics ?? '') : ''))
        .join('')
        .includes(text),
    );
    const i = bodyLineOf(CONTENT, String(line?.lineNumber));
    expect(i).not.toBeNull();
    expect(body[i!]).toContain(text);
  }
});

it('desde el apunte de una línea se avisa del fallo con la línea puesta', async () => {
  await longPress(false);
  expect(report?.visible).toBe(false);
  await act(async () => apunteSheet!.onReport!(3));
  expect(report?.visible).toBe(true);
  expect(report?.songTitle).toBe('Alzad');
  expect(report?.line).toEqual({ index: 3, text: 'Alzad las puertas' });
});

it('al Panel le llega qué falla y dónde', () => {
  expect(
    lineFaultDescription('acorde', ' Alzad las puertas ', 'es un Sol'),
  ).toBe('Acorde · en «Alzad las puertas»: es un Sol');
  expect(lineFaultDescription('letra', 'oh', '')).toBe('Letra · en «oh»');
  expect(lineFaultDescription('otro', '', 'se corta')).toBe(
    'Otra cosa: se corta',
  );
});
