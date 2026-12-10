/**
 * Los apuntes en el Atril (`05` §2-§3), en un solo sitio para no engordar la
 * pantalla: el script que los pinta en la hoja, qué hacer con los toques
 * largos y los toques en un apunte, y las dos hojas (crear/editar y la
 * lista con las capas). A quien es admin, el toque largo le ofrece además
 * corregir los acordes de esa línea (editor en Acordes), una partitura (un
 * solo) o un arreglo.
 */
import React, { useMemo, useRef, useState } from 'react';
import ApunteSheet, {
  linePreview,
  type ApunteDraft,
} from '@/components/apuntes/ApunteSheet';
import ApuntesSheet from '@/components/apuntes/ApuntesSheet';
import ContextMenuSheet from '@/components/ContextMenuSheet';
import ReportBugsModal from '@/components/ReportBugsModal';
import { useApuntes } from '@/hooks/useApuntes';
import { anchorFor, type ApunteSong } from '@/services/apuntes';
import { apuntesScript, toPainted } from '@/utils/apuntesScript';
import { arrangementAtLine } from '@/utils/arrangements';
import { openCantoral } from '@/utils/cantoralNavigation';
import { h } from '@/utils/haptics';

export function useSongApuntes({
  song,
  content,
  isAdmin,
  onArrangement,
  onScore,
}: {
  song: ApunteSong | null;
  content: string | null;
  isAdmin: boolean;
  /**
   * Admin: un arreglo oficial `{arr:}` encima de esa línea o, si la línea es
   * un arreglo, cambiarlo o quitarlo.
   */
  onArrangement: (line: number) => void;
  /** Admin: una partitura (un solo) justo antes de esa línea. */
  onScore?: (line: number) => void;
}) {
  const { notes, visible, hidden, setHidden, save, remove } = useApuntes(
    song,
    content,
  );
  const [draft, setDraft] = useState<ApunteDraft | null>(null);
  const [listOpen, setListOpen] = useState(false);
  // El apunte que se tocó en la lista: se abre cuando la lista se ha ido del
  // todo. Abrirlo a la vez que se cierra la lista hacía que en iOS no saliera
  // ninguna hoja (usuario, 8/12/2026).
  const afterList = useRef<ApunteDraft | null>(null);
  const [adminLine, setAdminLine] = useState<number | null>(null);
  const [moving, setMoving] = useState<string | null>(null);
  // Avisar de un fallo desde una línea (`11` §1), con la línea ya puesta.
  const [reportLine, setReportLine] = useState<number | null>(null);

  const script = useMemo(() => apuntesScript(toPainted(visible)), [visible]);
  // El toque largo del admin cayó en un arreglo: el menú es para él.
  const adminArr =
    adminLine !== null && content
      ? arrangementAtLine(content, adminLine)
      : null;
  const pick = (then: (line: number) => void) => () => {
    const line = adminLine;
    setAdminLine(null);
    if (line !== null) then(line);
  };

  const atLine = (line: number) => {
    // «¿Dónde iba esto?»: el siguiente toque largo lo recoloca.
    const m = moving ? notes.find((n) => n.id === moving) : null;
    if (m && content) {
      h.success();
      save({
        ...m,
        ...anchorFor(content, line),
        orphan: false,
        updatedAt: Date.now(),
      });
      setMoving(null);
      return;
    }
    h.select();
    setDraft({ mode: 'new', line });
  };

  /** Mensajes de la hoja que son de los apuntes (devuelve si lo eran). */
  const onMessage = (data: unknown): boolean => {
    const d = data as { type?: string; line?: unknown; id?: unknown } | null;
    if (!d || typeof d.type !== 'string') return false;
    if (d.type === 'line-longpress' && typeof d.line === 'number') {
      atLine(d.line);
      return true;
    }
    if (d.type === 'arr-longpress' && typeof d.line === 'number') {
      // Admin: ¿apunte propio o arreglo oficial para todos?
      if (moving) atLine(d.line);
      else setAdminLine(d.line);
      return true;
    }
    if (d.type === 'apunte-tap' && typeof d.id === 'string') {
      const a = notes.find((n) => n.id === d.id);
      if (a) setDraft({ mode: 'edit', apunte: a });
      return true;
    }
    return false;
  };

  const sheets =
    song && content ? (
      <>
        <ApunteSheet
          draft={draft}
          onClose={() => setDraft(null)}
          song={song}
          content={content}
          onSave={save}
          onDelete={(id) => remove(id)}
          onMove={(id) => setMoving(id)}
          onReport={setReportLine}
        />
        <ReportBugsModal
          visible={reportLine !== null}
          onClose={() => setReportLine(null)}
          songTitle={titleOf(content)}
          songFilename={song.filename}
          firebaseCategory={song.category || undefined}
          line={
            reportLine !== null
              ? { index: reportLine, text: linePreview(content, reportLine) }
              : null
          }
        />
        <ApuntesSheet
          visible={listOpen}
          onClose={() => setListOpen(false)}
          notes={notes}
          hidden={hidden}
          onHiddenChange={setHidden}
          onEdit={(a) => {
            afterList.current = { mode: 'edit', apunte: a };
            setListOpen(false);
          }}
          onCloseComplete={() => {
            const next = afterList.current;
            afterList.current = null;
            // Con la hoja de siempre (web, builds sin hojas nativas), un
            // respiro para que el `Modal` anterior termine de irse.
            if (next) setTimeout(() => setDraft(next), 250);
          }}
        />
        {isAdmin ? (
          <ContextMenuSheet
            visible={adminLine !== null}
            onClose={() => setAdminLine(null)}
            title={adminArr !== null ? 'Este arreglo' : 'En esta línea'}
            actions={
              adminArr !== null
                ? [
                    {
                      key: 'arr',
                      label: 'Cambiar o quitar el arreglo',
                      icon: 'edit',
                      onPress: pick(onArrangement),
                    },
                    {
                      key: 'apunte',
                      label: 'Un apunte',
                      icon: 'edit-note',
                      onPress: pick((line) => setDraft({ mode: 'new', line })),
                    },
                  ]
                : [
                    // Edición rápida (`11` §1): el editor, en Acordes y con la
                    // línea marcada. Lo primero: es lo que se busca en un ensayo.
                    ...(song.category
                      ? [
                          {
                            key: 'chords',
                            label: 'Corregir los acordes',
                            icon: 'music-note' as const,
                            onPress: () => {
                              const line = adminLine;
                              setAdminLine(null);
                              if (line === null) return;
                              openCantoral('SongEditor', {
                                filename: song.filename,
                                firebaseCategory: song.category,
                                line: String(line),
                              });
                            },
                          },
                        ]
                      : []),
                    {
                      key: 'apunte',
                      label: 'Un apunte',
                      icon: 'edit-note',
                      onPress: () => {
                        const line = adminLine;
                        setAdminLine(null);
                        if (line !== null) setDraft({ mode: 'new', line });
                      },
                    },
                    // Un solo con sus notas, tan a mano como un apunte (ensayos).
                    ...(onScore
                      ? [
                          {
                            key: 'score',
                            label: 'Una partitura aquí (un solo)',
                            icon: 'queue-music' as const,
                            onPress: () => {
                              const line = adminLine;
                              setAdminLine(null);
                              if (line !== null) onScore(line);
                            },
                          },
                        ]
                      : []),
                    {
                      key: 'arr',
                      label: 'Un arreglo oficial (para todos)',
                      icon: 'library-music',
                      onPress: () => {
                        const line = adminLine;
                        setAdminLine(null);
                        if (line !== null) onArrangement(line);
                      },
                    },
                  ]
            }
          />
        ) : null}
      </>
    ) : null;

  return {
    script,
    onMessage,
    sheets,
    count: notes.length,
    moving: moving !== null,
    openList: () => setListOpen(true),
  };
}

/** El `{title:}` del ChordPro (para el aviso de fallo). */
function titleOf(content: string): string | undefined {
  const m = content.match(/\{\s*(?:title|t)\s*:\s*([^}]*)\}/i);
  return m?.[1].trim() || undefined;
}
