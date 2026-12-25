import { logger } from '@/utils/logger';
import {
  reportIfPermissionDenied,
  type FirebaseOp,
} from '@/utils/firebaseErrors';

/**
 * Reintentos con espera creciente para las escrituras en Firebase: con el wifi
 * saturado de un encuentro, dos intentos más (0,4 s → 1,2 s) antes de rendirse.
 *
 * No se reintenta eternamente a propósito: si de verdad no hay red, insistir
 * solo gasta batería. Se reintenta `run()` ENTERO: tiene que poder repetirse.
 */
const RETRY_DELAYS_MS = [400, 1200];

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function withRetry(
  run: () => Promise<void>,
  /** Qué se estaba haciendo, para poder reportar una denegación de reglas. */
  context?: { op: FirebaseOp; path: string },
): Promise<void> {
  for (let attempt = 0; ; attempt += 1) {
    try {
      await run();
      return;
    } catch (error) {
      // Una denegación de reglas NO es un fallo de red: no se arregla
      // esperando. Se reporta con su path y se corta el bucle en el primer
      // intento, en vez de gastar 1,6 s y tres peticiones para volver a fallar.
      if (
        context &&
        reportIfPermissionDenied(error, context.op, context.path)
      ) {
        throw error;
      }
      if (attempt >= RETRY_DELAYS_MS.length) throw error;
      logger.warn(
        `[firebase] fallo de red, reintento ${attempt + 1}/${RETRY_DELAYS_MS.length}`,
        error,
      );
      await wait(RETRY_DELAYS_MS[attempt]);
    }
  }
}
