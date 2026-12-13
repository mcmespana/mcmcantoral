/**
 * Firebase del área técnica: todo cuelga de `tecnica/` (inventario,
 * historial y montajes; `13-inventario-tecnico.md` I-01). La regla, cuando
 * se reactiven, va en `mcmapp` (§9 del plan); el guardarraíl, en
 * `__tests__/firebaseNodesGuard.test.ts`.
 */
import { getDatabase, onValue, ref, update } from 'firebase/database';
import { getFirebaseApp } from '@/utils/firebaseApp';
import { logger } from '@/utils/logger';
import type { TecnicaRemote } from './store';

const ROOT = 'tecnica';

const db = () => getDatabase(getFirebaseApp());

export const firebaseTecnica: TecnicaRemote = {
  watch(path, cb) {
    return onValue(
      ref(db(), `${ROOT}/${path}`),
      (snap) => cb(snap.val()),
      (e) => logger.warn(`[tecnica] ${path}`, e),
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
