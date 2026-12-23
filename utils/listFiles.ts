/**
 * Sacar una playlist en un archivo o en papel, y leer un archivo: descarga o
 * ventana de imprimir en web, hoja de compartir en móvil. El contenido lo
 * hace `utils/listShare.ts` (y `utils/playlistPdfHtml.ts`, el PDF).
 */
import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import { PLAYLIST_UTI } from '@/constants/appLinks';
import { printWhenReady } from '@/utils/printWhenReady';
import { safeFileName } from '@/utils/listShare';

const EXTENSIONS = ['.mcm', '.json', '.mcmsongs'];

export async function saveListFile(name: string, content: string) {
  const fileName = `${safeFileName(name)}.mcm`;
  if (Platform.OS === 'web') {
    const blob = new Blob([content], { type: 'application/octet-stream' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => window.URL.revokeObjectURL(url), 1000);
    return;
  }
  const path = FileSystem.cacheDirectory + fileName;
  await FileSystem.writeAsStringAsync(path, content, {
    encoding: FileSystem.EncodingType.UTF8,
  });
  await Sharing.shareAsync(path, {
    mimeType: 'application/octet-stream',
    dialogTitle: 'Compartir playlist',
    UTI: PLAYLIST_UTI,
  });
}

/** `false`: el navegador no ha dejado abrir la ventana. */
export async function printList(name: string, html: string): Promise<boolean> {
  if (Platform.OS === 'web') {
    const w = window.open('', '_blank');
    if (!w) return false;
    w.document.open();
    w.document.write(html);
    // Imprime cuando la hoja y la fuente (Inter) han llegado, no a ciegas:
    // los saltos de página se calculan para Inter. Se engancha antes de
    // `close()`, que es lo que dispara el `load`.
    void printWhenReady(w);
    w.document.close();
    return true;
  }
  const Print = await import('expo-print');
  const { uri } = await Print.printToFileAsync({
    html,
    base64: false,
    // A4 en puntos (72 PPI); sin esto expo-print asume US Letter.
    width: 595,
    height: 842,
    // iOS ignora el `margin` de @page del CSS, así que ahí los márgenes van
    // por opción nativa (Android sí respeta el @page del HTML).
    margins: { top: 51, bottom: 51, left: 45, right: 45 },
  });
  const named = `${FileSystem.cacheDirectory}${safeFileName(name)}.pdf`;
  try {
    await FileSystem.moveAsync({ from: uri, to: named });
  } catch {
    // Ya hay uno con ese nombre: vale el original.
  }
  const ready = (await FileSystem.getInfoAsync(uri)).exists ? uri : named;
  await Sharing.shareAsync(ready, {
    mimeType: 'application/pdf',
    dialogTitle: 'Compartir playlist en PDF',
    UTI: 'com.adobe.pdf',
  });
  return true;
}

/** Elige un `.mcm` y lo lee. `null`: no ha elegido ninguno. */
export async function pickListFile(): Promise<{
  name: string;
  text: string;
} | null> {
  const check = (name: string | undefined) => {
    if (name && !EXTENSIONS.some((e) => name.toLowerCase().endsWith(e)))
      throw new Error('Elige un archivo .mcm');
    return (name ?? '').replace(/\.[^.]+$/, '');
  };
  if (Platform.OS === 'web') {
    const file = await new Promise<File | null>((resolve) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = EXTENSIONS.join(',');
      input.onchange = () => resolve(input.files?.[0] ?? null);
      input.oncancel = () => resolve(null);
      input.click();
    });
    return file ? { name: check(file.name), text: await file.text() } : null;
  }
  const res = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'application/octet-stream'],
  });
  const file = res.canceled ? undefined : res.assets?.[0];
  if (!file) return null;
  const name = check(file.name);
  return {
    name,
    text: await FileSystem.readAsStringAsync(file.uri, {
      encoding: FileSystem.EncodingType.UTF8,
    }),
  };
}
