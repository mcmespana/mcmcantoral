/**
 * Los montajes del equipo técnico (`10-material-y-montaje.md`): un único
 * `MontajeStore` con su disco y Firebase. Las pantallas usan
 * `hooks/useMontajes.ts`.
 */
import { makeFiles } from '@/services/catalog/files';
import { firebaseMontajes } from './firebase';
import { MontajeStore } from './store';

export * from './model';
export * from './csv';
export * from './report';
export { MontajeStore } from './store';
export type { MontajesState, MontajeRemote } from './store';

export const montajeStore = new MontajeStore({
  files: makeFiles('tecnica-montajes'),
  remote: firebaseMontajes,
});
