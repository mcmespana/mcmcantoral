/**
 * Indicador del modo alpha: solo existe con el canal alpha encendido.
 */
import React from 'react';
import { render, screen } from '@testing-library/react-native';
import AlphaBadge from '@/components/AlphaBadge';

let mockEnabled = false;

jest.mock('@/contexts/PreviewChannelContext', () => ({
  usePreviewChannel: () => ({ enabled: mockEnabled }),
}));

describe('AlphaBadge', () => {
  it('no sale fuera del modo alpha', async () => {
    mockEnabled = false;
    await render(<AlphaBadge />);
    expect(screen.queryByText(/Alpha/)).toBeNull();
  });

  it('con el modo alpha enseña la versión', async () => {
    mockEnabled = true;
    await render(<AlphaBadge />);
    expect(screen.getByText(/Alpha ·/)).toBeTruthy();
  });
});
