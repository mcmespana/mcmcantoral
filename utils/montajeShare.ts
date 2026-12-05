/**
 * Sacar del área técnica un PDF o un CSV y mandarlo (WhatsApp, correo,
 * Archivos…). En el móvil, expo-print hace el PDF y expo-sharing abre la hoja
 * de compartir con un nombre de fichero que se entiende («Lo que falta ·
 * Villancicos 2026.pdf»); en web, la ventana de imprimir (Guardar como PDF) y
 * la descarga del CSV. Mismo camino que el PDF de una playlist
 * (`screens/SelectedSongsScreen.tsx`).
 */
import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { printWhenReady } from '@/utils/printWhenReady';

/** `false` en web si el navegador bloquea la ventana nueva. */
export async function sharePdf(
  html: string,
  fileName: string,
  dialogTitle: string,
): Promise<boolean> {
  if (Platform.OS === 'web') {
    const w = window.open('', '_blank');
    if (!w) return false;
    w.document.open();
    w.document.write(html);
    void printWhenReady(w);
    w.document.close();
    return true;
  }
  const Print = await import('expo-print');
  const { uri } = await Print.printToFileAsync({
    html,
    base64: false,
    // A4 en puntos; iOS no hace caso de los márgenes de @page.
    width: 595,
    height: 842,
    margins: { top: 45, bottom: 45, left: 40, right: 40 },
  });
  const target = `${FileSystem.cacheDirectory}${fileName}.pdf`;
  let path = uri;
  try {
    await FileSystem.deleteAsync(target, { idempotent: true });
    await FileSystem.moveAsync({ from: uri, to: target });
    path = target;
  } catch {
    // Con el nombre de expo-print también vale.
  }
  await Sharing.shareAsync(path, {
    mimeType: 'application/pdf',
    dialogTitle,
    UTI: 'com.adobe.pdf',
  });
  return true;
}

export async function shareCsv(text: string, fileName: string): Promise<void> {
  // BOM: que Excel abra bien las tildes.
  const body = `﻿${text}`;
  if (Platform.OS === 'web') {
    const blob = new Blob([body], { type: 'text/csv;charset=utf-8' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${fileName}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => window.URL.revokeObjectURL(url), 1000);
    return;
  }
  const path = `${FileSystem.cacheDirectory}${fileName}.csv`;
  await FileSystem.writeAsStringAsync(path, body, {
    encoding: FileSystem.EncodingType.UTF8,
  });
  await Sharing.shareAsync(path, {
    mimeType: 'text/csv',
    dialogTitle: 'Compartir el material',
    UTI: 'public.comma-separated-values-text',
  });
}

/** El texto de un fichero que se elige (CSV del material). */
export async function pickTextFile(): Promise<{
  name: string;
  text: string;
} | null> {
  const DocumentPicker = await import('expo-document-picker');
  const res = await DocumentPicker.getDocumentAsync({
    type: [
      'text/csv',
      'text/comma-separated-values',
      'text/plain',
      'text/tab-separated-values',
      'application/vnd.ms-excel',
      '*/*',
    ],
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (res.canceled || !res.assets?.[0]) return null;
  const file = res.assets[0];
  const text =
    Platform.OS === 'web'
      ? await (await fetch(file.uri)).text()
      : await FileSystem.readAsStringAsync(file.uri, {
          encoding: FileSystem.EncodingType.UTF8,
        });
  return { name: file.name, text };
}
