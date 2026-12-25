/**
 * Disco del catálogo en la web: el almacén del navegador (AsyncStorage →
 * localStorage). El catálogo cabe de sobra (~0,5 MB) y la web no tiene ficheros.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { CatalogFiles } from './filesTypes';

/** Un «disco» con prefijo `@<dir>/` en el almacén del navegador. */
export function makeFiles(dir: string): CatalogFiles {
  const PREFIX = `@${dir}/`;
  return {
    read: (name) => AsyncStorage.getItem(PREFIX + name),
    write: (name, text) => AsyncStorage.setItem(PREFIX + name, text),
    async move(from, to) {
      const text = await AsyncStorage.getItem(PREFIX + from);
      if (text === null) return;
      await AsyncStorage.setItem(PREFIX + to, text);
      await AsyncStorage.removeItem(PREFIX + from);
    },
    remove: (name) => AsyncStorage.removeItem(PREFIX + name),
    async list() {
      const keys = await AsyncStorage.getAllKeys();
      return keys
        .filter((k) => k.startsWith(PREFIX))
        .map((k) => k.slice(PREFIX.length));
    },
    watch(onChange) {
      if (typeof window === 'undefined' || !window.addEventListener) return;
      // El navegador avisa a las DEMÁS pestañas, no a la que escribe.
      window.addEventListener('storage', (e) => {
        if (e.key?.startsWith(PREFIX)) onChange();
      });
      // En el móvil, una pestaña dormida se pierde los avisos: al volver, mira.
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') onChange();
      });
    },
  };
}

export const catalogFiles: CatalogFiles = makeFiles('catalogo');
