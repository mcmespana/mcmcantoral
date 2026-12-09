/**
 * Menú contextual (clic derecho en web) sobre una canción de la selección:
 * subir, bajar o quitar. Sacado de `SelectedSongsScreen`.
 */
import React from 'react';
import ContextMenuSheet, {
  type ContextMenuAction,
} from '@/components/ContextMenuSheet';

export interface PlaylistSongContextMenuProps {
  /** Canción sobre la que está abierto, o `null` si está cerrado. */
  filename: string | null;
  /** La lista en el orden en que se ve. */
  songs: { filename: string; title: string }[];
  onClose: () => void;
  onMoveUp: (filename: string) => void;
  onMoveDown: (filename: string) => void;
  onRemove: (filename: string) => void;
}

export default function PlaylistSongContextMenu({
  filename,
  songs,
  onClose,
  onMoveUp,
  onMoveDown,
  onRemove,
}: PlaylistSongContextMenuProps) {
  const idx = filename ? songs.findIndex((s) => s.filename === filename) : -1;
  const song = idx >= 0 ? songs[idx] : null;
  const actions: ContextMenuAction[] = song
    ? [
        {
          key: 'up',
          label: 'Subir',
          icon: 'keyboard-arrow-up',
          disabled: idx <= 0,
          onPress: () => onMoveUp(song.filename),
        },
        {
          key: 'down',
          label: 'Bajar',
          icon: 'keyboard-arrow-down',
          disabled: idx >= songs.length - 1,
          onPress: () => onMoveDown(song.filename),
        },
        {
          key: 'remove',
          label: 'Quitar de la lista',
          icon: 'remove-circle-outline',
          destructive: true,
          onPress: () => onRemove(song.filename),
        },
      ]
    : [];
  return (
    <ContextMenuSheet
      visible={filename !== null}
      onClose={onClose}
      title={song?.title.replace(/^\d+\.\s*/, '')}
      actions={actions}
    />
  );
}
