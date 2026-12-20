/**
 * `isNetworkError`: lo que es falta de red se apunta como miga y no como
 * aviso en Sentry; lo demás sigue avisando.
 */
import { isNetworkError } from '@/utils/networkError';

describe('isNetworkError', () => {
  it('reconoce la falta de red', () => {
    const timeout = new Error('timeout');
    timeout.name = 'TimeoutError';
    expect(isNetworkError(timeout)).toBe(true);
    expect(isNetworkError({ code: 'auth/network-request-failed' })).toBe(true);
    expect(isNetworkError(new Error('Network request failed'))).toBe(true);
    expect(
      isNetworkError(
        new Error('Failed to check for update: The request timed out.'),
      ),
    ).toBe(true);
  });

  it('lo demás no', () => {
    expect(isNetworkError(new Error('JSON Parse error'))).toBe(false);
    expect(isNetworkError({ code: 'permission-denied' })).toBe(false);
    expect(isNetworkError(null)).toBe(false);
    expect(isNetworkError('timeout')).toBe(false);
  });
});
