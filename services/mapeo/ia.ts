/**
 * Revisar un mapeo con la IA (`14-mapeo-de-direcciones.md` §4): la función
 * `revisarMapeo` (codebase `cantoral`, con la clave de Claude como secreto)
 * lee el mapeo en texto y lo que la app ya ha visto, y escribe su respuesta
 * en `tecnica/mapeos/datos/<id>/ia`: así **todo el equipo** ve que se está
 * mirando y lo que ha contestado, aunque quien la pidió cierre la app.
 *
 * Aquí: poner «pidiendo» (con la cola de siempre, se ve al momento) y
 * llamar. Si la llamada falla, «error» con una frase que se entienda.
 */
import { getFunctions, httpsCallable } from 'firebase/functions';
import { signInAnonymously } from 'firebase/auth';
import { getFirebaseApp } from '@/utils/firebaseApp';
import { getFirebaseAuth } from '@/utils/firebaseAuth';
import { logger } from '@/utils/logger';
import { iaFallo, pedirIa, type Mapeo, type MapeoMeta } from './model';
import { paraIa, revisar } from './revisar';
import type { MapeoStore } from './store';

const REGION = 'europe-west1';

/** Lo que se le cuenta a la persona cuando falla. */
export function iaErrorTexto(e: unknown): string {
  const msg = String((e as { code?: string })?.code ?? e);
  if (/failed-precondition/.test(msg))
    return 'Este mapeo ya no está en el servidor.';
  if (/unavailable|network/.test(msg))
    return 'Sin conexión con la IA. Prueba otra vez cuando haya red.';
  if (/not-found|internal|unimplemented/.test(msg))
    return 'La revisión con IA aún no está activada en el servidor.';
  if (/resource-exhausted/.test(msg))
    return 'Demasiadas revisiones seguidas. Espera un minuto.';
  if (/unauthenticated|permission/.test(msg))
    return 'El servidor no ha dejado pedir la revisión.';
  return 'La IA no ha podido contestar. Prueba otra vez.';
}

export async function revisarConIa(
  store: MapeoStore,
  meta: MapeoMeta,
  m: Mapeo,
  by?: string,
): Promise<void> {
  const id = meta.id;
  const pedido = Date.now();
  store.apply(pedirIa(id, pedido, by));
  try {
    const auth = getFirebaseAuth();
    if (!auth.currentUser) await signInAnonymously(auth);
    const call = httpsCallable<
      {
        id: string;
        titulo: string;
        texto: string;
        canales: string[];
        by?: string;
        pedido: number;
      },
      { ok: boolean; n?: number; error?: string }
    >(getFunctions(getFirebaseApp(), REGION), 'revisarMapeo', {
      // Más que la función (300 s): si la app se cansa antes, la IA aún
      // puede contestar; el «pidiendo» caduca solo (`IA_CADUCA_MS`).
      timeout: 320_000,
    });
    const res = await call({
      id,
      titulo: meta.title,
      texto: paraIa(m, revisar(m)),
      canales: m.canales.map((c) => c.id),
      ...(by && { by }),
      pedido,
    });
    // La función ya ha escrito su respuesta; si fue un fallo, se pone
    // también aquí por si la copia local aún no se ha enterado.
    if (res.data && res.data.ok === false)
      store.apply(
        iaFallo(id, res.data.error || 'La IA no ha podido contestar.'),
      );
  } catch (e) {
    logger.warn('[mapeos] revisar con IA', e);
    // Si es la app la que se ha cansado de esperar, la función puede seguir
    // y escribir su respuesta: no se pisa con un error.
    if (/deadline/.test(String((e as { code?: string })?.code ?? e))) return;
    store.apply(iaFallo(id, iaErrorTexto(e)));
  }
}
