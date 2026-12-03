/**
 * Arreglos por toque largo (solo admin): el índice apunta a una línea del
 * ChordPro vivo y la vista previa es la línea sobre la que irá el arreglo.
 * Al guardar, se pinta al momento en el dispositivo y se propone la edición
 * a `songs/ediciones`; si eso falla, lo local se queda y se avisa.
 */
import { useState } from 'react';
import { Platform } from 'react-native';
import { insertArrangementAtLine } from '@/utils/arrangements';
import { linePreview } from '@/components/apuntes/ApunteSheet';
import { pushWithRetry } from '@/services/firebaseWrites';
import { logger } from '@/utils/logger';
import { h } from '@/utils/haptics';

export function useArrangementEditor({
  chordPro,
  setChordPro,
  filename,
  category,
}: {
  chordPro: string | null;
  setChordPro: (text: string) => void;
  filename?: string;
  category?: string;
}) {
  const [visible, setVisible] = useState(false);
  const [lineIndex, setLineIndex] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const open = (line: number) => {
    h.select();
    setLineIndex(line);
    setError(null);
    setVisible(true);
  };

  const onCancel = () => {
    setVisible(false);
    setLineIndex(null);
    setError(null);
  };

  const onSave = async (text: string) => {
    if (lineIndex === null || !chordPro) {
      setVisible(false);
      return;
    }
    setSaving(true);
    setError(null);
    const before = chordPro;
    const after = insertArrangementAtLine(before, lineIndex, text);
    try {
      // 1) Render en vivo inmediato en el dispositivo.
      setChordPro(after);
      // 2) Proponer la edición (solo con los identificadores; si no, el
      //    cambio local ya está hecho).
      if (category && filename) {
        await pushWithRetry('songs/ediciones', {
          filename,
          category,
          contentOld: before,
          contentNew: after,
          editedAt: new Date().toISOString(),
          timestamp: Date.now(),
          platform: Platform.OS,
          status: 'arrangement',
        });
      }
      h.formSuccess();
      setVisible(false);
      setLineIndex(null);
    } catch (err) {
      logger.error('Error guardando arreglo:', err);
      setError(
        'Se añadió en el dispositivo, pero no se pudo sincronizar. Reintenta.',
      );
    } finally {
      setSaving(false);
    }
  };

  const previewLine =
    lineIndex === null || !chordPro
      ? undefined
      : linePreview(chordPro, lineIndex) || undefined;

  return {
    open,
    visible,
    modalProps: { visible, previewLine, saving, error, onCancel, onSave },
  };
}
