/**
 * Firebase de los fallitos del equipo técnico: `tecnica/fallitos/<id>`
 * (`services/fallitos/model.ts`). Único fichero que toca ese nodo
 * (`__tests__/firebaseNodesGuard.test.ts`). Sin red, el propio cliente de
 * Firebase guarda los cambios y los manda al volver.
 */
import { getDatabase, onValue, ref, update } from 'firebase/database';
import { getFirebaseApp } from '@/utils/firebaseApp';
import { logger } from '@/utils/logger';
import type { FallitoUpdates } from './model';

const ROOT = 'tecnica/fallitos';

const db = () => getDatabase(getFirebaseApp());

export function watchFallitos(cb: (raw: unknown) => void): () => void {
  return onValue(
    ref(db(), ROOT),
    (snap) => cb(snap.val()),
    (e) => logger.warn('[fallitos]', e),
  );
}

export async function writeFallitos(u: FallitoUpdates): Promise<void> {
  if (!Object.keys(u).length) return;
  // RTDB no acepta `undefined`.
  await update(ref(db(), ROOT), JSON.parse(JSON.stringify(u)));
}
