/**
 * La cámara de los dos escáneres (QR de playlists y coros, y códigos del
 * inventario): el módulo nativo, si el binario lo trae, y su permiso.
 */
import { useEffect, useState } from 'react';
import { logger } from '@/utils/logger';

export type CameraModule = typeof import('expo-camera');

let cached: CameraModule | null | undefined;

/**
 * `null` si el binario instalado no trae el módulo nativo de cámara. Se carga
 * con `require` y no con un `import` arriba: si una OTA llega a una build
 * antigua, no se ofrece la cámara en vez de romper la pantalla.
 */
export function getCamera(): CameraModule | null {
  if (cached === undefined) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      cached = require('expo-camera') as CameraModule;
    } catch (e) {
      logger.warn('expo-camera no disponible en este binario', e);
      cached = null;
    }
  }
  return cached;
}

/**
 * Pide el permiso al abrir y dice si lo hay (`null`: aún no se sabe). Primero
 * `getCameraPermissionsAsync`, para no enseñar el diálogo del sistema a quien
 * ya dijo que sí.
 */
export function useCameraPermission(
  visible: boolean,
  camera: CameraModule | null,
): boolean | null {
  const [granted, setGranted] = useState<boolean | null>(null);
  useEffect(() => {
    if (!visible || !camera) return;
    let alive = true;
    (async () => {
      try {
        const current = await camera.Camera.getCameraPermissionsAsync();
        const res = current.granted
          ? current
          : await camera.Camera.requestCameraPermissionsAsync();
        if (alive) setGranted(res.granted);
      } catch (e) {
        logger.warn('No se pudo pedir permiso de cámara', e);
        if (alive) setGranted(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [visible, camera]);
  return granted;
}
