/**
 * Cómo se convierte un aviso del logger en un issue de Sentry (lo usa
 * `utils/sentry.ts`). Aparte para que `utils/sentry.web.ts` siga exportando
 * lo mismo que la nativa sin arrastrar nada.
 */

/**
 * El issue de un aviso del logger. Título: su primer texto («[catálogo] sin
 * conexión con la nube»), con números y lo que va entre «» cambiados por
 * comodines, para que el mismo aviso caiga siempre en el mismo issue y dos
 * avisos distintos, en dos. Detalle: lo demás (el error, los datos).
 */
export function loggerIssue(
  level: 'warning' | 'error',
  args: unknown[],
): { title: string; fingerprint: string[]; detail: string } {
  const at = args.findIndex((a) => typeof a === 'string');
  const first = at >= 0 ? (args[at] as string) : '';
  const title =
    first
      .replace(/«[^»]*»/g, '«…»')
      .replace(/\d+/g, '#')
      .trim()
      .slice(0, 120) || 'sin mensaje';
  // Si el título ha perdido algo (números, «…»), el detalle lo lleva entero.
  const rest = args.filter((_, i) => i !== at);
  const detail =
    first.trim() !== title
      ? formatArgs(args)
      : rest.length
        ? formatArgs(rest)
        : first;
  return { title, fingerprint: ['logger', level, title], detail };
}

/** Aplana los argumentos de un `logger.warn/error` en un mensaje legible. */
export function formatArgs(args: unknown[]): string {
  return args
    .map((arg) => {
      if (typeof arg === 'string') return arg;
      if (arg instanceof Error) return `${arg.name}: ${arg.message}`;
      try {
        return JSON.stringify(arg);
      } catch {
        return String(arg);
      }
    })
    .join(' ');
}
