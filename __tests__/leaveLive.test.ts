/**
 * Salir del directo se dice igual en Inicio, en la tarjeta del evento y en la
 * consola (`hooks/useLeaveLive.ts`), y quien dirige siempre confirma.
 */
jest.mock('@/contexts/LiveContext', () => ({ useLive: jest.fn() }));
jest.mock('@/contexts/ChoirSessionContext', () => ({
  useChoirSession: jest.fn(),
}));

import { leaveLiveCopy } from '@/hooks/useLeaveLive';

describe('leaveLiveCopy', () => {
  it('quien lo abrió lo termina para todos, y se le pregunta', () => {
    const c = leaveLiveCopy(true, true);
    expect(c.label).toBe('Terminar el directo');
    expect(c.title).toBeDefined();
  });

  it('quien dirige un directo ajeno (el del evento) deja de dirigir', () => {
    const c = leaveLiveCopy(true, false);
    expect(c.label).toBe('Dejar de dirigir');
    expect(c.message).toMatch(/sigue/);
  });

  it('quien sigue sale sin pregunta', () => {
    const c = leaveLiveCopy(false, false);
    expect(c.label).toBe('Dejar de seguir el directo');
    expect(c.title).toBeUndefined();
  });
});

describe('dónde está «Dejar de dirigir» (usuario, 05/12/2026)', () => {
  const { readFileSync } = jest.requireActual('fs');
  const { join } = jest.requireActual('path');
  const read = (f: string) => readFileSync(join(__dirname, '..', f), 'utf8');
  it('en la tarjeta del evento y en la consola, además de la banda', () => {
    for (const f of [
      'components/home/HomeSections.tsx',
      'components/live/LiveConsolePanel.tsx',
      'components/live/LiveBanner.tsx',
    ]) {
      expect(read(f)).toMatch(/useLeaveLive\(\)/);
    }
  });
});
