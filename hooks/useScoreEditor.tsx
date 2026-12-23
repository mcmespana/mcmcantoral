/**
 * «Una partitura aquí» desde la hoja (admin, toque largo en una línea): el
 * teclado de la partitura con el solo ya colocado antes de esa línea. Tan a
 * mano como un apunte, para los ensayos (usuario, 7/12/2026). Al ponerla, se
 * pinta al momento y se guarda por el mismo camino que el editor, como un
 * arreglo (`saveSongContent`): sale en todas las pantallas de este aparato y
 * llega a todos cuando el cantoral la publica (antes iba a `songs/ediciones`
 * y solo se veía mientras no se salía de la canción; revisión, 10/12/2026).
 */
import React, { useState } from 'react';
import { Alert } from 'react-native';
import AbcComposerSheet from '@/components/song-editor/AbcComposerSheet';
import { saveSongContent } from '@/services/songEditorService';
import { placeAbcBlock } from '@/utils/abcCompose';
import { transposeAbcBlock } from '@/utils/abcToneCheck';
import { h } from '@/utils/haptics';
import { logger } from '@/utils/logger';
import { songTitle } from '@/utils/songTitle';

export function useScoreEditor({
  chordPro,
  setChordPro,
  filename,
  category,
  title,
  songKey,
}: {
  chordPro: string | null;
  setChordPro: (text: string) => void;
  filename?: string;
  category?: string;
  title?: string;
  songKey?: string;
}) {
  /** La línea elegida; `null` = cerrado. */
  const [line, setLine] = useState<number | null>(null);

  const open = (at: number) => {
    h.select();
    setLine(at);
  };

  const sheet = chordPro ? (
    <AbcComposerSheet
      visible={line !== null}
      onClose={() => setLine(null)}
      songKey={songKey}
      content={chordPro}
      line={line ?? undefined}
      onDone={(r) => {
        const before = chordPro;
        const after = placeAbcBlock(before, r.label, r.abc, r.place, r.line);
        setChordPro(after);
        setLine(null);
        h.formSuccess();
        if (!filename || !category) return;
        saveSongContent({
          filename,
          category,
          title: songTitle(filename, title),
          before,
          after,
        }).catch((err) => {
          logger.error('Error guardando partitura:', err);
          Alert.alert(
            'Partitura sin guardar en el cantoral',
            'Se ve en esta pantalla, pero el cantoral no la ha aceptado. Ponla desde el editor de la canción.',
          );
        });
      }}
    />
  ) : null;

  return { open, sheet };
}

/**
 * Admin: una partitura transportada en grande (−½ / +½ del visor), **guardada
 * así en el cantoral** (usuario, 16/12/2026): se reescriben su armadura, sus
 * notas y sus acordes (`transposeAbcBlock`), la canción se vuelve a pintar
 * al momento y se guarda como el editor (`saveSongContent`).
 */
export function useScoreShiftSave({
  chordPro,
  setChordPro,
  filename,
  category,
  title,
}: {
  chordPro: string | null;
  setChordPro: (text: string) => void;
  filename?: string;
  category?: string;
  title?: string;
}) {
  return (index: number, shift: number) => {
    const before = chordPro;
    if (!before) return;
    const after = transposeAbcBlock(before, index, shift);
    if (after === before) return;
    setChordPro(after);
    if (!filename || !category) return;
    saveSongContent({
      filename,
      category,
      title: songTitle(filename, title),
      before,
      after,
    }).catch((err) => {
      logger.error('Error guardando el tono de la partitura:', err);
      Alert.alert(
        'Partitura sin guardar en el cantoral',
        'Se ve en esta pantalla, pero el cantoral no la ha aceptado. Cámbiala desde el editor de la canción (−½ / +½).',
      );
    });
  };
}
