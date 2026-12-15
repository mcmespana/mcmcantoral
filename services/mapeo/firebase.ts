/**
 * Firebase de los mapeos de direcciones: `tecnica/mapeos/lista` (índice) y
 * `tecnica/mapeos/datos/<id>`. Todo el área técnica cuelga de `tecnica/`
 * (`13-inventario-tecnico.md` I-01); el guardarraíl, en
 * `__tests__/firebaseNodesGuard.test.ts`.
 */
import { getDatabase, onValue, ref, update } from 'firebase/database';
import { getFirebaseApp } from '@/utils/firebaseApp';
import { logger } from '@/utils/logger';
import type { MapeoRemote } from './store';

const ROOT = 'tecnica/mapeos';

const db = () => getDatabase(getFirebaseApp());

export const firebaseMapeos: MapeoRemote = {
  watchIndex(cb) {
    return onValue(
      ref(db(), `${ROOT}/lista`),
      (snap) => cb(snap.val()),
      (e) => logger.warn('[mapeos] índice', e),
    );
  },
  watchDoc(id, cb) {
    return onValue(
      ref(db(), `${ROOT}/datos/${id}`),
      (snap) => cb(snap.val()),
      (e) => logger.warn(`[mapeos] ${id}`, e),
    );
  },
  watchConnected(cb) {
    return onValue(ref(db(), '.info/connected'), (snap) =>
      cb(snap.val() === true),
    );
  },
  async write(updates) {
    await update(ref(db(), ROOT), JSON.parse(JSON.stringify(updates)));
  },
};
