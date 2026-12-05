/**
 * Firebase del área técnica: `montajes/lista` (índice) y `montajes/datos/<id>`.
 * La regla vive en `mcmapp` (`mcm-app/database.rules.json`); el guardarraíl,
 * en `__tests__/firebaseNodesGuard.test.ts`.
 */
import { getDatabase, onValue, ref, update } from 'firebase/database';
import { getFirebaseApp } from '@/utils/firebaseApp';
import { logger } from '@/utils/logger';
import type { MontajeRemote } from './store';

const ROOT = 'montajes';

const db = () => getDatabase(getFirebaseApp());

export const firebaseMontajes: MontajeRemote = {
  watchIndex(cb) {
    return onValue(
      ref(db(), `${ROOT}/lista`),
      (snap) => cb(snap.val()),
      (e) => logger.warn('[montajes] índice', e),
    );
  },
  watchDoc(id, cb) {
    return onValue(
      ref(db(), `${ROOT}/datos/${id}`),
      (snap) => cb(snap.val()),
      (e) => logger.warn(`[montajes] ${id}`, e),
    );
  },
  watchConnected(cb) {
    // Ruta especial del cliente de Firebase: ¿hay conexión con el servidor?
    return onValue(ref(db(), '.info/connected'), (snap) =>
      cb(snap.val() === true),
    );
  },
  async write(updates) {
    // RTDB no acepta `undefined`.
    await update(ref(db(), ROOT), JSON.parse(JSON.stringify(updates)));
  },
};
