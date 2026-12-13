/**
 * Sacar la hoja de pegatinas QR (`pegatinas.ts`) a papel.
 *
 * - **Móvil**: `expo-print` la convierte en PDF A4 (sin márgenes: la rejilla
 *   ya va en milímetros) y se abre la hoja de compartir (imprimir, AirDrop,
 *   guardar en Archivos…).
 * - **Web**: una pestaña nueva con el HTML y el diálogo de imprimir cuando
 *   está lista (`printWhenReady`). Si el navegador bloquea la ventana, se
 *   lanza `PopupBlockedError` para que la pantalla lo diga.
 *
 * Al imprimir: escala al 100 % («tamaño real»), nunca «ajustar a la página».
 */
import { Platform } from 'react-native';
import { printWhenReady } from '@/utils/printWhenReady';

export class PopupBlockedError extends Error {
  constructor() {
    super('El navegador ha bloqueado la ventana de imprimir');
    this.name = 'PopupBlockedError';
  }
}

/** Nombre de fichero seguro («Pegatinas QR · Ricky»). */
export function nombreFichero(nombre: string): string {
  return (
    nombre
      .replace(/[^\p{L}\p{N}\-_ ]/gu, '')
      .trim()
      .slice(0, 60) || 'Pegatinas QR'
  );
}

export async function imprimirPegatinas(
  html: string,
  nombre: string,
): Promise<void> {
  if (Platform.OS === 'web') {
    const w = window.open('', '_blank');
    if (!w) throw new PopupBlockedError();
    w.document.open();
    w.document.write(html);
    // Después de `write()` y antes de `close()` (que dispara el `load`).
    void printWhenReady(w);
    w.document.close();
    return;
  }

  const Print = await import('expo-print');
  const FileSystem = await import('expo-file-system/legacy');
  const Sharing = await import('expo-sharing');
  const { uri } = await Print.printToFileAsync({
    html,
    base64: false,
    // A4 en puntos (72 PPI); sin esto expo-print asume US Letter.
    width: 595,
    height: 842,
    // La rejilla va en mm desde el borde del papel.
    margins: { top: 0, bottom: 0, left: 0, right: 0 },
  });
  const finalPath = FileSystem.cacheDirectory + `${nombreFichero(nombre)}.pdf`;
  try {
    await FileSystem.deleteAsync(finalPath, { idempotent: true });
    await FileSystem.moveAsync({ from: uri, to: finalPath });
  } catch {
    // Si no se puede renombrar, se comparte el original.
  }
  const sharePath = (await FileSystem.getInfoAsync(finalPath)).exists
    ? finalPath
    : uri;
  await Sharing.shareAsync(sharePath, {
    mimeType: 'application/pdf',
    dialogTitle: 'Pegatinas QR',
    UTI: 'com.adobe.pdf',
  });
}
