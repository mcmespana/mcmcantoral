/**
 * «Una partitura aquí» desde la hoja (admin, toque largo en una línea): el
 * teclado de la partitura con el solo ya colocado antes de esa línea. Tan a
 * mano como un apunte, para los ensayos (usuario, 7/12/2026). Al ponerla, se
 * pinta al momento en el dispositivo y se propone la edición a
 * `songs/ediciones`, como un arreglo (`useArrangementEditor`).
 */
import React, { useState } from 'react';
import { Alert } from 'react-native';
import AbcComposerSheet from '@/components/song-editor/AbcComposerSheet';
import { proposeSongEdit } from '@/hooks/useArrangementEditor';
import { placeAbcBlock } from '@/utils/abcCompose';
import { h } from '@/utils/haptics';
import { logger } from '@/utils/logger';

export function useScoreEditor({
  chordPro,
  setChordPro,
  filename,
  category,
  songKey,
}: {
  chordPro: string | null;
  setChordPro: (text: string) => void;
  filename?: string;
  category?: string;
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
        proposeSongEdit(before, after, filename, category).catch((err) => {
          logger.error('Error guardando partitura:', err);
          Alert.alert(
            'Partitura sin sincronizar',
            'Está puesta en este dispositivo, pero no se ha podido mandar. Vuelve a intentarlo con conexión.',
          );
        });
      }}
    />
  ) : null;

  return { open, sheet };
}
