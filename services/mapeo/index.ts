/**
 * Los mapeos de direcciones (`14-mapeo-de-direcciones.md`): un único
 * `MapeoStore` con su disco y Firebase. Las pantallas usan
 * `hooks/useMapeos.ts`.
 */
import { makeFiles } from '@/services/catalog/files';
import { firebaseMapeos } from './firebase';
import { MapeoStore } from './store';

export * from './model';
export * from './importar';
export * from './revisar';
export * from './material';
export * from './tabla';
export { MapeoStore } from './store';
export type { MapeosState, MapeoRemote } from './store';

export const mapeoStore = new MapeoStore({
  files: makeFiles('tecnica-mapeos'),
  remote: firebaseMapeos,
});
