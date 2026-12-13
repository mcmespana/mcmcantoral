/**
 * Firebase de los montajes: `tecnica/montajes/lista` (índice) y
 * `tecnica/montajes/datos/<id>` (desde el 13/12/2026, todo el área técnica
 * cuelga de `tecnica/`: `13-inventario-tecnico.md` I-01). La regla va en
 * `mcmapp`; el guardarraíl, en `__tests__/firebaseNodesGuard.test.ts`.
 */
import { getDatabase, onValue, ref, update } from 'firebase/database';
import { getFirebaseApp } from '@/utils/firebaseApp';
import { logger } from '@/utils/logger';
import type { MontajeRemote } from './store';

const ROOT = 'tecnica/montajes';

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
