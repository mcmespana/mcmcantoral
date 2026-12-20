/**
 * ¿Es un fallo de red (sin conexión, la red tarda demasiado)? Esos son lo
 * esperable en un móvil o con la wifi de un evento: se apuntan como miga
 * (`logger.info`) y no como aviso, para que en Sentry se vea solo lo que
 * importa (Villancicos Solidarios, 19/12/2026: 11 avisos de catálogo sin red
 * en un solo día).
 */
export function isNetworkError(e: unknown): boolean {
  if (!e || typeof e !== 'object') return false;
  const { name, code, message } = e as {
    name?: unknown;
    code?: unknown;
    message?: unknown;
  };
  if (name === 'TimeoutError' || name === 'AbortError') return true;
  if (
    typeof code === 'string' &&
    /network-request-failed|unavailable/.test(code)
  )
    return true;
  return (
    typeof message === 'string' &&
    /network request failed|timed out|timeout|offline|internet connection|network-request-failed/i.test(
      message,
    )
  );
}
