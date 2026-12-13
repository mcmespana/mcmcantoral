/**
 * El inventario del equipo técnico (`13-inventario-tecnico.md`): un único
 * `InventarioStore` con su disco y Firebase. Las pantallas usan
 * `hooks/useInventario.ts`.
 */
import { makeFiles } from '@/services/catalog/files';
import { firebaseTecnica } from './firebase';
import { InventarioStore } from './store';

export * from './taxonomy';
export * from './model';
export * from './query';
export { InventarioStore } from './store';
export type { InventarioState, TecnicaRemote } from './store';

export const inventarioStore = new InventarioStore({
  files: makeFiles('tecnica'),
  remote: firebaseTecnica,
});
